import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { detectLang, detectType, detectWidgetTag, withWidgetTag, metaTypeOf } from './project-detection.mjs';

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
  // Not a widget tag: null (the tag then comes from the package's name), never written into generated code.
  await withProject({ 'src/app/widgets.ts': 'defineWidgets({ "shop.cart-x": X });' }, async (dir) => {
    assert.equal(await detectWidgetTag(dir), null);
  });
  await withProject({ 'src/app/widgets.ts': 'defineWidgets({ "a-b}<x": X });' }, async (dir) => {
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

test('metaTypeOf: the meta\'s type, refused when it isn\'t a type or isn\'t this project\'s', async () => {
  const isUserError = (message, hint) => (error) => error.name === 'UserError' && message.test(error.message) && hint.test(error.hint);
  await withProject({}, async (dir) => {
    assert.equal(await metaTypeOf(dir, { type: 'webapp' }), 'webapp');
    // A meta from before `type`.
    assert.equal(await metaTypeOf(dir, { extension: false }), 'webapp');
    for (const type of ['nope', '', 'toString', null, 3]) {
      await assert.rejects(metaTypeOf(dir, { type }), isUserError(/"type" in \.nutin-meta\.json isn't a project type/, /webapp, extension, widget/));
    }
    await assert.rejects(metaTypeOf(dir, { type: 'widget' }), isUserError(/records a widget project \("type": "widget"\), but this is a web app project/, /Set "type" to "webapp"/));
    await assert.rejects(metaTypeOf(dir, { extension: 'popup' }), isUserError(/but this is a web app project/, /"webapp"/));
  });
  await withProject({ 'src/core/widget/widget.ts': '' }, async (dir) => {
    assert.equal(await metaTypeOf(dir, { type: 'widget' }), 'widget');
    await assert.rejects(metaTypeOf(dir, { type: 'webapp' }), isUserError(/but this is a widget project/, /Set "type" to "widget"/));
  });
  await withProject({ 'src/extension/manifest.json': '{}' }, async (dir) => {
    assert.equal(await metaTypeOf(dir, { type: 'extension' }), 'extension');
    assert.equal(await metaTypeOf(dir, { extension: 'side-panel' }), 'extension');
    await assert.rejects(metaTypeOf(dir, { type: 'widget' }), isUserError(/but this is a browser extension project/, /"extension"/));
  });
});

test('metaTypeOf: an extension\'s surface, refused when it isn\'t one or the manifest declares only the other', async () => {
  const isUserError = (message, hint) => (error) => error.name === 'UserError' && message.test(error.message) && hint.test(error.hint);
  const SIDE_PANEL = '{ "action": {}, "side_panel": { "default_path": "index.html" } }';
  const POPUP = '{ "action": { "default_popup": "index.html" } }';
  await withProject({ 'src/extension/manifest.json': SIDE_PANEL }, async (dir) => {
    assert.equal(await metaTypeOf(dir, { type: 'extension', extension: 'side-panel' }), 'extension');
    // Unset: the default surface, as the template context reads it.
    assert.equal(await metaTypeOf(dir, { type: 'extension', extension: false }), 'extension');
    await assert.rejects(metaTypeOf(dir, { type: 'extension', extension: 'popup' }), isUserError(/records a popup extension \("extension": "popup"\), but src\/extension\/manifest\.json declares a side-panel/, /Set "extension" to "side-panel"/));
    // A meta from before `type`.
    await assert.rejects(metaTypeOf(dir, { extension: 'popup' }), isUserError(/declares a side-panel/, /"side-panel"/));
    for (const extension of ['panel', true, 3, 'toString']) {
      await assert.rejects(metaTypeOf(dir, { type: 'extension', extension }), isUserError(/"extension" in \.nutin-meta\.json isn't an extension surface/, /side-panel, popup/));
    }
  });
  await withProject({ 'src/extension/manifest.json': POPUP }, async (dir) => {
    assert.equal(await metaTypeOf(dir, { type: 'extension', extension: 'popup' }), 'extension');
    await assert.rejects(metaTypeOf(dir, { type: 'extension', extension: 'side-panel' }), isUserError(/declares a popup/, /Set "extension" to "popup"/));
    await assert.rejects(metaTypeOf(dir, { type: 'extension', extension: false }), isUserError(/records a side-panel extension \(no "extension": the default\)/, /"popup"/));
  });
  // Both surfaces, neither, or a manifest that isn't JSON: nothing to tell them apart, the meta's is kept.
  for (const manifest of ['{ "action": { "default_popup": "index.html" }, "side_panel": {} }', '{}', '{ not json']) {
    await withProject({ 'src/extension/manifest.json': manifest }, async (dir) => {
      assert.equal(await metaTypeOf(dir, { type: 'extension', extension: 'popup' }), 'extension');
      assert.equal(await metaTypeOf(dir, { type: 'extension', extension: 'side-panel' }), 'extension');
    });
  }
});

test('detectLang: the type\'s entry file, .js without a .ts one', async () => {
  await withProject({ 'src/app/widgets.js': '' }, async (dir) => {
    assert.equal(await detectLang(dir, 'widget'), 'js');
    assert.equal(await detectLang(dir, 'webapp'), 'ts');
  });
  await withProject({ 'src/app/main.js': '', 'src/app/main.ts': '' }, async (dir) => {
    assert.equal(await detectLang(dir, 'extension'), 'ts');
  });
  await withProject({ 'src/app/main.js': '' }, async (dir) => {
    assert.equal(await detectLang(dir, 'webapp'), 'js');
  });
});
