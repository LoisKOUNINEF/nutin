import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { updatePackageJson } from './package-json-updater.mjs';
import { FEATURE_DEPENDENCIES } from '../common/package-json-helper.mjs';
import { print } from '../utils/print.mjs';

// package.json after adding the feature, and whether it was written at all.
async function updated(packageJson, featureKey) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-package-json-'));
  try {
    const file = path.join(dir, 'package.json');
    const before = `${JSON.stringify(packageJson, null, 2)}\n`;
    await fs.writeFile(file, before);
    await updatePackageJson(dir, { key: featureKey });
    const after = await fs.readFile(file, 'utf8');
    return { json: JSON.parse(after), written: after !== before };
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

const A11Y = FEATURE_DEPENDENCIES.a11y.dependencies['a11y-elements'];
const MARKED = FEATURE_DEPENDENCIES.markdown.devDependencies.marked;

test('updatePackageJson: a11y adds a11y-elements to "dependencies", creating the section', async (t) => {
  for (const method of ['info', 'gray']) t.mock.method(print, method, () => {});
  const { json } = await updated({ name: 'app', scripts: { build: 'x' }, devDependencies: { esbuild: '^1' } }, 'a11y');
  assert.deepEqual(json.dependencies, { 'a11y-elements': A11Y });
  assert.deepEqual(json.devDependencies, { esbuild: '^1' });
  assert.deepEqual(json.scripts, { build: 'x' });
  assert.deepEqual(Object.keys(json), ['name', 'scripts', 'dependencies', 'devDependencies']);
});

test('updatePackageJson: markdown adds its script and its devDependencies', async (t) => {
  for (const method of ['info', 'gray']) t.mock.method(print, method, () => {});
  const { json } = await updated({ name: 'app', scripts: {}, devDependencies: { esbuild: '^1' } }, 'markdown');
  assert.equal(json.scripts['markdown:check'] !== undefined, true);
  assert.equal(json.devDependencies.marked, MARKED);
  assert.equal(json.devDependencies['gray-matter'] !== undefined, true);
  assert.equal(json.devDependencies.esbuild, '^1');
  assert.equal('dependencies' in json, false);
});

test('updatePackageJson: keeps a version the project already has, in that section or another', async (t) => {
  const infos = [];
  t.mock.method(print, 'info', (message) => infos.push(message));
  t.mock.method(print, 'gray', () => {});
  const devListed = await updated({ name: 'app', devDependencies: { 'a11y-elements': '^1.4.0' } }, 'a11y');
  assert.equal(devListed.written, false);
  assert.equal('dependencies' in devListed.json, false);
  assert.match(infos.join('\n'), /Kept your existing package.json entries: a11y-elements/);

  const pinned = await updated({ name: 'app', dependencies: { marked: '17.0.0' }, devDependencies: {} }, 'markdown');
  assert.equal(pinned.json.dependencies.marked, '17.0.0');
  assert.equal('marked' in pinned.json.devDependencies, false);
  assert.equal(pinned.json.devDependencies['gray-matter'] !== undefined, true);
});

test('updatePackageJson: a feature without scripts or packages leaves package.json alone', async () => {
  const { written } = await updated({ name: 'app' }, 'unknown-feature');
  assert.equal(written, false);
});

test('updatePackageJson: warns when a kept range allows versions older than the feature needs', async (t) => {
  const warnings = [];
  t.mock.method(print, 'warn', (message) => warnings.push(message));
  for (const method of ['info', 'gray']) t.mock.method(print, method, () => {});

  const old = await updated({ name: 'app', dependencies: { 'a11y-elements': '^1.4.0' } }, 'a11y');
  assert.equal(old.written, false);
  assert.equal(old.json.dependencies['a11y-elements'], '^1.4.0');
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /dependencies "a11y-elements": "\^1\.4\.0" allows versions older than this feature needs/);
  assert.ok(warnings[0].includes(`Change it to "${A11Y}"`));

  // In another section too; markdown's packages are checked the same way.
  warnings.length = 0;
  await updated({ name: 'app', dependencies: { marked: '^1.0.0' }, devDependencies: { 'gray-matter': '^4.0.3' } }, 'markdown');
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /dependencies "marked"/);

  // Recent enough, newer, or not a plain range: no warning.
  warnings.length = 0;
  for (const range of [A11Y, '^1.6.0', '^2.0.0', 'latest', '*', 'file:../a11y-elements']) {
    await updated({ name: 'app', dependencies: { 'a11y-elements': range } }, 'a11y');
  }
  assert.deepEqual(warnings, []);
});
