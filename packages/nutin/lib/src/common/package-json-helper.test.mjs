import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runScriptCommand, detectPackageManager, getAllScripts, PACKAGE_MANAGERS } from './package-json-helper.mjs';
import { buildTypeContext } from './project-types.mjs';

test('runScriptCommand: npm needs "--" before flags, the others don\'t', () => {
  assert.equal(runScriptCommand('npm', 'build'), 'npm run build');
  assert.equal(runScriptCommand('npm', 'build', '-y'), 'npm run build -- -y');
  for (const pm of ['yarn', 'pnpm', 'bun']) {
    assert.equal(runScriptCommand(pm, 'build', '-y'), `${pm} run build -y`);
  }
});

test('detectPackageManager: from the lockfile, npm by default', async () => {
  const lockfiles = { 'pnpm-lock.yaml': 'pnpm', 'yarn.lock': 'yarn', 'bun.lock': 'bun', 'bun.lockb': 'bun' };
  for (const [lockfile, expected] of Object.entries(lockfiles)) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-pm-'));
    try {
      await fs.writeFile(path.join(dir, lockfile), '');
      assert.equal(await detectPackageManager(dir), expected);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
  const empty = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-pm-'));
  try {
    assert.equal(await detectPackageManager(empty), 'npm');
  } finally {
    await fs.rm(empty, { recursive: true, force: true });
  }
  assert.deepEqual(PACKAGE_MANAGERS, ['npm', 'yarn', 'pnpm', 'bun']);
});

test('getAllScripts: each type\'s own scripts, from its context flags', () => {
  const scriptsOf = (type) => Object.keys(getAllScripts({ lang: 'ts', ...buildTypeContext({ type }, 'app') }));
  const webapp = scriptsOf('webapp');
  assert.ok(webapp.includes('dev') && !webapp.includes('validate:widget') && !webapp.includes('validate:extension'));
  const widget = scriptsOf('widget');
  assert.ok(widget.includes('dev') && widget.includes('validate:widget'));
  const extension = scriptsOf('extension');
  assert.ok(!extension.includes('dev') && extension.includes('validate:extension') && !extension.includes('validate:widget'));
});
