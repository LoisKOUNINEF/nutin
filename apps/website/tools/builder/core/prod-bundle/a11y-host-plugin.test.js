import esbuild from 'esbuild';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { a11yHostPlugin, isA11yHostFile, a11yHostAdapter } from './a11y-host-plugin.js';
import { PATHS } from '../app/paths.js';

describe('a11yHostPlugin', () => {
  let dir;

  // A project with a fake a11y-elements: dom.js imports ./host.js, as the real one does.
  function write(file, content) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), content);
  }

  function fakeA11y(folder) {
    write(`${folder}/package.json`, JSON.stringify({
      name: 'a11y-elements',
      type: 'module',
      exports: { './core/dom': './dist/core/dom.js', './core/host': './dist/core/host.js' },
    }));
    write(`${folder}/dist/core/host.js`, 'export const host = "DEFAULT_HOST";\n');
    write(`${folder}/dist/core/dom.js`, 'import { host } from "./host.js";\nexport const dom = `dom:${host}`;\n');
  }

  async function bundle(entry, plugins) {
    const result = await esbuild.build({
      absWorkingDir: dir,
      entryPoints: [path.join(dir, entry)],
      bundle: true,
      write: false,
      format: 'esm',
      logLevel: 'silent',
      plugins,
    });
    return result.outputFiles[0].text;
  }

  beforeEach(() => {
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-a11y-host-')));
    write('src/core/a11y-host.js', 'export const host = "APP_HOST";\n');
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('points the package\'s own ./host.js and "a11y-elements/core/host" at the adapter', async () => {
    fakeA11y('node_modules/a11y-elements');
    write('src/main.js', 'import { dom } from "a11y-elements/core/dom";\nimport { host } from "a11y-elements/core/host";\nconsole.log(dom, host);\n');
    const plugin = a11yHostPlugin({ adapter: path.join(dir, 'src/core/a11y-host.js') });

    const out = await bundle('src/main.js', [plugin]);
    expect(out).toContain('APP_HOST');
    expect(out.includes('DEFAULT_HOST')).toBe(false);

    // Without the plugin, the library's own host is bundled.
    expect(await bundle('src/main.js', [])).toContain('DEFAULT_HOST');
  });

  it('follows a copy installed from a folder through a symlink, whatever that folder is called', async () => {
    fakeA11y('checkouts/my-a11y-fork');
    fs.mkdirSync(path.join(dir, 'node_modules'), { recursive: true });
    fs.symlinkSync(path.join(dir, 'checkouts/my-a11y-fork'), path.join(dir, 'node_modules/a11y-elements'), 'dir');
    write('src/main.js', 'import { dom } from "a11y-elements/core/dom";\nconsole.log(dom);\n');

    const out = await bundle('src/main.js', [a11yHostPlugin({ adapter: path.join(dir, 'src/core/a11y-host.js') })]);
    expect(out).toContain('APP_HOST');
    expect(out.includes('DEFAULT_HOST')).toBe(false);
  });

  it('leaves any other host.js alone: the app\'s own, or another package\'s dist/core/host.js', async () => {
    write('src/app/host.js', 'export const own = "OWN_HOST";\n');
    write('node_modules/other/package.json', JSON.stringify({ name: 'other', type: 'module' }));
    write('node_modules/other/dist/core/host.js', 'export const other = "OTHER_HOST";\n');
    write('src/main.js', 'import { own } from "./app/host.js";\nimport { other } from "../node_modules/other/dist/core/host.js";\nconsole.log(own, other);\n');

    const out = await bundle('src/main.js', [a11yHostPlugin({ adapter: path.join(dir, 'src/core/a11y-host.js') })]);
    expect(out).toContain('OWN_HOST');
    expect(out).toContain('OTHER_HOST');
    expect(out.includes('APP_HOST')).toBe(false);
  });

  it('isA11yHostFile: only a11y-elements\' dist/core/host.js, and only when it exists', () => {
    fakeA11y('node_modules/a11y-elements');
    expect(isA11yHostFile(path.join(dir, 'node_modules/a11y-elements/dist/core/host.js'))).toBe(true);
    expect(isA11yHostFile(path.join(dir, 'node_modules/a11y-elements/dist/core/dom.js'))).toBe(false);
    expect(isA11yHostFile(path.join(dir, 'node_modules/a11y-elements/dist/core/missing/host.js'))).toBe(false);
    expect(isA11yHostFile(path.join(dir, 'src/core/a11y-host.js'))).toBe(false);
  });

  it('a11yHostAdapter: core/a11y-host in the temp sources, .ts or .js like the entry', () => {
    expect(a11yHostAdapter(path.join(PATHS.tempApp, 'main.ts'))).toBe(path.join(PATHS.tempSource, 'core', 'a11y-host.ts'));
    expect(a11yHostAdapter(path.join(PATHS.tempApp, 'main.js'))).toBe(path.join(PATHS.tempSource, 'core', 'a11y-host.js'));
  });
});
