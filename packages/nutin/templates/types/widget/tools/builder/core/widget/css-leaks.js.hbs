// The widget CSS leak check: what in the compiled styles would reach, or never reach, outside the
// widget's elements. Parses the CSS into rules, without a dependency.

const NESTING_AT_RULES = /^@(media|supports|layer|container|scope|document|starting-style)\b/;

// The index after the string or comment starting at i, or i when there's none there. A string ends at
// its unescaped quote; one never closed, or a comment, runs to the end of the CSS.
function skipStringOrComment(css, i) {
  const c = css[i];
  if (c === '"' || c === "'") {
    let j = i + 1;
    while (j < css.length && css[j] !== c) j += css[j] === '\\' ? 2 : 1;
    return Math.min(j + 1, css.length);
  }
  if (c === '/' && css[i + 1] === '*') {
    const end = css.indexOf('*/', i + 2);
    return end === -1 ? css.length : end + 2;
  }
  return i;
}

// [{ prelude, body?, children?, start, end }]: an at-rule with a block of rules gets children.
// start/end: the rule's source, css.slice(start, end), with the whitespace and comments before it.
// Comments are left out of preludes and kept in bodies; strings are kept whole, escapes included.
export function parseCss(css) {
  let i = 0;
  function readUntil(stops) {
    let out = '';
    let depth = 0;
    while (i < css.length) {
      const next = skipStringOrComment(css, i);
      if (next !== i) {
        if (css[i] !== '/') out += css.slice(i, next);
        i = next;
        continue;
      }
      const c = css[i];
      if (c === '(') depth++;
      if (c === ')') depth--;
      if (depth === 0 && stops.includes(c)) break;
      out += c;
      i++;
    }
    return out;
  }
  function skipBlock() {
    let depth = 1;
    const start = i;
    while (depth > 0 && i < css.length) {
      const next = skipStringOrComment(css, i);
      if (next !== i) {
        i = next;
        continue;
      }
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      i++;
    }
    return css.slice(start, i - 1);
  }
  function block() {
    const rules = [];
    while (i < css.length) {
      const start = i;
      const prelude = readUntil('{};').trim();
      const c = css[i++];
      if (c === '}' || c === undefined) break;
      if (c === ';') {
        if (prelude) rules.push({ prelude, start, end: i });
        continue;
      }
      const content = NESTING_AT_RULES.test(prelude) ? { children: block() } : { body: skipBlock() };
      rules.push({ prelude, ...content, start, end: i });
    }
    return rules;
  }
  return block();
}

function splitSelectors(selector) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const c of selector) {
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (c === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += c;
    }
  }
  parts.push(current.trim());
  return parts;
}

// One space for a descendant combinator, none around the others, nor inside parentheses.
const compact = (selector) => selector.replace(/\s+/g, ' ').replace(/\s*([>+~,])\s*/g, '$1').replace(/\( /g, '(').replace(/ \)/g, ')').trim();

// At-rules that name something document-wide (it would clash with the host page's), by kind: what the
// messages call it, and its name, from the prelude after the kind (rest) or the body.
const GLOBAL_NAME_AT_RULES = {
  keyframes: { label: '@keyframes', nameOf: (rest) => rest },
  '-webkit-keyframes': { label: '@keyframes', nameOf: (rest) => rest },
  property: { label: '@property', nameOf: (rest) => rest },
  'counter-style': { label: '@counter-style', nameOf: (rest) => rest },
  'font-face': { label: '@font-face family', nameOf: (_rest, body) => body?.match(/font-family:\s*([^;]+)/)?.[1] ?? '' },
};

// At-rules that apply to the whole page, whatever they're nested in.
const PAGE_WIDE_AT_RULES = new Set(['import', 'namespace', 'page']);

// An at-rule's kind and what follows it: '@keyframes spin' → ['keyframes', 'spin'].
function splitAtRule(prelude) {
  const [, kind = '', rest = ''] = prelude.match(/^@([\w-]+)\s*(.*)$/) ?? [];
  return [kind, rest];
}

