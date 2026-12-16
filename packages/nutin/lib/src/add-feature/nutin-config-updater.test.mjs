import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { updateNutinConfig, withoutA11yPolicy } from './nutin-config-updater.mjs';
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

test('updateNutinConfig: a11y adds its block and drops "a11y-elements" from trustedTypes', async (t) => {
  for (const method of ['info', 'warn']) t.mock.method(print, method, () => {});
  const result = await updated("export default {\n  trustedTypes: ['shop-widget', 'a11y-elements'], // the page's other policies\n\n  builder: {},\n};\n", 'a11y');
  assert.match(result, /trustedTypes: \['shop-widget'\], \/\/ the page's other policies\n\n {2}\/\/ Nutin features\n {2}a11y: \{[^\n]*\n {4}trustLevel: 'normal',[^\n]*\n {2}\},\n/);
  // Its key there already: kept, and the policy is still dropped.
  assert.equal(
    await updated("export default {\n  trustedTypes: ['a11y-elements'],\n  a11y: { trustLevel: 'strict' },\n};\n", 'a11y'),
    "export default {\n  trustedTypes: true,\n  a11y: { trustLevel: 'strict' },\n};\n",
  );
  // Another feature leaves the policy alone.
  assert.match(await updated("export default {\n  trustedTypes: ['a11y-elements'],\n};\n", 'docker'), /\['a11y-elements'\]/);
});

test('withoutA11yPolicy: removes the name wherever it is in the array, true once it was the only one', () => {
  const line = (array) => `export default {\n  trustedTypes: ${array}, // c [x]\n};\n`;
  assert.equal(withoutA11yPolicy(line("['a', 'a11y-elements', 'b']")), line("['a', 'b']"));
  assert.equal(withoutA11yPolicy(line("['a11y-elements', 'b']")), line("['b']"));
  assert.equal(withoutA11yPolicy(line("['a', \"a11y-elements\"]")), line("['a']"));
  assert.equal(withoutA11yPolicy(line("['a11y-elements']")), line('true'));
  assert.equal(withoutA11yPolicy(line("[ 'a11y-elements', ]")), line('true'));
  assert.equal(
    withoutA11yPolicy("export default {\n  trustedTypes: [\n    'a',\n    'a11y-elements',\n  ],\n};\n"),
    "export default {\n  trustedTypes: [\n    'a',\n  ],\n};\n",
  );
  assert.equal(
    withoutA11yPolicy("export default {\n  trustedTypes: [\n    'a11y-elements',\n    'b',\n  ],\n};\n"),
    "export default {\n  trustedTypes: [\n    'b',\n  ],\n};\n",
  );
  // Not listed, or not an array: unchanged.
  for (const content of [line("['a', 'a11y-elements-x']"), line('true'), 'export default {};\n']) {
    assert.equal(withoutA11yPolicy(content), content);
  }
});
