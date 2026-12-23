# How do I control HTML sanitization?

## Escaping with `html`

Write templates with the `html` tag. Every `${}` in an `html` template is HTML-escaped, wherever the value comes from (an input, an HTTP response, localStorage, the server):

```ts
import { Component, html, raw, trustedRaw } from '../../../core/index.js';

const templateFn = (task: ITask) => html`<li title="${task.name}">${task.name}</li>`;
```

A task named `<button data-event="click:_remove">x</button>` renders as that text, not as a button.

- Nested `html` results are inserted as-is, so templates can be built from helper functions that return `html`.
- Arrays are inserted item by item. Use [`nutinFor()`](./HOWDOI_USE_CONDITIONAL_AND_ITERATIVE_RENDERING.md#nutinfor), or map to `html` results and leave out `.join('')`:

```ts
const templateFn = (tasks: ITask[]) => html`<ul>${tasks.map((task) => html`<li>${task.name}</li>`)}</ul>`;
```

- `null`, `undefined` and `false` render as nothing, so `${done && html`<span>Done</span>`}` works.
- An unquoted attribute value is quoted for you: `html`<div title=${x}>`` renders `title="…"`, so a value with spaces can't add attributes. Quote your attributes anyway.
- `raw()` inserts markup unescaped, e.g. rich text from a CMS. At render it's parsed where it sits (inside `<svg>`, `<table>`, … too), Nutin's binding attributes (`data-event`, `data-component`, `data-catalog`, `data-bind`, `data-i18n`, `data-pipe`, `data-pipe-source`) are removed from it, and it's sanitized at the component's `trustLevel` (below). So the markup can't call your component's methods or mount children. It also loses any `id` or `name` that names a property of `document` or of a `<form>` (`createElement`, `body`, `cookie`, `title`, `action`, `attributes`, `parentElement`, …) or starts with `__NUTIN`. Once inserted, such a name would shadow that property ("DOM clobbering"): `<img name="createElement">` replaces `document.createElement` for the whole page. Your own template keeps its names, so a `name="title"` field still works:

```ts
const templateFn = (post: IPost) => html`<article>${raw(post.bodyHtml)}</article>`;
```

For HTML written by your users, sanitize it before `raw()`: see [Untrusted rich HTML](#untrusted-rich-html).

- `trustedRaw()` inserts markup as-is, binding attributes included. Use it only for markup you wrote or compiled yourself, e.g. Markdown pages whose internal links use `data-event`:

```ts
const templateFn = (page: IPage) => html`<article>${trustedRaw(page.html)}</article>`;
```

Where `raw()` sits decides how it's handled:

- Between elements: complete markup, as above. Half an element (an unclosed `<div>`) gets closed by the parser.
- Returned directly from `generateTemplate()` (or as a `nutinIf` branch returned there): like between elements.
- Inside a tag (`<input ${raw('checked')}>`): attributes only. Event handlers, `srcdoc`, binding attributes and `javascript:` URLs are dropped.
- Inside an attribute value: escaped like any other value.
- Inside `<textarea>` or `<title>`, which only hold text: inserted as text, the way `innerHTML` would put it there. Entities are decoded and tags show as written, and `raw('</textarea>…')` can't close the element.

An untagged template literal escapes nothing. The build warns about every untagged `template`/`templateFn` that contains `${}`.

## Trust levels

Every component's rendered template is also sanitized before it's inserted. It's parsed once and the sanitized nodes are inserted as they are, never turned back into a string and parsed again (that second parse is what mutation XSS relies on). It's a second layer, mainly for `raw()` content. Set `trustLevel` once, via `super()`:

```ts
export class NoteComponent extends Component {
  constructor(mountTarget: HTMLElement, config: { html: string }) {
    // trust the rich-text HTML for this component's entire template
    super({ templateFn: () => html`<div>${raw(config.html)}</div>`, mountTarget, trustLevel: 'trusted' });
  }
}
```

```ts
// Nutin.TrustLevel
type TrustLevel = 'strict' | 'normal' | 'trusted'; // default: 'normal'
```

| Level | Behavior |
|---|---|
| `trusted` | No sanitization: the markup is used as written. `raw()` still removes binding attributes. |
| `normal` | Default. Strips `<script>`, `<style>`, `<link>`, `<base>`, `<meta>` and `<noscript>` elements (HTML, SVG and MathML alike), any attribute whose name starts with `on` (`onclick`, `onerror`, ...), `srcdoc` attributes, attributes whose value closes a raw-text element (`</style>`, `</noscript>`, `</textarea>`, …: once serialized and parsed again they would end that element), SVG `<animate>`/`<set>` elements that rewrite one of the URL attributes below, and `href`/`src`/`action`/`formaction`/`poster`/`background`/`xlink:href` attributes whose value is a `javascript:` URL (including whitespace-obfuscated variants like `java\tscript:`). Also removes `data:` and `javascript:` documents from `<iframe>`/`<object>`/`<embed>` (`src`/`data`). |
| `strict` | Everything `normal` does, plus strips `<iframe>`, `<object>`, `<embed>` tags, and also removes `data:` URLs from the URL attributes. |

`trustLevel` is per-instance and applies to every render. It's a blocklist, so it can't catch everything. It also keeps `data-event` and the other binding attributes, because your own template needs them. Never rely on it alone for untrusted data: escape with `html`, and sanitize untrusted HTML [with DOMPurify](#untrusted-rich-html) before `raw()`.

Escaping can't help with a URL: in ``html`<a href="${link}">``, a `link` of `javascript:…` contains nothing to escape. So `html` checks values in `href`, `src`, `action`, `formaction`, `poster`, `background` and `xlink:href` itself, at every trust level: a value that makes the attribute a `javascript:` URL is replaced with `about:invalid#nutin-blocked`, and a warning is logged in development. A URL whose scheme is written in the template (`href="/users/${id}"`, `href="https://…/${path}"`) is left alone. Other schemes are still up to you: `data:` URLs are only removed at `strict`.

At `trusted`, data inside an event handler or `srcdoc` attribute runs as code: in `onclick="go('${x}')"`, the escaped quotes in `x` are decoded before the script runs. Use `data-event` with a token instead (below).

## Untrusted rich HTML

When the HTML comes from users (comments, messages, a third-party feed), run it through [DOMPurify](https://github.com/cure53/DOMPurify) first, then pass the result to `raw()`:

```bash
npm install dompurify
```

```ts
import DOMPurify from 'dompurify';
import { Component, html, raw } from '../../../core/index.js';

const templateFn = (comment: IComment) => html`<div class="comment">${raw(DOMPurify.sanitize(comment.bodyHtml))}</div>`;
```

Each does a different job:

- DOMPurify is an allowlist, kept up to date against browser parsing quirks. Nutin's trust levels are a blocklist (above).
- DOMPurify keeps `data-*` attributes by default, so `data-event` and `data-component` survive it. `raw()` is what removes them, so the markup can't call your component's methods.

## Data in `data-event` and `style`

Escaping keeps data inside the attribute, but these attributes give meaning to its content:

- `data-event` arguments are split on `,` and `@tokens` are resolved, so `data-event="click:_select:${item.id}"` with an id like `1,@target` passes extra arguments. Put the value in its own attribute and read it with a token: `data-id="${item.id}" data-event="click:_select:@dataset:id"`.
- `style="color:${color}"` lets the value add other declarations (`red;background-image:url(…)`). Validate it, or pick from a fixed list of classes instead.

## Escaping outside templates

`SecurityHelper.escapeHtml()` escapes a single value, e.g. for a string you build outside an `html` template:

```ts
import { SecurityHelper } from '../../../core/index.js';

const safeName = SecurityHelper.escapeHtml(userInput.name);
```

It returns `''` for `null`/`undefined` and stringifies other values first. Don't pass its result into an `html` template: it would be escaped twice.

`SecurityHelper` also exposes the steps `render()` uses, for markup you insert yourself:

- `sanitizeToFragment(value, trustLevel?)` — sanitizes a template and returns its nodes, ready to insert (what `render()` does). `sanitizeTemplate(value, trustLevel?)` returns the sanitized markup as a string.
- `isScriptUrl(name, value)` — whether `value` makes the URL attribute `name` (`href`, `src`, …) a `javascript:` URL.
- `stripBindings(markup)` / `stripBindingsFrom(root)` — remove Nutin's binding attributes (`data-event`, `data-component`, `data-bind`, …) from a string, or in place from a DOM tree.
- `stripClobberingNamesFrom(root)` — removes, in place, the `id`/`name` values that would shadow a `document` or `<form>` property. `stripRawMarkup(markup)` does both steps on a string, like `raw()`.

## Trusted Types

A page whose CSP has `require-trusted-types-for 'script'` blocks every HTML string assigned to `innerHTML` (and the other HTML sinks), unless it comes from a Trusted Types policy. That stops DOM XSS from any code that writes HTML outside `html` templates.

Set `trustedTypes: true` in `nutin.config.js` to make Nutin work on such a page:

- Core parses HTML through one policy, named `nutin`. Each string goes into an inert `<template>` and is sanitized before anything is attached, so the policy lets it through as it is. It's created the first time core parses HTML.
- The page's CSP has to allow the name: `trusted-types nutin`. With the [Docker feature](../../OPTIONS_AND_FEATURES/HOWDOI_USE_DOCKER_FEATURE.md#trusted-types), nginx's CSP gets both directives.
- Without `trustedTypes`, none of the policy's code is in the bundle.

The page's other policies need their names in the CSP too: an embedded [widget](../../CLI/HOWDOI_CREATE_A_WIDGET.md)'s (its tag), a library's, your own. List them in an array instead of `true`. It turns Trusted Types on too, and the Docker feature's CSP lists them after `nutin`:

```js
trustedTypes: ['shop-widget'], // CSP: trusted-types nutin shop-widget;
```

Policy names use letters, digits and `- # = _ / @ . %`; `nutin` itself and duplicates are refused.

With the [a11y feature](../../OPTIONS_AND_FEATURES/HOWDOI_USE_A11Y_FEATURE.md), a11y-elements parses through the `nutin` policy: `a11y-elements` needs no entry.

What the CSP then blocks is your code's own HTML strings: `el.innerHTML = …`, libraries that do the same (Alpine's `x-html`, for example), and a `sanitizeTemplate()` string assigned to `innerHTML` (insert `sanitizeToFragment()`'s nodes instead). Browsers without Trusted Types don't enforce it.

## Token values are raw

[`data-event`](../EVENTS/HOWDOI_HANDLE_DOM_EVENTS.md) tokens (`@value`, `@textContent`, `@attr:name`, ...) and `getValues()` pass raw values to your handlers: typing `a & b` gives `a & b`. They're escaped when you render them through an `html` template.
