import fs from 'fs';
import os from 'os';
import path from 'path';
import { addTags } from './add-tags.js';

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

  it('writes the modified html to filePath', async () => {
    const html = '<html><head></head><body></body></html>';

    const result = await addTags(html, filePath);

    expect(fs.readFileSync(filePath, 'utf8')).toBe(result);
  });
});
