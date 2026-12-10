import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeFile, CONFLICT_MARKER } from './three-way-merge.mjs';
import { resolveConfigConflicts } from './config-merge.mjs';

const labels = { base: 'nutin v3.2.0', theirs: 'nutin v3.2.1' };

const BASE = `export default {
  // Nutin options
  tailwind: false,         // Enable Tailwind CSS v4
  i18n: [],                // Supported languages
  generateSEOFiles: false, // Generate per-route HTML
  trustedTypes: false,     // Old comment

  // Build pipeline
  builder: {
    sass: {
      paths: [
        'base',
      ], // Directories in styles/
    },

    esbuild: {
      bundle: true,
      minify: true,
    },
  },
}
`;

// git merge-file's output for nutin.config.js, then the resolver on it.
async function merge(yours, theirs, base = BASE) {
  const merged = await mergeFile({ base, yours, theirs, labels });
  return { gitConflicts: merged.conflictCount, ...resolveConfigConflicts(merged.content) };
}

test('resolveConfigConflicts: user value next to a comment nutin reworded', async () => {
  const yours = BASE.replace('generateSEOFiles: false', 'generateSEOFiles: true ');
  const theirs = BASE.replace('// Old comment', '// New comment');
  const result = await merge(yours, theirs);
  assert.equal(result.gitConflicts, 1);
  assert.equal(result.conflictCount, 0);
  assert.equal(result.content, BASE.replace('generateSEOFiles: false,', 'generateSEOFiles: true, ').replace('// Old comment', '// New comment'));
});

test('resolveConfigConflicts: user value on the line whose comment nutin reworded, comment column kept', async () => {
  const yours = BASE.replace('trustedTypes: false,', "trustedTypes: ['a'],");
  const theirs = BASE.replace('// Old comment', '// New comment');
  const result = await merge(yours, theirs);
  assert.equal(result.gitConflicts, 1);
  assert.equal(result.conflictCount, 0);
  assert.match(result.content, /^ {2}trustedTypes: \['a'\], {5}\/\/ New comment$/m);
});

test('resolveConfigConflicts: user values next to an option nutin added', async () => {
  const base = BASE.replace(/^ {2}trustedTypes[^\n]*\n/m, '');
  const yours = base.replace('tailwind: false', 'tailwind: true').replace('generateSEOFiles: false', 'generateSEOFiles: true');
  const result = await merge(yours, BASE, base);
  assert.equal(result.gitConflicts, 1);
  assert.equal(result.conflictCount, 0);
  // tailwind merged cleanly (user's line as it is); generateSEOFiles, next to the new option, resolved here.
  assert.equal(result.content, BASE.replace('tailwind: false', 'tailwind: true').replace('generateSEOFiles: false,', 'generateSEOFiles: true, '));
});

test('resolveConfigConflicts: a comment both reworded keeps user\'s', async () => {
  const yours = BASE.replace('// Old comment', '// Mine').replace('generateSEOFiles: false', 'generateSEOFiles: true');
  const theirs = BASE.replace('// Old comment', '// New comment').replace('trustedTypes: false', 'trustedTypes: true ');
  const result = await merge(yours, theirs);
  assert.equal(result.conflictCount, 0);
  assert.match(result.content, /^ {2}trustedTypes: true, {6}\/\/ Mine$/m);
  assert.match(result.content, /generateSEOFiles: true,/);
});

test('resolveConfigConflicts: the same value changed by both keeps the markers', async () => {
  const yours = BASE.replace('trustedTypes: false', 'trustedTypes: true ');
  const theirs = BASE.replace('trustedTypes: false', "trustedTypes: 'x'");
  const merged = await mergeFile({ base: BASE, yours, theirs, labels });
  const result = resolveConfigConflicts(merged.content);
  assert.equal(result.conflictCount, 1);
  assert.equal(result.content, merged.content);
});

test('resolveConfigConflicts: a value spanning lines keeps the markers', async () => {
  const yours = BASE.replace("        'base',\n", "        'base',\n        'mine',\n");
  const theirs = BASE.replace("        'base',\n", "        'base',\n        'theirs',\n");
  const merged = await mergeFile({ base: BASE, yours, theirs, labels });
  assert.equal(merged.conflictCount, 1);
  const result = resolveConfigConflicts(merged.content);
  assert.equal(result.conflictCount, 1);
  assert.equal(result.content, merged.content);
});

