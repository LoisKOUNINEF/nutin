import fs from 'fs';
import path from 'path';
import { UserError } from '../../../utils/index.js';
import { PATHS } from '../app/paths.js';

export const WIDGETS_FILE = path.join(PATHS.sourceApp, 'widgets.ts');

// Names the HTML spec keeps from custom elements, though they have a hyphen.
const RESERVED = new Set(['annotation-xml', 'color-profile', 'font-face', 'font-face-src', 'font-face-uri', 'font-face-format', 'font-face-name', 'missing-glyph']);

// Skips the comment, string or template literal starting at i, and returns the index after it,
// or i when there's none there.
function skipNonCode(source, i) {
  const char = source[i];
  if (char === '/' && source[i + 1] === '/') {
    const end = source.indexOf('\n', i);
    return end === -1 ? source.length : end + 1;
  }
  if (char === '/' && source[i + 1] === '*') {
    const end = source.indexOf('*/', i + 2);
    return end === -1 ? source.length : end + 2;
  }
  if (char === "'" || char === '"') {
    let j = i + 1;
    while (j < source.length && source[j] !== char) j += source[j] === '\\' ? 2 : 1;
    return j + 1;
  }
  if (char === '`') {
    let j = i + 1;
    while (j < source.length && source[j] !== '`') {
      if (source[j] === '\\') j += 2;
      else if (source[j] === '$' && source[j + 1] === '{') j = skipBalanced(source, j + 1) + 1;
      else j++;
    }
    return j + 1;
  }
  return i;
}

// Skips whitespace and comments from i.
function skipBlank(source, i) {
  for (;;) {
    while (/\s/.test(source[i] ?? '')) i++;
    if (source[i] !== '/' || (source[i + 1] !== '/' && source[i + 1] !== '*')) return i;
    i = skipNonCode(source, i);
  }
}

// From the opening bracket at i, the index of its closing one (or the end of the source).
function skipBalanced(source, i) {
  let depth = 0;
  while (i < source.length) {
    const next = skipNonCode(source, i);
    if (next !== i) {
      i = next;
      continue;
    }
    if ('([{'.includes(source[i])) depth++;
    else if (')]}'.includes(source[i]) && --depth === 0) return i;
    i++;
  }
  return i;
}

// The keys of src/app/widgets's defineWidgets({ ... }) object, read from its source: only its own
// keys (not those nested in the values), each a quoted string, as a tag with a hyphen has to be.
export function parseWidgetTags(source) {
  let i = 0;
  let open = -1;
  while (i < source.length && open === -1) {
    const next = skipNonCode(source, i);
    if (next !== i) {
      i = next;
    } else if (source.startsWith('defineWidgets', i) && !/[\w$.]/.test(source[i - 1] ?? '')) {
      i += 'defineWidgets'.length;
      const paren = skipBlank(source, i);
      if (source[paren] === '(') open = paren;
    } else {
      i++;
    }
  }
  if (open === -1) return [];
  i = skipBlank(source, open + 1);
  // defineWidgets(map) isn't read: widgetTagProblems() reports no element.
  if (source[i] !== '{') return [];
  const tags = [];
  for (i = skipBlank(source, i + 1); source[i] !== '}' && i < source.length; i = skipBlank(source, i + 1)) {
    if (source[i] !== "'" && source[i] !== '"') {
      const found = source.slice(i).split(/[\n:,]/)[0].trim();
      throw new UserError(`write each tag in defineWidgets() as a quoted key ('my-widget': ...), found: ${found}`);
    }
    const end = skipNonCode(source, i);
    tags.push(source.slice(i + 1, end - 1));
    // Skip the value, up to the comma ending the entry or the object's closing brace.
    i = end;
    while (i < source.length && source[i] !== ',' && source[i] !== '}') {
      const next = skipNonCode(source, i);
      if (next !== i) i = next;
      else if ('([{'.includes(source[i])) i = skipBalanced(source, i) + 1;
      else i++;
    }
    if (source[i] === '}') break;
  }
  return tags;
}

// What makes these tags unusable as custom element names, or [].
// HTML allows "." in one, but not here: the tags are the styles' selectors (widget-css.js), where
// `shop.cart-x` would be <shop class="cart-x">, on the host page. The same rule as nutin's CLI
// (lib/src/common/project-types.mjs, isWidgetTag()), for the starter tag.
export function widgetTagProblems(tags) {
  if (tags.length === 0) return ['defineWidgets() lists no element (each key is a quoted tag: \'my-widget\': ...)'];
  const problems = [];
  const seen = new Set();
  for (const tag of tags) {
    if (tag.includes('.')) {
      problems.push(`"${tag}" has a ".": the tag is also the widget's CSS selector, where it would mean a class (pick "-" or "_")`);
    } else if (!/^[a-z][a-z0-9_-]*$/.test(tag) || !tag.includes('-')) {
      problems.push(`"${tag}" isn't a custom element name: lowercase letters, digits, "_" and "-", starting with a letter, with a hyphen`);
    } else if (RESERVED.has(tag)) {
      problems.push(`"${tag}" is reserved by HTML: pick another name`);
    }
    if (seen.has(tag)) problems.push(`"${tag}" is listed twice`);
    seen.add(tag);
  }
  return problems;
}

// The widget's tags, checked: throws a UserError listing the problems.
export function readWidgetTags(file = WIDGETS_FILE) {
  let tags;
  let problems;
  try {
    tags = parseWidgetTags(fs.readFileSync(file, 'utf-8'));
    problems = widgetTagProblems(tags);
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    problems = [error.message];
  }
  if (problems.length) {
    throw new UserError(`${path.relative(process.cwd(), file)}:\n  - ${problems.join('\n  - ')}`);
  }
  return tags;
}
