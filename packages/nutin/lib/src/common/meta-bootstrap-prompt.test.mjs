import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeProject } from './meta-bootstrap-prompt.mjs';

test('describeProject: the language, the type, and an extension\'s surface', () => {
  assert.equal(describeProject('ts', 'webapp', false), 'a TypeScript project');
  assert.equal(describeProject('js', 'extension', 'popup'), 'a JavaScript browser extension (popup)');
  assert.equal(describeProject('ts', 'widget', false), 'a TypeScript widget');
});