test('resolveConfigConflicts: an option user added stays after the one it followed', async () => {
  const yours = BASE.replace(/(^ {2}i18n[^\n]*\n)/m, '$1  custom: 42,\n').replace('generateSEOFiles: false', 'generateSEOFiles: true');
  const theirs = BASE.replace('// Old comment', '// New comment').replace(/(^ {2}tailwind[^\n]*\n)/m, '$1  added: 1,\n');
  const result = await merge(yours, theirs);
  assert.equal(result.conflictCount, 0);
  const options = result.content.split('\n').slice(2, 8).map((line) => line.trim().split(':')[0]);
  assert.deepEqual(options, ['tailwind', 'added', 'i18n', 'custom', 'generateSEOFiles', 'trustedTypes']);
  assert.match(result.content, /generateSEOFiles: true,/);
  assert.match(result.content, /\/\/ New comment/);
});

test('resolveConfigConflicts: options removed by one side', async () => {
  // User removed i18n, nutin rewords a neighbour: dropped.
  const yours = BASE.replace(/^ {2}i18n[^\n]*\n/m, '').replace('generateSEOFiles: false', 'generateSEOFiles: true');
  const theirs = BASE.replace('// Generate per-route HTML', '// Per-route HTML').replace('// Supported languages', '// Languages');
  assert.equal((await merge(yours, BASE.replace('// Old comment', '// New')).then((r) => r.content)).includes('i18n'), false);
  // ...but not when nutin changed it: user's removal and nutin's change clash.
  assert.equal((await merge(yours, theirs)).conflictCount, 1);
});

test('resolveConfigConflicts: only the hunks it can resolve lose their markers', async () => {
  const yours = BASE.replace('generateSEOFiles: false', 'generateSEOFiles: true').replace('minify: true', 'minify: false');
  const theirs = BASE.replace('// Old comment', '// New comment').replace('minify: true', "minify: 'esbuild'");
  const result = await merge(yours, theirs);
  assert.equal(result.gitConflicts, 2);
  assert.equal(result.conflictCount, 1);
  assert.equal(result.content.split('\n').filter((line) => line.startsWith(CONFLICT_MARKER)).length, 1);
  assert.match(result.content, /generateSEOFiles: true, {2}\/\/ Generate per-route HTML\n {2}trustedTypes: false, {5}\/\/ New comment/);
});

// Whether a merged nutin.config.js is valid JavaScript (an object literal once `export default` is dropped).
const parses = (content) => {
  try {
    new Function(`return (${content.replace('export default', '').trim()});`);
    return true;
  } catch {
    return false;
  }
};

const NESTED = `export default {
  a: 1,          // A
  builder: {
    b: 2,
  },
}
`;

test('resolveConfigConflicts: an option user added after a bracket line stays in its object', async () => {
  const yours = NESTED.replace('a: 1, ', 'a: 10,').replace('  builder: {\n', '  builder: {\n    custom: 1,\n');
  const theirs = NESTED.replace('// A', '// A2').replace('  builder: {\n', '  builder: {\n    added: 0,\n');
  const result = await merge(yours, theirs, NESTED);
  assert.equal(result.conflictCount, 0);
  assert.equal(result.content, NESTED.replace('a: 1, ', 'a: 10,').replace('// A', '// A2').replace('  builder: {\n', '  builder: {\n    custom: 1,\n    added: 0,\n'));
});

test('resolveConfigConflicts: an option user added after a bracket line nutin changed keeps the markers', async () => {
  const yours = NESTED.replace('a: 1, ', 'a: 10,').replace('  builder: {\n', '  builder: {\n    custom: 1,\n');
  const theirs = NESTED.replace('// A', '// A2').replace('  builder: {', '  builder: { // Build pipeline');
  const result = await merge(yours, theirs, NESTED);
  assert.equal(result.gitConflicts, 1);
  assert.equal(result.conflictCount, 1);
});

const LAST = `export default {
  tailwind: false, // T
  trustedTypes: false // old
}
`;

test('resolveConfigConflicts: the comma nutin added after what was the last option is kept', async () => {
  const yours = LAST.replace('// old', '// mine');
  const theirs = LAST.replace('trustedTypes: false // old', 'trustedTypes: false, // old\n  widget: { a: 1 },');
  const result = await merge(yours, theirs, LAST);
  assert.equal(result.conflictCount, 0);
  assert.match(result.content, /^ {2}trustedTypes: false, \/\/ mine\n {2}widget: \{ a: 1 \},$/m);
  assert.ok(parses(result.content), result.content);
});

test('resolveConfigConflicts: an option user added last gets a comma before one nutin added', async () => {
  const base = LAST.replace('trustedTypes: false // old', 'trustedTypes: false, // old\n  last: 0');
  const yours = base.replace('  last: 0', '  last: 0,\n  mine: 2');
  const theirs = base.replace('  last: 0', '  last: 0,\n  added: 3');
  const result = await merge(yours, theirs, base);
  assert.equal(result.conflictCount, 0);
  assert.ok(parses(result.content), result.content);
  assert.match(result.content, /mine: 2,/);
});
