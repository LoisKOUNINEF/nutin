// Checks on the real templates/ tree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as Diff from 'diff';
import { FileGenerator } from './file-generator.mjs';
import { FEATURES } from './feature-registry.mjs';
import { PROJECT_TYPES, buildTypeContext, incompatibilityOf } from './project-types.mjs';

const generator = new FileGenerator();
const TEMPLATES = generator.getTemplatesRoot();

// What a branch may depend on only inside a branches/ folder: the type, its capability flags, the features.
// Branches on lang and packageManager are allowed anywhere. A type's partials/ are its own text, and may
// branch too (an extension's surface).
const GOVERNED = ['type', 'extension', 'widget', 'router', 'i18n', 'seo', 'dev', 'hasAnyFeature', ...FEATURES.map((f) => f.key)];
const CONDITION = /\{\{(?:#if|#unless|\^if|\^unless|else if|else unless)\s+([^}]*)\}\}/g;

function governedConditions(source) {
  return [...source.matchAll(CONDITION)]
    .map((match) => match[1])
    .filter((condition) => GOVERNED.some((name) => new RegExp(`(^|[\\s(])${name}([\\s)]|$)`).test(condition)));
}

async function listFiles(dir) {
  const files = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (entry.name === '.DS_Store' || entry.name === '.gitkeep') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(full)));
    else files.push(full);
  }
  return files;
}

test('branch rule: a file has a type/capability/feature branch if and only if it is under a branches/ folder', async () => {
  const problems = [];
  for (const file of await listFiles(TEMPLATES)) {
    const rel = path.relative(TEMPLATES, file).split(path.sep).join('/');
    const inBranches = rel.split('/').includes('branches');
    if (rel.split('/').includes('partials')) continue;
    if (!file.endsWith('.hbs')) {
      if (inBranches) problems.push(`${rel}: not a template, so it can't branch: move it out of branches/`);
      continue;
    }
    const source = await fs.readFile(file, 'utf8');
    // A {{#> partial}} is a type's own text: it branches on the type too.
    const conditions = [...governedConditions(source), ...[...source.matchAll(/\{\{#>\s*([\w-]+)/g)].map((match) => `> ${match[1]}`)];
    if (inBranches && conditions.length === 0) problems.push(`${rel}: in branches/ without a type, capability or feature branch: move it out`);
    if (!inBranches && conditions.length > 0) problems.push(`${rel}: branches on ${conditions.join(', ')}: move it under a branches/ folder`);
  }
  assert.deepEqual(problems, []);
});

// listTemplates() lists a file once per layer that has it, and the two writers disagree on which wins:
// a new project keeps the last layer's (each overwrites), nutin-add (skipExisting) the first one's.
// If an overlap is ever needed, dedupe in listTemplates() instead (last layer wins) so they agree.
test('no two layers generate the same file, for every type and every feature combination it allows', async () => {
  const subsets = (items) => items.reduce((all, item) => [...all, ...all.map((s) => [...s, item])], [[]]);
  for (const type of Object.keys(PROJECT_TYPES)) {
    const allowed = FEATURES.filter((feature) => !incompatibilityOf(type, feature.key)).map((f) => f.key);
    for (const features of subsets(allowed)) {
      const context = { ...buildTypeContext({ type }), ...Object.fromEntries(features.map((key) => [key, true])) };
      const files = (await generator.listTemplates(await generator.templateLayers(TEMPLATES, context), context))
        .filter((entry) => !entry.isDirectory)
        .map((entry) => entry.relPath.replace(/\.hbs$/, ''));
      const duplicates = files.filter((file, i) => files.indexOf(file) !== i);
      assert.deepEqual(duplicates, [], `${type} + [${features.join(', ')}]`);
    }
  }
});

test('the shared docs (AGENTS, README) branch on capabilities, never on a type: each type\'s own text is a partial', async () => {
  const problems = [];
  for (const doc of ['AGENTS.md.hbs', 'README.md.hbs']) {
    for (const condition of governedConditions(await fs.readFile(path.join(TEMPLATES, 'base', 'branches', doc), 'utf8'))) {
      if (/(^|[\s(])(type|extension|widget)([\s)]|$)/.test(condition)) problems.push(`${doc}: ${condition}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('every {{#> partial}} a shared template pulls in exists in some type\'s partials/, and every partial is used', async () => {
  const used = new Set();
  for (const file of await listFiles(path.join(TEMPLATES, 'base'))) {
    if (!file.endsWith('.hbs')) continue;
    for (const match of (await fs.readFile(file, 'utf8')).matchAll(/\{\{#>\s*([\w-]+)/g)) used.add(match[1]);
  }
  const defined = new Set();
  for (const type of Object.keys(PROJECT_TYPES)) {
    const dir = path.join(TEMPLATES, 'types', type, 'partials');
    for (const name of await fs.readdir(dir).catch(() => [])) defined.add(name.replace(/\..*$/, ''));
  }
  assert.deepEqual([...defined].filter((name) => !used.has(name)), [], 'unused partials');
  assert.deepEqual([...used].filter((name) => !defined.has(name)), [], 'partials no type defines');
});

test('every type, capability or feature a template branches on is a context key', async () => {
  const known = new Set([
    ...Object.keys(buildTypeContext({ type: 'widget' }, 'x')),
    ...FEATURES.map((f) => f.key),
    'hasAnyFeature', // a helper (template-compiler.mjs)
  ]);
  const unknown = new Set();
  for (const file of await listFiles(TEMPLATES)) {
    if (!file.endsWith('.hbs')) continue;
    for (const condition of governedConditions(await fs.readFile(file, 'utf8'))) {
      for (const name of GOVERNED) {
        if (new RegExp(`(^|[\\s(])${name}([\\s)]|$)`).test(condition) && !known.has(name)) unknown.add(`${name} (${path.relative(TEMPLATES, file)})`);
      }
    }
  }
  assert.deepEqual([...unknown], []);
});


// nutin-add patches an existing project's files with what a feature's gates add (base-template-patcher.mjs).
// When the user changed a file around a gate, only added lines can be placed again: a gate that also
// removes or rewrites a line leaves that project for a manual edit.
test('feature gates in project templates only add lines, for every type and lang', async () => {
  const problems = [];
  for (const type of Object.keys(PROJECT_TYPES)) {
    for (const lang of ['ts', 'js']) {
      const base = { lang, packageManager: 'npm', ...buildTypeContext({ type }, 'x') };
      const layers = await generator.projectLayers(TEMPLATES, base);
      const partials = await generator.partialsOf(layers);
      const entries = (await generator.listTemplates(layers, base)).filter((entry) => entry.templatePath?.endsWith('.hbs'));
      for (const feature of FEATURES.filter((f) => !incompatibilityOf(type, f.key))) {
        for (const { templatePath, relPath } of entries) {
          const source = await fs.readFile(templatePath, 'utf8');
          if (!new RegExp(`\\{\\{[#^]?(if|unless)\\s+${feature.key}\\b`).test(source)) continue;
          const name = path.basename(templatePath);
          const off = await generator.renderTemplateFile(templatePath, name, { ...base, [feature.key]: false }, { partials });
          const on = await generator.renderTemplateFile(templatePath, name, { ...base, [feature.key]: true }, { partials });
          if (!off || !on) continue;
          if (Diff.diffLines(off.content, on.content).some((part) => part.removed)) problems.push(`${type}/${lang} ${feature.key}: ${relPath}`);
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});
