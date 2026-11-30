import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROJECT_TYPES, OFFERED_TYPES, typeOf, buildTypeContext, incompatibilityOf } from './project-types.mjs';

test('typeOf: the meta\'s type, else the legacy extension key', () => {
  assert.equal(typeOf({ type: 'widget' }), 'widget');
  assert.equal(typeOf({ extension: 'popup' }), 'extension');
  assert.equal(typeOf({ extension: false }), 'webapp');
  assert.equal(typeOf({}), 'webapp');
});

test('buildTypeContext: capability flags, and the extension surface (or false)', () => {
  assert.deepEqual(buildTypeContext({}), { type: 'webapp', extension: false, router: true, i18n: true, seo: true, dev: true });
  assert.deepEqual(buildTypeContext({ type: 'extension', extension: 'popup' }), { type: 'extension', extension: 'popup', router: false, i18n: false, seo: false, dev: false });
  assert.equal(buildTypeContext({ type: 'extension' }).extension, 'side-panel');
  assert.equal(buildTypeContext({ extension: 'side-panel' }).type, 'extension');
  // A widget is router-less but keeps dev mode (its demo page).
  assert.deepEqual(buildTypeContext({ type: 'widget' }), { type: 'widget', extension: false, router: false, i18n: false, seo: false, dev: true });
  assert.throws(() => buildTypeContext({ type: 'nope' }), /Unknown project type/);
});

test('incompatibilityOf: per type', () => {
  assert.equal(incompatibilityOf('webapp', 'docker'), null);
  assert.match(incompatibilityOf('extension', 'docker'), /no server/);
  assert.match(incompatibilityOf('extension', 'markdown'), /router/);
  assert.equal(incompatibilityOf('widget', 'docker'), null);
  assert.match(incompatibilityOf('widget', 'markdown'), /router/);
});

test('every type defines the same capability flags; widget isn\'t offered yet', () => {
  for (const definition of Object.values(PROJECT_TYPES)) {
    assert.deepEqual(Object.keys(definition.capabilities).sort(), ['dev', 'i18n', 'router', 'seo']);
  }
  assert.deepEqual(OFFERED_TYPES, ['webapp', 'extension']);
});
