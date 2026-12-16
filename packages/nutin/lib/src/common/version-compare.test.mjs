import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lowestAllowed } from './version-compare.mjs';

test('lowestAllowed: the lowest version a plain range allows, else null', () => {
  for (const [range, lowest] of [
    ['^1.4.0', '1.4.0'], ['~1.4', '1.4.0'], ['1.4.x', '1.4.0'], ['>=1.4.2 <2', '1.4.2'], ['1.5.0', '1.5.0'],
    ['v2', '2.0.0'], ['^1.5.0-beta.1', '1.5.0'],
  ]) assert.equal(lowestAllowed(range), lowest, range);
  for (const range of ['*', 'latest', '^1.4.0 || ^2.0.0', '<2', 'file:../a11y', 'npm:a11y-elements@^1.5.0', 'github:x/y', undefined]) {
    assert.equal(lowestAllowed(range), null, range);
  }
});
