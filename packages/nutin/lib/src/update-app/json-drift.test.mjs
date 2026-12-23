import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { findJsonDrift } from './json-drift.mjs';
import { JsonManager } from '../create-app/json-manager.mjs';
import { FEATURE_DEPENDENCIES } from '../common/package-json-helper.mjs';

const CONTEXT = { projectName: 'drift-app', lang: 'js', type: 'webapp', a11y: true, markdown: true };

// The drift of the package.json nutin generates for CONTEXT, after `edit` changes it.
async function driftAfter(edit) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-drift-'));
  try {
    const packageJson = new JsonManager().buildPackageJson(CONTEXT);
    edit(packageJson);
    await fs.writeFile(path.join(dir, 'package.json'), JSON.stringify(packageJson));
    return await findJsonDrift(dir, CONTEXT);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('findJsonDrift: a package.json as generated has no drift', async () => {
  assert.deepEqual(await driftAfter(() => {}), []);
});

test('findJsonDrift: a package listed in another section counts where it is, as nutin-add leaves it', async () => {
  const moved = await driftAfter((packageJson) => {
    packageJson.devDependencies['a11y-elements'] = packageJson.dependencies['a11y-elements'];
    delete packageJson.dependencies['a11y-elements'];
    packageJson.dependencies.marked = packageJson.devDependencies.marked;
    delete packageJson.devDependencies.marked;
  });
  assert.deepEqual(moved, []);

  // Its range is still compared there.
  const older = await driftAfter((packageJson) => {
    packageJson.devDependencies['a11y-elements'] = '^1.0.0';
    delete packageJson.dependencies['a11y-elements'];
  });
  assert.deepEqual(older, [{ file: 'package.json', key: 'dependencies.a11y-elements', yours: '^1.0.0', nutin: FEATURE_DEPENDENCIES.a11y.dependencies['a11y-elements'] }]);

  // Listed nowhere: missing.
  const missing = await driftAfter((packageJson) => { delete packageJson.devDependencies.marked; });
  assert.deepEqual(missing.map(({ key, yours }) => [key, yours]), [['devDependencies.marked', undefined]]);
});
