import path from 'path';
import { pathToFileURL } from 'url';
import { parseCss } from './css-leaks.js';

// The selector every widget rule sits under. :is() takes the specificity of its most specific
// argument, so several tags weigh as much as one.
export function widgetScope(tags) {
  return tags.length === 1 ? tags[0] : `:is(${tags.join(', ')})`;
}

// The theme variables every element falls back to, named after the starter tag (as the Trusted Types
// policy is): --nutin-configurator-font and --nutin-configurator-color.
export const THEME_TAG = 'nutin-configurator';
const DEFAULT_FONT = '16px/1.5 system-ui,sans-serif';
const DEFAULT_COLOR = '#1f2328';

// A tag's font and color: its own variables, then the shared ones (the starter tag's own rule reads
// them once), then the defaults.
function themeRule(tag) {
  const read = (property, fallback) => tag === THEME_TAG
    ? `var(--${tag}-${property},${fallback})`
    : `var(--${tag}-${property},var(--${THEME_TAG}-${property},${fallback}))`;
  return `${tag}{font:${read('font', DEFAULT_FONT)};color:${read('color', DEFAULT_COLOR)}}`;
}

// Prepended to the styles. On the element, `all: initial` stops what it would inherit from the host
// page (font, color, line-height…); custom properties still come through, for theming: each tag's
// font and color read them (themeRule()).
// Inside it, host rules on bare elements (*, div, button) set what the widget leaves alone: reverted
// to the browser's styles, at (0,0,1) like theirs, and the widget's sheet comes later, so it wins the tie.
// The widget's own rules are more specific. Host #id rules and !important still get through.
// With `shadow` (encapsulation: 'shadow'), the element's rules only: the host page's rules can't reach
// inside its shadow root, so nothing there needs reverting. They stay in the page's stylesheet
// (document.css), not on :host: a page rule on the element itself (`*`, the tag) beats :host, whatever
// its specificity, and its inherited properties would reach inside.
export function widgetReset(tags, { shadow = false } = {}) {
  const scope = widgetScope(tags);
  const element = `${scope}{all:initial;display:block}` + tags.map(themeRule).join('');
  return shadow ? element : element + `${scope} :where(*,::before,::after){all:revert}`;
}

const DOCUMENT_RULE = /^@(property|font-face)\b/;

// The top-level rules a shadow root's stylesheet ignores, though they're document-wide anyway:
// @property (Tailwind's) and @font-face. Returns { document, shadow }: those rules, and the rest, in
// order, each as written (with the comments before it).
export function splitDocumentRules(css) {
  const parts = { document: '', shadow: '' };
  const rules = parseCss(css);
  for (const rule of rules) {
    parts[DOCUMENT_RULE.test(rule.prelude) ? 'document' : 'shadow'] += css.slice(rule.start, rule.end).trim();
  }
  // What follows the last rule (a comment, an unterminated statement).
  parts.shadow += css.slice(rules.at(-1)?.end ?? 0).trim();
  return parts;
}

// A stylesheet (.scss or .css) compiled under the scope, through sass:meta's load-css: every rule
// is nested under it, @font-face and @keyframes are left at the top level. options: sass's.
export async function compileScoped(sass, file, scope, options = {}) {
  const name = path.basename(file).replace(/\.s?css$/, '');
  const source = `@use 'sass:meta';\n${scope} { @include meta.load-css('./${name}'); }\n`;
  const result = await sass.compileStringAsync(source, {
    ...options,
    url: pathToFileURL(path.join(path.dirname(file), `__widget-scope-${name}.scss`)),
    style: 'compressed',
  });
  return result.css;
}
