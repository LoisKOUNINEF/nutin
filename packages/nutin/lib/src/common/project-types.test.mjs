import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROJECT_TYPES, OFFERED_TYPES, projectTypeOf, typeMetaOf, buildTypeContext, incompatibilityOf, widgetTagOf } from './project-types.mjs';

test('projectTypeOf: the meta\'s type, else the legacy extension key', () => {
  assert.equal(projectTypeOf({ type: 'widget' }), 'widget');
  assert.equal(projectTypeOf({ extension: 'popup' }), 'extension');
  assert.equal(projectTypeOf({ extension: false }), 'webapp');
  assert.equal(projectTypeOf({}), 'webapp');
});

test('buildTypeContext: capability flags, and the extension surface (or false)', () => {
  assert.deepEqual(buildTypeContext({}), { type: 'webapp', extension: false, widget: false, router: true, i18n: true, seo: true, dev: true });
  assert.deepEqual(buildTypeContext({ type: 'extension', extension: 'popup' }), { type: 'extension', extension: 'popup', widget: false, router: false, i18n: false, seo: false, dev: false });
  assert.equal(buildTypeContext({ type: 'extension' }).extension, 'side-panel');
  assert.equal(buildTypeContext({ extension: 'side-panel' }).type, 'extension');
  // A widget is router-less but keeps dev mode (its demo page).
  assert.deepEqual(buildTypeContext({ type: 'widget' }, 'shop'), { type: 'widget', extension: false, widget: true, router: false, i18n: false, seo: false, dev: true, widgetTag: 'shop-widget' });
  // A hand-edited meta: a UserError (no stack trace), with the valid types.
  assert.throws(() => buildTypeContext({ type: 'nope' }), (error) => error.name === 'UserError' && /Unknown project type "nope"/.test(error.message) && /webapp, extension, widget/.test(error.hint));
});

test('incompatibilityOf: per type', () => {
  assert.equal(incompatibilityOf('webapp', 'docker'), null);
  assert.match(incompatibilityOf('extension', 'docker'), /no server/);
  assert.match(incompatibilityOf('extension', 'markdown'), /router/);
  assert.equal(incompatibilityOf('widget', 'docker'), null);
  assert.match(incompatibilityOf('widget', 'markdown'), /router/);
});

test('every type defines the same capability flags, and is offered', () => {
  for (const definition of Object.values(PROJECT_TYPES)) {
    assert.deepEqual(Object.keys(definition.capabilities).sort(), ['dev', 'i18n', 'router', 'seo']);
  }
  assert.deepEqual(OFFERED_TYPES, ['webapp', 'extension', 'widget']);
});

test('widgetTagOf: a valid custom element name from the project name', () => {
  assert.equal(widgetTagOf('shop-cart'), 'shop-cart');
  assert.equal(widgetTagOf('shop'), 'shop-widget');
  assert.equal(widgetTagOf('my_shop'), 'my_shop-widget');
  assert.equal(widgetTagOf('3d-viewer'), 'x-3d-viewer');
  assert.equal(widgetTagOf('font-face'), 'font-face-widget');
  assert.equal(widgetTagOf('42'), 'x-42');
  // package.json names nutin-new never gave: a scope, capitals, other characters.
  assert.equal(widgetTagOf('@acme/shop'), 'shop-widget');
  assert.equal(widgetTagOf('@acme/shop-cart'), 'shop-cart');
  assert.equal(widgetTagOf('My Shop'), 'my-shop');
});

test('buildTypeContext: a widget\'s recorded tag wins over the package name', () => {
  assert.equal(buildTypeContext({ type: 'widget', widgetTag: 'shop-cart' }, 'renamed').widgetTag, 'shop-cart');
  assert.equal(buildTypeContext({ type: 'widget' }, 'renamed').widgetTag, 'renamed-widget');
});

test('typeMetaOf: the type, and a widget\'s tag once known', () => {
  assert.deepEqual(typeMetaOf({ extension: 'popup' }), { type: 'extension' });
  assert.deepEqual(typeMetaOf({ type: 'widget', widgetTag: 'shop-cart' }), { type: 'widget', widgetTag: 'shop-cart' });
  assert.deepEqual(typeMetaOf({ type: 'widget' }), { type: 'widget' });
  assert.deepEqual(typeMetaOf({ widgetTag: 'stray-tag' }), { type: 'webapp' });
});
