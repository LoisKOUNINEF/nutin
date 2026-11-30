// Checks on the real templates/ tree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { FileGenerator } from './file-generator.mjs';
import { FEATURES } from './feature-registry.mjs';
import { PROJECT_TYPES, buildTypeContext, incompatibilityOf } from './project-types.mjs';

const generator = new FileGenerator();
const TEMPLATES = generator.getTemplatesRoot();

// What a branch may depend on only inside a branches/ folder: the type, its capability flags, the features.
// Branches on lang and packageManager are allowed anywhere.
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
    if (!file.endsWith('.hbs')) {
      if (inBranches) problems.push(`${rel}: not a template, so it can't branch: move it out of branches/`);
      continue;
    }
    const conditions = governedConditions(await fs.readFile(file, 'utf8'));
    if (inBranches && conditions.length === 0) problems.push(`${rel}: in branches/ without a type, capability or feature branch: move it out`);
    if (!inBranches && conditions.length > 0) problems.push(`${rel}: branches on ${conditions.join(', ')}: move it under a branches/ folder`);
  }
  assert.deepEqual(problems, []);
});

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

