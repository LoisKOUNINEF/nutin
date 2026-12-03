import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { FileGenerator } from '../common/file-generator.mjs';
import { buildTypeContext } from '../common/project-types.mjs';
import { patchBaseTemplates } from './base-template-patcher.mjs';
import { print } from '../utils/print.mjs';

test('patchBaseTemplates: patches gated templates from every project layer, at their generated path', async (t) => {
  for (const method of ['info', 'gray', 'warn']) t.mock.method(print, method, () => {});
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-patch-'));
  try {
    const templates = path.join(tmp, 'templates');
    const project = path.join(tmp, 'project');
    const files = {
      [`${templates}/base/branches/tools/x.js.hbs`]: 'a\n{{#if markdown}}m\n{{/if}}b\n',
      [`${templates}/types/webapp/branches/src/routes.ts.hbs`]: 'r\n{{#if markdown}}md routes\n{{/if}}',
      [`${templates}/base/branches/tools/dev/w.js.hbs`]: '{{#if markdown}}watch md\n{{/if}}watch\n',
      [`${project}/tools/x.js`]: 'a\nb\n',
      [`${project}/src/routes.ts`]: 'r\n',
    };
    for (const [file, content] of Object.entries(files)) {
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, content);
    }
    const generator = new FileGenerator();
    generator.getTemplatesRoot = () => templates;
    const feature = { key: 'markdown' };

    await patchBaseTemplates(project, feature, { lang: 'ts', ...buildTypeContext({ type: 'webapp' }), markdown: true }, generator);
    assert.equal(await fs.readFile(`${project}/tools/x.js`, 'utf8'), 'a\nm\nb\n');
    assert.equal(await fs.readFile(`${project}/src/routes.ts`, 'utf8'), 'r\nmd routes\n');
    // Missing on disk (the webapp's tools/dev/w.js): reported, not created.
    await assert.rejects(fs.stat(`${project}/tools/dev/w.js`), /ENOENT/);
    assert.match(print.warn.mock.calls.map((c) => c.arguments[0]).join('\n'), /tools\/dev\/w\.js automatically \(file not found\)/);

    // An extension never gets tools/dev/ (the type's excludes), nor webapp's routes: nothing to report.
    print.warn.mock.resetCalls();
    await patchBaseTemplates(project, feature, { lang: 'ts', ...buildTypeContext({ type: 'extension' }), markdown: true }, generator);
    assert.equal(print.warn.mock.callCount(), 0);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});
