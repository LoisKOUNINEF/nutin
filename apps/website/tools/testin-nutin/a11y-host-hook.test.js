import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import { redirectA11yHost } from './a11y-host-hook.js';

describe('a11y host hook', () => {
  let dir;

  function write(file, content) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), content);
  }

  const urlOf = (file) => pathToFileURL(path.join(dir, file)).href;
  const adapterUrl = new URL('../../dist/src/core/a11y-host.js', import.meta.url).href;

  beforeEach(() => {
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-a11y-hook-')));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('sends a11y-elements\' dist/core/host.js to the compiled adapter', () => {
    write('node_modules/a11y-elements/package.json', JSON.stringify({ name: 'a11y-elements' }));
    write('node_modules/a11y-elements/dist/core/host.js', '');

    expect(redirectA11yHost(urlOf('node_modules/a11y-elements/dist/core/host.js'))).toBe(adapterUrl);
  });

  it('leaves every other module alone', () => {
    write('node_modules/a11y-elements/package.json', JSON.stringify({ name: 'a11y-elements' }));
    write('node_modules/a11y-elements/dist/core/dom.js', '');
    write('node_modules/other/package.json', JSON.stringify({ name: 'other' }));
    write('node_modules/other/dist/core/host.js', '');

    for (const url of [
      urlOf('node_modules/a11y-elements/dist/core/dom.js'),
      urlOf('node_modules/other/dist/core/host.js'),
      'node:fs',
    ]) {
      expect(redirectA11yHost(url)).toBe(url);
    }
  });
});
