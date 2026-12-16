import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runScriptCommand, detectPackageManager, findWorkspaceRoot, getAllScripts, PACKAGE_MANAGERS, getFeatureDependencies, featureDependencyVersion, FEATURE_DEPENDENCIES } from './package-json-helper.mjs';
import { TemplateCompiler } from './template-compiler.mjs';
import { JsonManager } from '../create-app/json-manager.mjs';
import { buildTypeContext } from './project-types.mjs';

test('runScriptCommand: npm needs "--" before flags, the others don\'t', () => {
  assert.equal(runScriptCommand('npm', 'build'), 'npm run build');
  assert.equal(runScriptCommand('npm', 'build', '-y'), 'npm run build -- -y');
  for (const pm of ['yarn', 'pnpm', 'bun']) {
    assert.equal(runScriptCommand(pm, 'build', '-y'), `${pm} run build -y`);
  }
});

test('detectPackageManager: from the lockfile, npm by default', async () => {
  const lockfiles = { 'pnpm-lock.yaml': 'pnpm', 'yarn.lock': 'yarn', 'bun.lock': 'bun', 'bun.lockb': 'bun' };
  for (const [lockfile, expected] of Object.entries(lockfiles)) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-pm-'));
    try {
      await fs.writeFile(path.join(dir, lockfile), '');
      assert.equal(await detectPackageManager(dir), expected);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
  const empty = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-pm-'));
  try {
    assert.equal(await detectPackageManager(empty), 'npm');
  } finally {
    await fs.rm(empty, { recursive: true, force: true });
  }
  assert.deepEqual(PACKAGE_MANAGERS, ['npm', 'yarn', 'pnpm', 'bun']);
});

test('detectPackageManager: in a workspace, the project\'s own lock file, else the workspace root\'s', async () => {
  const ws = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-pm-ws-')));
  const app = path.join(ws, 'apps', 'app');
  try {
    await fs.mkdir(app, { recursive: true });
    await fs.writeFile(path.join(app, 'package.json'), '{ "name": "app" }');
    await fs.writeFile(path.join(ws, 'package.json'), '{ "private": true, "workspaces": ["apps/*"] }');
    assert.equal(await findWorkspaceRoot(app), ws);
    assert.equal(await detectPackageManager(app), 'npm');
    await fs.writeFile(path.join(ws, 'yarn.lock'), '');
    assert.equal(await detectPackageManager(app), 'yarn');
    await fs.writeFile(path.join(app, 'bun.lock'), '');
    assert.equal(await detectPackageManager(app), 'bun');
  } finally {
    await fs.rm(ws, { recursive: true, force: true });
  }
});

test('detectPackageManager: pnpm-workspace.yaml marks a pnpm workspace root; other parent lock files are ignored', async () => {
  const ws = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-pm-ws-')));
  const app = path.join(ws, 'app');
  try {
    await fs.mkdir(app, { recursive: true });
    await fs.writeFile(path.join(ws, 'package.json'), '{ "private": true }');
    await fs.writeFile(path.join(ws, 'pnpm-lock.yaml'), '');
    // Not a workspace root: its lock file isn't the project's.
    assert.equal(await findWorkspaceRoot(app), null);
    assert.equal(await detectPackageManager(app), 'npm');
    await fs.writeFile(path.join(ws, 'pnpm-workspace.yaml'), 'packages:\n  - app\n');
    assert.equal(await findWorkspaceRoot(app), ws);
    assert.equal(await detectPackageManager(app), 'pnpm');
  } finally {
    await fs.rm(ws, { recursive: true, force: true });
  }
});

test('getAllScripts: each type\'s own scripts, from its context flags', () => {
  const scriptsOf = (type) => Object.keys(getAllScripts({ lang: 'ts', ...buildTypeContext({ type }, 'app') }));
  const webapp = scriptsOf('webapp');
  assert.ok(webapp.includes('dev') && !webapp.includes('validate:widget') && !webapp.includes('validate:extension'));
  const widget = scriptsOf('widget');
  assert.ok(widget.includes('dev') && widget.includes('validate:widget'));
  const extension = scriptsOf('extension');
  assert.ok(!extension.includes('dev') && extension.includes('validate:extension') && !extension.includes('validate:widget'));
});

test('getFeatureDependencies: the packages of the features that are on, by package.json section', () => {
  assert.deepEqual(getFeatureDependencies({}), { dependencies: {}, devDependencies: {} });
  assert.deepEqual(getFeatureDependencies({ markdown: true, docker: true }), {
    dependencies: {},
    devDependencies: FEATURE_DEPENDENCIES.markdown.devDependencies,
  });
  assert.deepEqual(getFeatureDependencies({ a11y: true, markdown: false }), {
    dependencies: FEATURE_DEPENDENCIES.a11y.dependencies,
    devDependencies: {},
  });
});

test('featureDependencyVersion and {{depVersion}}: the range from FEATURE_DEPENDENCIES; an unknown name throws', () => {
  assert.equal(featureDependencyVersion('marked'), FEATURE_DEPENDENCIES.markdown.devDependencies.marked);
  assert.equal(featureDependencyVersion('a11y-elements'), FEATURE_DEPENDENCIES.a11y.dependencies['a11y-elements']);
  assert.throws(() => featureDependencyVersion('markd'), /No feature dependency named "markd"/);
  assert.equal(
    new TemplateCompiler().compileString(`{ name: 'gray-matter', version: '{{depVersion "gray-matter"}}' }`, {}),
    `{ name: 'gray-matter', version: '${FEATURE_DEPENDENCIES.markdown.devDependencies['gray-matter']}' }`,
  );
});

test('buildPackageJson: a feature\'s packages, so nutin-update compares them; no "dependencies" without one', () => {
  const json = new JsonManager();
  const base = { projectName: 'app', ...buildTypeContext({ type: 'webapp' }, 'app') };
  assert.equal('dependencies' in json.buildPackageJson(base), false);
  const withFeatures = json.buildPackageJson({ ...base, a11y: true, markdown: true });
  assert.deepEqual(withFeatures.dependencies, FEATURE_DEPENDENCIES.a11y.dependencies);
  assert.equal(withFeatures.devDependencies.marked, FEATURE_DEPENDENCIES.markdown.devDependencies.marked);
  assert.equal(withFeatures.devDependencies.esbuild, json.buildPackageJson(base).devDependencies.esbuild);
});
