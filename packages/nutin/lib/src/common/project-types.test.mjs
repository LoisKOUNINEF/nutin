import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROJECT_TYPES, OFFERED_TYPES, projectTypeOf, typeMetaOf, buildTypeContext, incompatibilityOf, widgetTagOf, isWidgetTag, RESERVED_ELEMENT_NAMES, typeName, typeScripts, nextStepsOf, excludesOf } from './project-types.mjs';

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
  assert.deepEqual(buildTypeContext({ type: 'widget' }, 'shop'), { type: 'widget', extension: false, widget: true, router: false, i18n: false, seo: false, dev: true, widgetTag: 'shop-widget', reservedElementNames: RESERVED_ELEMENT_NAMES });
  // A hand-edited meta: a UserError (no stack trace), with the valid types.
  assert.throws(() => buildTypeContext({ type: 'nope' }), (error) => error.name === 'UserError' && /Unknown project type "nope"/.test(error.message) && /webapp, extension, widget/.test(error.hint));
  // Object.prototype names aren't types.
  assert.throws(() => buildTypeContext({ type: 'constructor' }), (error) => error.name === 'UserError' && /Unknown project type "constructor"/.test(error.message));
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
  // No "." (a class in the tag's CSS selector).
  assert.equal(widgetTagOf('shop.js'), 'shop-js');
  assert.equal(widgetTagOf('a.b'), 'a-b');
});

test('isWidgetTag: a custom element name without ".", not reserved', () => {
  assert.equal(isWidgetTag('shop-cart'), true);
  assert.equal(isWidgetTag('shop_cart-x'), true);
  for (const tag of ['shop.cart-x', 'shop', 'Shop-cart', '1-shop', 'font-face', "a-b';", 'a-b}', '', null, undefined, 42]) {
    assert.equal(isWidgetTag(tag), false, String(tag));
  }
});

test('buildTypeContext: a widget\'s recorded tag wins over the package name', () => {
  assert.equal(buildTypeContext({ type: 'widget', widgetTag: 'shop-cart' }, 'renamed').widgetTag, 'shop-cart');
  assert.equal(buildTypeContext({ type: 'widget' }, 'renamed').widgetTag, 'renamed-widget');
});

test('buildTypeContext: a recorded tag that isn\'t a widget tag is a UserError, not replaced', () => {
  for (const widgetTag of ['shop.cart-x', "x-a'; alert(1); '", 'nohyphen']) {
    assert.throws(
      () => buildTypeContext({ type: 'widget', widgetTag }, 'shop'),
      (error) => error.name === 'UserError' && /"widgetTag" in \.nutin-meta\.json isn't a widget tag/.test(error.message) && /lowercase letters/.test(error.hint),
    );
  }
});

test('typeMetaOf: the type, and a widget\'s tag once known', () => {
  assert.deepEqual(typeMetaOf({ extension: 'popup' }), { type: 'extension' });
  assert.deepEqual(typeMetaOf({ type: 'widget', widgetTag: 'shop-cart' }), { type: 'widget', widgetTag: 'shop-cart' });
  assert.deepEqual(typeMetaOf({ type: 'widget' }), { type: 'widget' });
  assert.deepEqual(typeMetaOf({ widgetTag: 'stray-tag' }), { type: 'webapp' });
});

test('typeName, typeScripts, nextStepsOf: each type\'s own', () => {
  assert.equal(typeName('extension'), 'browser extension');
  assert.equal(typeName('unknown'), 'unknown');
  assert.deepEqual(Object.keys(typeScripts('widget')), ['validate:widget', 'package:widget']);
  assert.ok(Object.keys(typeScripts('extension')).includes('lint:extension'));
  assert.deepEqual(typeScripts('webapp'), {});
  assert.deepEqual(nextStepsOf('webapp', 'pnpm'), ['pnpm run serve # http://localhost:9090']);
  assert.deepEqual(nextStepsOf('widget', 'npm'), ['npm run serve # http://localhost:9090']);
});

test('typeMetaOf: only the type\'s own metaKeys', () => {
  assert.deepEqual(typeMetaOf({ type: 'extension', widgetTag: 'stray-tag' }), { type: 'extension' });
});

test('excludesOf: only a web app goes without the release-archive helpers', () => {
  const archiveFiles = ['zip.js', 'zip.test.js', 'build-timestamp.js', 'build-timestamp.test.js', 'package-name.js', 'package-name.test.js'].map((file) => `tools/utils/${file}`);
  assert.deepEqual(excludesOf(buildTypeContext({ type: 'webapp' })).filter((file) => file.startsWith('tools/utils/')), archiveFiles);
  for (const type of ['extension', 'widget']) {
    const excludes = excludesOf(buildTypeContext({ type, extension: 'popup' }));
    assert.ok(!archiveFiles.some((file) => excludes.includes(file)), type);
  }
});
