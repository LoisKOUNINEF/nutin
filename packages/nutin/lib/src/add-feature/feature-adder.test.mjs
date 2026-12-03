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
