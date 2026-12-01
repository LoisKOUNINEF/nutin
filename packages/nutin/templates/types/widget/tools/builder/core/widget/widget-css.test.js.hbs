import fs from 'fs';
import os from 'os';
import path from 'path';
import * as sass from 'sass';
import { widgetScope, widgetReset, compileScoped, splitDocumentRules, THEME_TAG } from './widget-css.js';
import { findLeaks } from './css-leaks.js';

describe('widget-css', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-widget-css-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('widgetScope: the tag, or :is() of several', () => {
    expect(widgetScope(['my-widget'])).toBe('my-widget');
    expect(widgetScope(['a-b', 'c-d'])).toBe(':is(a-b, c-d)');
  });

  it('widgetReset: one tag stops inheriting, reads the theme variables, and its descendants revert', () => {
    const tag = THEME_TAG;
    expect(widgetReset([tag])).toBe(`${tag}{all:initial;display:block}`
      + `${tag}{font:var(--${tag}-font,16px/1.5 system-ui,sans-serif);color:var(--${tag}-color,#1f2328)}`
      + `${tag} :where(*,::before,::after){all:revert}`);
  });

  it('widgetReset: each other tag reads its own variables, then the starter tag\'s', () => {
    const tag = THEME_TAG;
    const css = widgetReset([tag, 'shop-badge']);
    expect(css.startsWith(`:is(${tag}, shop-badge){all:initial;display:block}`)).toBe(true);
    expect(css).toContain(`${tag}{font:var(--${tag}-font,16px/1.5 system-ui,sans-serif);color:var(--${tag}-color,#1f2328)}`);
    expect(css).toContain(`shop-badge{font:var(--shop-badge-font,var(--${tag}-font,16px/1.5 system-ui,sans-serif));color:var(--shop-badge-color,var(--${tag}-color,#1f2328))}`);
    expect(css.endsWith(`:is(${tag}, shop-badge) :where(*,::before,::after){all:revert}`)).toBe(true);
  });

  it('widgetReset with shadow: the element\'s rules only, nothing to revert inside', () => {
    const tags = [THEME_TAG, 'shop-badge'];
    const light = widgetReset(tags);
    const shadow = widgetReset(tags, { shadow: true });
    expect(light.startsWith(shadow)).toBe(true);
    expect(shadow.includes(':where(')).toBe(false);
    expect(shadow.includes(':host')).toBe(false);
  });

  it('splitDocumentRules: @property and @font-face out, the rest in order', () => {
    const css = '@layer theme,utilities;.a{color:red}@property --tw-x{syntax:"*";inherits:false}'
      + '@font-face{font-family:"my-widget-f}";src:url(f.woff2)}@media(min-width:1px){.b{margin:0}}'
      + '/* } */@keyframes my-widget-in{to{opacity:1}}';
    expect(splitDocumentRules(css)).toEqual({
      document: '@property --tw-x{syntax:"*";inherits:false}@font-face{font-family:"my-widget-f}";src:url(f.woff2)}',
      shadow: '@layer theme,utilities;.a{color:red}@media(min-width:1px){.b{margin:0}}/* } */@keyframes my-widget-in{to{opacity:1}}',
    });
    expect(splitDocumentRules('.a{b:c}')).toEqual({ document: '', shadow: '.a{b:c}' });
    // An escaped quote stays inside its string; what follows the last rule stays too.
    expect(splitDocumentRules('.a::before{content:"\\"}"}@font-face{font-family:"q\\""}/* end */')).toEqual({
      document: '@font-face{font-family:"q\\""}',
      shadow: '.a::before{content:"\\"}"}/* end */',
    });
  });

  it('widgetReset: its rules pass the leak check', () => {
    const tags = [THEME_TAG, 'shop-badge'];
    expect(findLeaks(widgetReset(tags), { tags })).toEqual([]);
  });

  it('compileScoped nests every rule under the scope, and leaves @keyframes and @font-face at the top', async () => {
    const file = path.join(tmpDir, 'card.component.scss');
    fs.writeFileSync(file, `@use 'vars';
.card { color: vars.$color; .title { margin: 0; } }
@media (min-width: 600px) { .card { padding: 4px; } }
@keyframes my-widget-in { to { opacity: 1; } }
@font-face { font-family: 'my-widget-font'; src: url('assets/f.woff2'); }`);
    fs.writeFileSync(path.join(tmpDir, '_vars.scss'), '$color: red;');

    const css = await compileScoped(sass, file, ':is(my-widget, my-other)');

    expect(css).toContain(':is(my-widget,my-other) .card{color:red}');
    expect(css).toContain(':is(my-widget,my-other) .card .title{margin:0}');
    expect(css).toContain('@media(min-width: 600px){:is(my-widget,my-other) .card{padding:4px}}');
    expect(css).toContain('@keyframes my-widget-in{');
    expect(css.startsWith('@font-face') || css.includes('}@font-face')).toBe(true);
  });

  it('compileScoped scopes plain CSS too (the Tailwind output)', async () => {
    const file = path.join(tmpDir, 'tw-out.css');
    fs.writeFileSync(file, '.tw\\:p-2{padding:.5rem}');
    expect(await compileScoped(sass, file, 'my-widget')).toBe('my-widget .tw\\:p-2{padding:.5rem}');
  });
});
