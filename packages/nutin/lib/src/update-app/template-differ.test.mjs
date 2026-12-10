import { test } from 'node:test';
import assert from 'node:assert/strict';
import { excludeUserOwnedPaths } from './template-differ.mjs';

const tree = (paths) => new Map(paths.map((relPath) => [relPath, { content: '' }]));

test('excludeUserOwnedPaths leaves an extension\'s starters out of an update, its locales included', () => {
  const oldTree = tree(['src/extension/manifest.json', 'tools/extension/helpers.js']);
  const newTree = tree(['src/extension/manifest.json', 'public/_locales/en/messages.json', 'src/app/messages.d.ts', 'tools/extension/helpers.js', 'tools/extension/locales.js']);
  excludeUserOwnedPaths(oldTree, newTree);
  assert.deepEqual([...oldTree.keys()], ['tools/extension/helpers.js']);
  assert.deepEqual([...newTree.keys()], ['tools/extension/helpers.js', 'tools/extension/locales.js']);
});

test('excludeUserOwnedPaths keeps the rest of public/', () => {
  const newTree = tree(['public/favicon.ico', 'public/_localesque.txt']);
  excludeUserOwnedPaths(new Map(), newTree);
  assert.deepEqual([...newTree.keys()], ['public/favicon.ico', 'public/_localesque.txt']);
});
