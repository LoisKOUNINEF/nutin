import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describeProject, detectType, detectWidgetTag, withWidgetTag } from './meta-bootstrap-prompt.mjs';

const WIDGETS = `import { defineWidgets } from '../core/index.js';
// The custom elements this widget defines.
export const widgets = defineWidgets({
  // The starter element.
  /* Two, now. */
  'shop-cart': { component: Cart, attributes: cartAttributes },
  "shop-badge": Badge,
});
`;

async function withProject(files, run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-meta-bootstrap-'));
  try {
    for (const [relPath, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(path.join(dir, relPath)), { recursive: true });
      await fs.writeFile(path.join(dir, relPath), content);
    }
    await run(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('detectWidgetTag: the first quoted key of defineWidgets(), past comments; null without one', async () => {
  await withProject({ 'src/app/widgets.ts': WIDGETS }, async (dir) => {
    assert.equal(await detectWidgetTag(dir), 'shop-cart');
  });
  await withProject({ 'src/app/widgets.js': 'export const widgets = defineWidgets({ "x-y": X });' }, async (dir) => {
    assert.equal(await detectWidgetTag(dir), 'x-y');
  });
  await withProject({ 'src/app/widgets.ts': 'export const widgets = defineWidgets(map);' }, async (dir) => {
    assert.equal(await detectWidgetTag(dir), null);
  });
  await withProject({}, async (dir) => {
    assert.equal(await detectWidgetTag(dir), null);
  });
});

test('detectType: a widget project, with its tag', async () => {
  await withProject({ 'src/core/widget/widget.ts': '', 'src/app/widgets.ts': WIDGETS }, async (dir) => {
    assert.deepEqual(await detectType(dir), { type: 'widget', extension: false, widgetTag: 'shop-cart' });
  });
});

test('withWidgetTag: only a widget meta without one gets the tag read from src/app/widgets', async () => {
  await withProject({ 'src/app/widgets.ts': WIDGETS }, async (dir) => {
    assert.deepEqual(await withWidgetTag(dir, { type: 'widget' }), { type: 'widget', widgetTag: 'shop-cart' });
    assert.deepEqual(await withWidgetTag(dir, { type: 'widget', widgetTag: 'kept-tag' }), { type: 'widget', widgetTag: 'kept-tag' });
    assert.deepEqual(await withWidgetTag(dir, { type: 'webapp' }), { type: 'webapp' });
  });
  await withProject({}, async (dir) => {
    assert.deepEqual(await withWidgetTag(dir, { type: 'widget' }), { type: 'widget' });
  });
});

test('describeProject: the language, the type, and an extension\'s surface', () => {
  assert.equal(describeProject('ts', 'webapp', false), 'a TypeScript project');
  assert.equal(describeProject('js', 'extension', 'popup'), 'a JavaScript browser extension (popup)');
  assert.equal(describeProject('ts', 'widget', false), 'a TypeScript widget');
});
