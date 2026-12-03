import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { updateNutinConfig } from './nutin-config-updater.mjs';
import { print } from '../utils/print.mjs';

async function updated(config, featureKey) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-config-'));
  try {
    await fs.writeFile(path.join(dir, 'nutin.config.js'), config);
    await updateNutinConfig(dir, { key: featureKey });
    return await fs.readFile(path.join(dir, 'nutin.config.js'), 'utf8');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

const DOCKER = '  dockerPorts: [9090],     // Ports the Docker container exposes/listens on — edit as needed\n';

test('updateNutinConfig: after the last "Nutin options" line, whichever the project type has', async (t) => {
  for (const method of ['info', 'warn']) t.mock.method(print, method, () => {});
  // A web app: trustedTypes comes last.
  assert.equal(
    await updated('export default {\n  tailwind: false,\n  generateSEOFiles: false,\n  trustedTypes: false,\n\n  builder: {},\n};\n', 'docker'),
    `export default {\n  tailwind: false,\n  generateSEOFiles: false,\n  trustedTypes: false,\n\n  // Nutin features\n${DOCKER}\n  builder: {},\n};\n`,
  );
  // A widget: no generateSEOFiles.
  assert.match(await updated('export default {\n  tailwind: false,\n  trustedTypes: true,\n\n  builder: {},\n};\n', 'docker'), /trustedTypes: true,\n\n {2}\/\/ Nutin features\n {2}dockerPorts/);
  // A web app from before trustedTypes.
  assert.match(await updated('export default {\n  tailwind: false,\n  generateSEOFiles: false,\n\n  builder: {},\n};\n', 'docker'), /generateSEOFiles: false,\n\n {2}\/\/ Nutin features\n {2}dockerPorts/);
  // trustedTypes as an array of policy names, on one line or several.
  assert.match(await updated("export default {\n  trustedTypes: ['shop-widget'], // [x\n\n  builder: {},\n};\n", 'docker'), /\['shop-widget'\], \/\/ \[x\n\n {2}\/\/ Nutin features\n {2}dockerPorts/);
  assert.match(await updated("export default {\n  trustedTypes: [\n    'shop-widget',\n    'a11y-elements',\n  ],\n\n  builder: {},\n};\n", 'docker'), /'a11y-elements',\n {2}\],\n\n {2}\/\/ Nutin features\n {2}dockerPorts/);
  // The block exists already: the feature's lines go in it.
  assert.match(await updated(`export default {\n  trustedTypes: false,\n\n  // Nutin features\n${DOCKER}};\n`, 'markdown'), /\/\/ Nutin features\n {2}markdownSources: \{[\s\S]*dockerPorts/);
});