// The problem with a document-wide name (@keyframes, @font-face family...), or null when it starts
// with one of the tags. Tailwind's own `@property --tw-*` are accepted with options.tailwind.
function globalNameProblem(rule, { tags, tailwind = false }) {
  const [kind, rest] = splitAtRule(rule.prelude);
  const atRule = GLOBAL_NAME_AT_RULES[kind];
  if (!atRule) return null;
  const name = atRule.nameOf(rest, rule.body).trim().replace(/^["']|["']$/g, '');
  if (atRule.label === '@property' && tailwind && name.startsWith('--tw-')) return null;
  const prefixes = atRule.label === '@property' ? tags.map((tag) => `--${tag}`) : tags;
  if (prefixes.some((prefix) => name.startsWith(prefix))) return null;
  return `${atRule.label} "${name}" is document-wide: start its name with ${prefixes[0]}`;
}

// What follows the tag (or :is() of the tags) a selector starts with: '' for the element itself,
// null when it doesn't start with one.
function scopedRest(selector, tags) {
  const flat = compact(selector);
  for (const scope of [...tags, `:is(${tags.join(',')})`]) {
    if (flat === scope) return '';
    if (flat.startsWith(scope) && /^[ >+~.#:[]/.test(flat.slice(scope.length))) return flat.slice(scope.length);
  }
  return null;
}

function selectorProblem(selector, tags) {
  const rest = scopedRest(selector, tags);
  if (rest === null) return `"${selector}" isn't under ${tags.join(', ')}: it would style the host page`;
  if (/^[+~]/.test(rest)) return `"${selector}" styles the element's siblings: they're the host page's`;
  if (/^ ?(html|body|:root|:host)\b/.test(rest)) return `"${selector}" never matches: ${rest.trim().split(/[ >+~]/)[0]} is outside the widget`;
  return null;
}

// Every rule, nested ones included, in order, without the at-rules that hold them.
function flattenRules(rules) {
  return rules.flatMap((rule) => (rule.children ? flattenRules(rule.children) : [rule]));
}

// The problems of one rule (see findLeaks()).
function ruleProblems(rule, options) {
  const problems = [];
  const rootRelative = rule.body?.match(/url\((["']?)\/(?!\/)[^)]*\)/);
  if (rootRelative) problems.push(`${rootRelative[0]} resolves against the host page: write it relative (url('assets/…')), it then resolves against widget.js`);
  if (!rule.prelude.startsWith('@')) {
    return [...problems, ...splitSelectors(rule.prelude).map((selector) => selectorProblem(selector, options.tags))];
  }
  const [kind] = splitAtRule(rule.prelude);
  if (PAGE_WIDE_AT_RULES.has(kind)) problems.push(`@${kind} applies to the whole page`);
  return [...problems, globalNameProblem(rule, options)];
}

/**
 * The problems in the widget's compiled CSS, as messages ([] when none).
 * - every selector starts with one of the tags, or with :is(…the tags), and goes inside it: not to its
 *   siblings (+, ~), which are the host page's;
 * - none targets html, body, :root or :host under them, which never match inside the element;
 * - global names (@keyframes, @font-face families, @property, @counter-style) start with one of the tags:
 *   they're document-wide, and would clash with the host page's;
 * - no @import (it loads for the whole page), no root-relative url() (it resolves against the host page).
 * options.tailwind: Tailwind's own `@property --tw-*` are accepted (every Tailwind v4 build registers the same).
 */
export function findLeaks(css, { tags, tailwind = false }) {
  return flattenRules(parseCss(css)).flatMap((rule) => ruleProblems(rule, { tags, tailwind })).filter(Boolean);
}

/**
 * The document-wide names in the CSS a widget in shadow roots adds to the page (document.css:
 * @font-face, @property): they start with one of the tags, as in findLeaks(). Its selectors are the
 * elements' own reset, and a shadow root's rules can't reach outside it, so nothing else is checked.
 */
export function findGlobalNameLeaks(css, { tags, tailwind = false }) {
  return flattenRules(parseCss(css)).map((rule) => globalNameProblem(rule, { tags, tailwind })).filter(Boolean);
}
