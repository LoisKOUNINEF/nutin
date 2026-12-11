import fs from 'fs';
import os from 'os';
import path from 'path';
import { setupPathsOf, findSetupError, isAppTestFile, setupFilesFor, loadSetupFiles } from './setup-files.js';

describe('setup-files', () => {
  let root;
  const write = (file, content = '') => {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'setup-files-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('setupPathsOf reads one path or several', () => {
    expect(setupPathsOf(undefined)).toEqual([]);
    expect(setupPathsOf('a.js')).toEqual(['a.js']);
    expect(setupPathsOf(['a.js', 'b.js'])).toEqual(['a.js', 'b.js']);
  });

  it('findSetupError accepts no setup, and existing files', () => {
    write('src/app/testing/setup.js');
    write('src/app/testing/other.js');
    expect(findSetupError(undefined, root)).toBe(null);
    expect(findSetupError('src/app/testing/setup.js', root)).toBe(null);
    expect(findSetupError(['src/app/testing/setup.js', 'src/app/testing/other.js'], root)).toBe(null);
  });

  it('findSetupError rejects what is not a path', () => {
    expect(findSetupError(true, root)).toContain('must be a path');
    expect(findSetupError('', root)).toContain('must be a path');
    expect(findSetupError(['a.js', 3], root)).toContain('must be a path');
  });

  it('findSetupError names a missing file', () => {
    write('src/app/testing/setup.js');
    expect(findSetupError(['src/app/testing/setup.js', 'nope.js'], root)).toBe('lists "nope.js", which doesn\'t exist.');
  });

  it('isAppTestFile is true for src/app tests only', () => {
    expect(isAppTestFile(path.join('src', 'app', 'a.test.js'))).toBeTruthy();
    expect(isAppTestFile(path.join('src', 'core', 'a.test.js'))).toBeFalsy();
    expect(isAppTestFile(path.join('src', 'application', 'a.test.js'))).toBeFalsy();
    expect(isAppTestFile(path.join('tools', 'a.test.js'))).toBeFalsy();
  });

  it('setupFilesFor gives an isolated file\'s worker the setup files only for an src/app test', () => {
    const paths = ['src/app/testing/setup.js'];
    expect(setupFilesFor(path.join(root, 'src', 'app', 'a.test.js'), paths, root)).toEqual(paths);
    expect(setupFilesFor(path.join(root, 'src', 'core', 'a.test.js'), paths, root)).toEqual([]);
    expect(setupFilesFor(path.join(root, 'tools', 'a.test.js'), paths, root)).toEqual([]);
  });

  it('loadSetupFiles runs each file and pairs its hooks', async () => {
    const calls = [];
    globalThis.__setupFilesTest = calls;
    try {
      write('one.js', `
        globalThis.__setupFilesTest.push('load one');
        export const beforeEach = () => globalThis.__setupFilesTest.push('before one');
        export const afterEach = () => globalThis.__setupFilesTest.push('after one');
      `);
      write('two.js', `
        globalThis.__setupFilesTest.push('load two');
        export const beforeEach = () => globalThis.__setupFilesTest.push('before two');
        export const afterEach = () => globalThis.__setupFilesTest.push('after two');
      `);
      write('none.js', `globalThis.__setupFilesTest.push('load none');`);

      const hooks = await loadSetupFiles(['one.js', 'none.js', 'two.js'], root);
      hooks.forEach(({ beforeEach }) => beforeEach());
      hooks.forEach(({ afterEach }) => afterEach());

      // none.js exports no hook: it isn't in the list.
      expect(hooks.length).toBe(2);
      expect(calls).toEqual(['load one', 'load none', 'load two', 'before one', 'before two', 'after one', 'after two']);
    } finally {
      delete globalThis.__setupFilesTest;
    }
  });

  it('loadSetupFiles rejects with the error a file throws', async () => {
    write('broken.js', `throw new Error('setup broke');`);
    let error = null;
    try {
      await loadSetupFiles(['broken.js'], root);
    } catch (err) {
      error = err;
    }
    expect(error?.message).toBe('setup broke');
  });
});
