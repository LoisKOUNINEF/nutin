import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

// testinNutin.setup (optional): files that prepare the app's own tests (src/app).
// Their top-level code runs once, before the test files are imported (in the runner,
// and in the worker of each isolated src/app file). Their exported beforeEach / afterEach
// run around every src/app test, outside its suite's own beforeEach / afterEach (a suite's
// beforeAll / afterAll run outside them: before the first test's, after the last one's).

// testinNutin.setup as a list of paths: one path or several.
export const setupPathsOf = (setup) => (setup === undefined ? [] : [].concat(setup));

// What's wrong with testinNutin.setup, or null.
export function findSetupError(setup, root = process.cwd()) {
  if (setup === undefined) return null;

  const paths = [].concat(setup);
  if (paths.some((file) => typeof file !== 'string' || file === '')) {
    return 'must be a path, or an array of paths, from the project root.';
  }

  const missing = paths.find((file) => !fs.existsSync(path.resolve(root, file)));
  return missing ? `lists "${missing}", which doesn't exist.` : null;
}

// Whether a test file (relative to the project root) is one of the app's own tests.
export const isAppTestFile = (file) => file.split(path.sep).join('/').startsWith('src/app/');

// The setup files an isolated test file's worker imports: none for a framework or tools test.
export const setupFilesFor = (file, paths, root = process.cwd()) => (isAppTestFile(path.relative(root, file)) ? paths : []);

/**
 * Imports the setup files, in order, and returns their hooks: [{ beforeEach, afterEach }], one per
 * file that exports either, in the files' order. Each file's afterEach undoes its own beforeEach:
 * executeQueue() runs it only once that beforeEach was reached, the last set up first.
 */
export async function loadSetupFiles(paths, root = process.cwd()) {
  const hooks = [];
  for (const file of paths) {
    const { beforeEach, afterEach } = await import(pathToFileURL(path.resolve(root, file)).href);
    if (beforeEach || afterEach) hooks.push({ beforeEach, afterEach });
  }
  return hooks;
}
