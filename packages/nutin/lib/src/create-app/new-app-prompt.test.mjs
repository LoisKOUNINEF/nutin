import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveType } from './new-app-prompt.mjs';
import { print } from '../utils/print.mjs';

test('resolveType: --type and --surface', () => {
  assert.deepEqual(resolveType({}), { type: 'webapp', surface: undefined });
  assert.deepEqual(resolveType({ type: 'extension' }), { type: 'extension', surface: undefined });
  assert.deepEqual(resolveType({ type: 'extension', surface: 'popup' }), { type: 'extension', surface: 'popup' });
  assert.throws(() => resolveType({ type: 'webapp', surface: 'popup' }), /--surface only applies to --type extension/);
});

test('resolveType: the deprecated --extension [surface] warns, and still works', (t) => {
  const warn = t.mock.method(print, 'warn', () => {});
  assert.deepEqual(resolveType({ extension: true }), { type: 'extension', surface: undefined });
  assert.deepEqual(resolveType({ extension: 'popup' }), { type: 'extension', surface: 'popup' });
  assert.deepEqual(resolveType({ extension: 'popup', type: 'extension', surface: 'popup' }), { type: 'extension', surface: 'popup' });
  assert.throws(() => resolveType({ extension: true, type: 'webapp' }), /can't be combined with --type webapp/);
  assert.throws(() => resolveType({ extension: 'popup', surface: 'side-panel' }), /don't agree/);
  assert.equal(warn.mock.callCount(), 5);
  assert.match(warn.mock.calls[0].arguments[0], /deprecated/);
});
