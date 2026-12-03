import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { FileGenerator } from './file-generator.mjs';
import { buildTypeContext } from './project-types.mjs';
import { print } from '../utils/print.mjs';

let tmp;
const generator = new FileGenerator();

async function writeTree(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await fs.writeFile(path.join(root, rel), content);
  }
}

const contextFor = (source, extra = {}) => ({ lang: 'ts', ...buildTypeContext(source), ...extra });
const paths = (tree) => [...tree.keys()].map((p) => p.split(path.sep).join('/')).sort();

beforeEach(async (t) => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'nutin-layers-'));
  for (const method of ['section', 'info']) t.mock.method(print, method, () => {});
});
afterEach(async () => fs.rm(tmp, { recursive: true, force: true }));

const LAYOUT = {
  'base/a.txt': 'a',
  'base/empty/.gitkeep': '',
  'base/tools/dev/serve.js': 'serve',
  'base/branches/b.txt.hbs': '{{#if router}}routed{{else}}router-less{{/if}}',
  'base/branches/tools/dev/watcher.js.hbs': '{{#if markdown}}md{{/if}}watch',
  'types/webapp/w.txt': 'w',
  'types/extension/e.txt': 'e',
  'types/extension/branches/surface.txt.hbs': '{{extension}}',
  'features/docker/f.txt': 'f',
  'features/docker/branches/fb.txt.hbs': '{{#if router}}r{{/if}}',
  'features/docker/types/webapp/fw.txt': 'fw',
};

test('collectTemplateTree: base, branches, the type\'s layer, then each feature\'s; layer folders never generated', async () => {
  await writeTree(tmp, LAYOUT);

  const webapp = await generator.collectTemplateTree(tmp, contextFor({ type: 'webapp' }, { docker: true }));
  assert.deepEqual(paths(webapp), ['a.txt', 'b.txt', 'f.txt', 'fb.txt', 'fw.txt', 'tools/dev/serve.js', 'tools/dev/watcher.js', 'w.txt']);
  assert.equal(webapp.get('b.txt').content, 'routed');

  // The type's excludes (tools/dev/), its own layer, and its branches.
  const extension = await generator.collectTemplateTree(tmp, contextFor({ type: 'extension', extension: 'popup' }));
  assert.deepEqual(paths(extension), ['a.txt', 'b.txt', 'e.txt', 'surface.txt']);
  assert.equal(extension.get('b.txt').content, 'router-less');
  assert.equal(extension.get('surface.txt').content, 'popup');
});

test('collectTemplateTree: an extension popup gets no background script (contextExcludes), a side panel does', async () => {
  await writeTree(tmp, { 'base/a.txt': 'a', 'types/extension/branches/src/extension/background.ts.hbs': 'worker' });
  const tree = async (surface) => paths(await generator.collectTemplateTree(tmp, contextFor({ type: 'extension', extension: surface })));
  assert.deepEqual(await tree('popup'), ['a.txt']);
  assert.deepEqual(await tree('side-panel'), ['a.txt', 'src/extension/background.ts']);
});

test('partials: a type\'s partials/ fill the shared templates\' {{#> name}} blocks, nothing elsewhere; never generated', async () => {
  await writeTree(tmp, {
    'base/branches/doc.md.hbs': '# Doc\n{{#> doc-section}}\n{{/doc-section}}\nend {{#if router}}routed{{/if}}\n',
    'types/webapp/w.txt': 'w',
    'types/widget/partials/doc-section.md.hbs': '## {{widgetTag}}\n',
  });

  const widget = await generator.collectTemplateTree(tmp, contextFor({ type: 'widget' }, { widgetTag: 'shop-widget' }));
  assert.equal(widget.get('doc.md').content, '# Doc\n## shop-widget\nend \n');
  assert.ok(!paths(widget).some((p) => p.includes('partials')));

  const webapp = await generator.collectTemplateTree(tmp, contextFor({ type: 'webapp' }));
  assert.equal(webapp.get('doc.md').content, '# Doc\nend routed\n');

  const out = path.join(tmp, 'out');
  await generator.generateProjectFromTemplates(out, contextFor({ type: 'widget' }, { widgetTag: 'shop-widget' }), tmp);
  assert.equal(await fs.readFile(path.join(out, 'doc.md'), 'utf8'), '# Doc\n## shop-widget\nend \n');
  await assert.rejects(fs.stat(path.join(out, 'partials')), /ENOENT/);
});

test('generateProjectFromTemplates: creates empty folders, but not excluded ones', async () => {
  await writeTree(tmp, LAYOUT);
  const out = path.join(tmp, 'out');
  await generator.generateProjectFromTemplates(out, contextFor({ type: 'extension' }), tmp);
  assert.ok((await fs.stat(path.join(out, 'empty'))).isDirectory());
  await assert.rejects(fs.stat(path.join(out, 'tools', 'dev')), /ENOENT/);
  assert.equal(await fs.readFile(path.join(out, 'surface.txt'), 'utf8'), 'side-panel');
});

test('collectTemplateTree: an older version\'s legacy layout (no types/ folder)', async () => {
  await writeTree(tmp, {
    'base/a.txt': 'a',
    'base/src/app/routes.ts.hbs': 'routes',
    'base/tools/dev/serve.js': 'serve',
    'extension/x.txt.hbs': '{{extension}}',
    'features/docker/f.txt': 'f',
  });
  const extension = contextFor({ type: 'extension', extension: 'popup' });

  assert.deepEqual(paths(await generator.collectTemplateTree(tmp, extension)), ['a.txt', 'x.txt']);
  // nutin-update's baseline: what NOT_IN_EXTENSIONS lists is rendered too, to report it as no longer generated.
  assert.deepEqual(paths(await generator.collectTemplateTree(tmp, extension, { includeExtensionExclusions: true })),
    ['a.txt', 'src/app/routes.ts', 'tools/dev/serve.js', 'x.txt']);
  assert.deepEqual(paths(await generator.collectTemplateTree(tmp, contextFor({}, { docker: true }))),
    ['a.txt', 'f.txt', 'src/app/routes.ts', 'tools/dev/serve.js']);
});
