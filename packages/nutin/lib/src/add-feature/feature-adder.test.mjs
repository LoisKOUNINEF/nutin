import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { FeatureAdder } from './feature-adder.mjs';

test('projectType: from the meta, or from the project\'s files when there is none (nothing written)', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-type-'));
  try {
    const adder = new FeatureAdder();
    assert.equal(await adder.projectType(tmp, { extension: false }), 'webapp');
    assert.equal(await adder.projectType(tmp, null), 'webapp');
    // A hand-edited type that isn't this project's (see metaTypeOf()).
    await assert.rejects(adder.projectType(tmp, { type: 'extension' }), /records a browser extension project/);
    await fs.mkdir(path.join(tmp, 'src', 'extension'), { recursive: true });
    await fs.writeFile(path.join(tmp, 'src', 'extension', 'manifest.json'), '{ "action": { "default_popup": "index.html" } }');
    assert.equal(await adder.projectType(tmp, { type: 'extension', extension: 'popup' }), 'extension');
    assert.equal(await adder.projectType(tmp, null), 'extension');
    assert.deepEqual(await fs.readdir(tmp), ['src']);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test('assertSameVersion: a feature is added only to a project on the CLI\'s version', async () => {
  const { PACKAGE_VERSION } = await import('../common/package-data.mjs');
  const adder = new FeatureAdder();
  const [major, minor, patch] = PACKAGE_VERSION.split('.').map(Number);
  const feature = { key: 'a11y' };
  assert.doesNotThrow(() => adder.assertSameVersion(PACKAGE_VERSION, feature));
  assert.throws(
    () => adder.assertSameVersion(`${major}.${minor}.${patch + 1}`, feature),
    (error) => /newer than this CLI/.test(error.message) && /npm i -g @nutin\/cli/.test(error.hint),
  );
  const older = minor > 0 ? `${major}.${minor - 1}.0` : `${major - 1}.0.0`;
  assert.throws(
    () => adder.assertSameVersion(older, feature),
    (error) => error.message.includes(`v${older}`) && error.hint === 'Run nutin-update first, then add a11y again.',
  );
  // A .nutin-meta.json without a usable version, hand-edited or not, isn't taken as the CLI's.
  assert.throws(() => adder.assertSameVersion('latest', feature), /invalid version/);
  assert.throws(() => adder.assertSameVersion(undefined, feature), /invalid version/);
});

test('addOne: checks the version a rebuilt .nutin-meta.json was given, before writing anything else', async (t) => {
  const { print } = await import('../utils/print.mjs');
  for (const method of ['boldInfo', 'info', 'gray']) t.mock.method(print, method, () => {});
  const adder = new FeatureAdder();
  // The version asked for when there's no .nutin-meta.json (see FeatureContextBuilder).
  t.mock.method(adder.builder, 'buildContext', async () => ({ projectVersion: '1.0.0', packageManager: 'npm' }));
  const applied = t.mock.method(adder, 'applyFeatureTemplate', async () => {});
  await assert.rejects(adder.addOne('/nowhere', { key: 'a11y' }, { dryRun: false }), /nutin v1\.0\.0/);
  assert.equal(applied.mock.callCount(), 0);
});

test('runPostAddTasks: records the feature and keeps the project\'s version', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-post-add-'));
  try {
    const metaPath = path.join(tmp, '.nutin-meta.json');
    await fs.writeFile(metaPath, JSON.stringify({ version: '1.0.0', packageManager: 'npm', lang: 'ts', type: 'webapp', features: { docker: false } }));
    await new FeatureAdder().runPostAddTasks(tmp, { key: 'a11y' }, { packageManager: 'npm' });
    const meta = JSON.parse(await fs.readFile(metaPath, 'utf8'));
    assert.equal(meta.version, '1.0.0');
    assert.deepEqual(meta.features, { docker: false, a11y: true });
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
