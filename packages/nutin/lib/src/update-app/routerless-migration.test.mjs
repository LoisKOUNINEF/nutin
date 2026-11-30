import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { findRouterlessSteps } from './routerless-migration.mjs';

const OLD_MAIN = `import { initI18n } from '../core/index.js';
document.addEventListener('DOMContentLoaded', async () => {
  await initI18n();
  new App();
});
`;

test('findRouterlessSteps: stale code files and initI18n in main.ts, for a type without the router', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-routerless-'));
  try {
    await fs.mkdir(path.join(dir, 'src', 'app'), { recursive: true });
    await fs.writeFile(path.join(dir, 'src', 'app', 'main.ts'), OLD_MAIN);
    const stale = [{ relPath: path.join('src', 'core', 'services', 'router', 'router.ts') }, { relPath: path.join('config', 'seo.json') }];

    const steps = await findRouterlessSteps(dir, { router: false }, stale);
    assert.equal(steps.length, 2);
    assert.match(steps[0], /^Delete the 1 file\(s\)[^\n]*\n {2}- `src\/core\/services\/router\/router.ts`$/);
    assert.doesNotMatch(steps[0], /seo\.json/);
    assert.match(steps[1], /In `src\/app\/main.ts`, remove `initI18n`/);

    // Already done by hand: nothing left.
    await fs.writeFile(path.join(dir, 'src', 'app', 'main.ts'), 'new App();\n');
    assert.deepEqual(await findRouterlessSteps(dir, { router: false }, []), []);

    // A type with the router: never.
    await fs.writeFile(path.join(dir, 'src', 'app', 'main.ts'), OLD_MAIN);
    assert.deepEqual(await findRouterlessSteps(dir, { router: true }, stale), []);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
