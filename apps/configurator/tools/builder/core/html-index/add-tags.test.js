import fs from 'fs';
import os from 'os';
import path from 'path';
import { addTags, widgetScriptTag } from './add-tags.js';

describe('addTags', () => {
  let tmpDir;
  let filePath;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-add-tags-'));
    filePath = path.join(tmpDir, 'index.html');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('inserts the deferred widget.js script before </head>, with no stylesheet', async () => {
    const html = '<html><head><title>T</title></head><body></body></html>';

    const result = await addTags(html, filePath);

    expect(result).toBe('<html><head><title>T</title><script src="/widget.js" defer></script></head><body></body></html>');
  });

  it('falls back to inserting the script before <title> when there is no </head>', async () => {
    const html = '<html><title>T</title><body></body></html>';

    const result = await addTags(html, filePath);

    expect(result).toBe('<html><script src="/widget.js" defer></script><title>T</title><body></body></html>');
  });

  it('inserts widget.js for a widget in one mode, whichever it is', async () => {
    const html = '<html><head></head><body></body></html>';

    expect(await addTags(html, filePath, { modes: ['shadow'] })).toBe('<html><head><script src="/widget.js" defer></script></head><body></body></html>');
  });

  it('inserts a loader that picks widget.shadow.js on ?shadow for a widget in both modes', async () => {
    const html = '<html><head></head><body></body></html>';

    const result = await addTags(html, filePath, { modes: ['light', 'shadow'] });

    expect(result).toBe(`<html><head>${widgetScriptTag(['light', 'shadow'])}</head><body></body></html>`);
    // Run in the test's window: the loader appends the script for the page's URL.
    const run = (search) => {
      const before = document.head.querySelectorAll('script').length;
      new Function('location', widgetScriptTag(['light', 'shadow']).replace(/^<script>|<\/script>$/g, ''))({ search });
      const added = [...document.head.querySelectorAll('script')].slice(before);
      added.forEach((script) => script.remove());
      return added.map((script) => script.getAttribute('src'));
    };
    expect(run('')).toEqual(['/widget.js']);
    expect(run('?shadow')).toEqual(['/widget.shadow.js']);
    expect(run('?x=1&shadow')).toEqual(['/widget.shadow.js']);
  });

  it('writes the modified html to filePath', async () => {
    const html = '<html><head></head><body></body></html>';

    const result = await addTags(html, filePath);

    expect(fs.readFileSync(filePath, 'utf8')).toBe(result);
  });
});
