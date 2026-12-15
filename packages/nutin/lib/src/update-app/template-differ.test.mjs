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

test('excludeUserOwnedPaths leaves README.md alone once it exists, and keeps updating AGENTS.md', () => {
  const oldTree = tree(['README.md', 'AGENTS.md', 'docs/README.md']);
  const newTree = tree(['README.md', 'AGENTS.md', 'docs/README.md']);
  excludeUserOwnedPaths(oldTree, newTree);
  assert.deepEqual([...oldTree.keys()], ['AGENTS.md', 'docs/README.md']);
  assert.deepEqual([...newTree.keys()], ['AGENTS.md', 'docs/README.md']);

  // A template that adds it (none so far) still adds it.
  const added = tree(['README.md']);
  excludeUserOwnedPaths(new Map(), added);
  assert.deepEqual([...added.keys()], ['README.md']);
});
