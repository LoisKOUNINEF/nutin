import path from 'path';
import * as fsExtra from 'fs-extra';
import * as Diff from 'diff';
import { print } from '../utils/print.mjs';
import { realWriter } from '../common/project-writer.mjs';

const fs = fsExtra.default;

// The project's own templates may carry `{{#if <featureKey>}}` blocks.
// New projects render them with the feature off.
// This brings an existing project's files in line once the feature is added,
// by rendering each gated template with and without the feature and applying the difference as a patch.
// Unrelated user edits to the file are kept.
function gatesOnFeature(source, featureKey) {
  return new RegExp(`\\{\\{[#^]?(if|unless)\\s+${featureKey}\\b`).test(source);
}

// { templates: [{ templatePath, relDir }], partials }: the gated templates, with the folder they're
// generated in, and the layers' partials they compile with.
async function findGatedTemplates(fileGenerator, featureKey, context) {
  const layers = await fileGenerator.projectLayers(fileGenerator.getTemplatesRoot(), context);
  const templates = [];
  for (const entry of await fileGenerator.listTemplates(layers, context)) {
    if (!entry.templatePath?.endsWith('.hbs')) continue;
    if (gatesOnFeature(await fs.readFile(entry.templatePath, 'utf8'), featureKey)) {
      templates.push({ templatePath: entry.templatePath, relDir: path.dirname(entry.relPath) });
    }
  }
  return { templates, partials: await fileGenerator.partialsOf(layers) };
}

const toLines = (text) => text.replace(/\n$/, '').split('\n');

const MAX_ANCHOR_LINES = 3;

// The blocks a feature inserts, each with the unchanged lines just before and after it.
// null when the change also removes or rewrites lines: only insertions can be re-anchored.
function getInsertions(before, after) {
  const parts = Diff.diffLines(before, after);
  if (parts.some((part) => part.removed)) return null;

  return parts.flatMap((part, i) => {
    if (!part.added) return [];
    const previous = parts[i - 1] ? toLines(parts[i - 1].value) : [];
    const next = parts[i + 1] ? toLines(parts[i + 1].value) : [];
    return [{ lines: toLines(part.value), previous: previous.slice(-MAX_ANCHOR_LINES), next: next.slice(0, MAX_ANCHOR_LINES) }];
  });
}

function findBlock(lines, block, from = 0) {
  for (let start = from; start + block.length <= lines.length; start++) {
    if (block.every((line, offset) => lines[start + offset] === line)) return start;
  }
  return -1;
}

// Start of the shortest run of anchor lines that appears exactly once in the file
// and isn't only blank lines, or -1.
function findUniqueAnchor(lines, anchor, side) {
  for (let size = 1; size <= anchor.length; size++) {
    const block = side === 'previous' ? anchor.slice(-size) : anchor.slice(0, size);
    if (block.every((line) => !line.trim())) continue;
    const first = findBlock(lines, block);
    if (first === -1) return -1;
    if (findBlock(lines, block, first + 1) === -1) return first + (side === 'previous' ? size : 0);
  }
  return -1;
}

// Fallback for files the user changed around the insertion points:
// each missing block goes right after the unchanged lines that preceded it in the template,
// or right before the ones that followed it, wherever those lines are unique in the file.
// Returns the patched content, the unchanged content when every block is already there,
// or null when a block can't be placed.
function applyInsertions(current, insertions) {
  const lines = toLines(current);
  const missing = insertions.filter((insertion) => findBlock(lines, insertion.lines) === -1);
  if (!missing.length) return current;

  const placements = [];
  for (const insertion of missing) {
    const afterPrevious = findUniqueAnchor(lines, insertion.previous, 'previous');
    const beforeNext = findUniqueAnchor(lines, insertion.next, 'next');
    if (afterPrevious !== -1) placements.push({ at: afterPrevious, lines: insertion.lines });
    else if (beforeNext !== -1) placements.push({ at: beforeNext, lines: insertion.lines });
    else return null;
  }

  // Bottom-up, so earlier indexes stay valid.
  placements.sort((a, b) => b.at - a.at).forEach(({ at, lines: block }) => lines.splice(at, 0, ...block));
  return lines.join('\n') + (current.endsWith('\n') ? '\n' : '');
}

export async function patchBaseTemplates(projectPath, feature, context, fileGenerator, writer = realWriter) {
  const { templates, partials } = await findGatedTemplates(fileGenerator, feature.key, context);

  for (const { templatePath, relDir } of templates) {
    const fileName = path.basename(templatePath);
    const before = await fileGenerator.isRenderTemplateFile(templatePath, fileName, { ...context, [feature.key]: false }, { partials });
    const after = await fileGenerator.isRenderTemplateFile(templatePath, fileName, context, { partials });
    if (!before || !after || before.content === after.content) continue;

    const relativePath = path.join(relDir, after.outputFileName);
    const targetPath = path.join(projectPath, relativePath);
    const patch = Diff.createPatch(relativePath, before.content, after.content);

    const current = (await writer.pathExists(targetPath)) ? await writer.readFile(targetPath, 'utf8') : null;

    if (current !== null) {
      if (current === after.content || Diff.applyPatch(current, Diff.reversePatch(Diff.parsePatch(patch)[0])) !== false) {
        print.gray(`Already up to date: ${relativePath}`);
        continue;
      }

      const patched = Diff.applyPatch(current, patch);
      if (patched !== false) {
        await writer.writeFile(targetPath, patched);
        writer.info(`Updated ${relativePath}`);
        continue;
      }

      const insertions = getInsertions(before.content, after.content);
      const inserted = insertions && applyInsertions(current, insertions);
      if (inserted === current) {
        print.gray(`Already up to date: ${relativePath}`);
        continue;
      }
      if (inserted) {
        await writer.writeFile(targetPath, inserted);
        writer.info(`Updated ${relativePath}`);
        continue;
      }
    }

    print.warn(
      `Could not update ${relativePath} automatically (${current === null ? 'file not found' : 'it was modified'}). ` +
      `Apply this change by hand for ${feature.key} to work:`
    );
    print.gray(patch.split('\n').slice(4).join('\n'));
  }
}
