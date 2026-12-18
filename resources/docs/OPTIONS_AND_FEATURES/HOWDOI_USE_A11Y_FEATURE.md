# How do I use the a11y feature?

## What is the a11y feature?

[a11y-elements](https://nutin.dev/en/a11y-elements) brings its own HTML sanitizer and its own Trusted Types policy, `a11y-elements`. In a Nutin app that's a second copy of both, next to core's, and core's `html` templates aren't markup to it: given to `notify()`, they show as text.

The a11y feature makes a11y-elements use the app's own instead:

- One sanitizer and one Trusted Types policy (`nutin`): a11y-elements' own are left out of the bundle, and everything it inserts follows the app's sanitizing rules.
- Content you give a11y-elements (`h()`, a snackbar's `notify()`, `confirmDialog()`, ...) can be an `html` template or `raw()`, sanitized like a component's.
- a11y-elements' own `raw()` and `trustedRaw()` are core's.

It needs a11y-elements 1.5.0 or later, bundled from npm. It works in every project type.

## Add it to your app

```bash
nutin-add a11y
<pm> install
```

This adds:
- `a11y-elements` to `package.json`'s `dependencies` (`nutin-add` doesn't install it: run your package manager's install)
- `a11y: { trustLevel: 'normal' }` to `nutin.config.js`
- `src/core/a11y-host.ts`, the module a11y-elements runs on, and its tests (`a11y-host.test.js`)
- the build plugin that points a11y-elements at it (`tools/builder/core/prod-bundle/a11y-host-plugin.js`), and the same redirect for tests (`tools/testin-nutin/a11y-host-hook.js`)
- the lines that wire these into the build, the test runner and core's sanitizer, in files Nutin generated (your own edits to them are kept)

Then import elements as usual (see [How to use a11y-elements?](https://nutin.dev/guides/a11y-elements)): nothing in your code changes.

If `trustedTypes` lists `'a11y-elements'`, `nutin-add` removes it: that policy is no longer created. An array that only had that name becomes `true`. It keeps the name, and says why, when a file in `src/` or `public/` loads a11y-elements' `dist/browser/` bundle (from `node_modules` or a CDN): that copy still creates its own policy. Remove `a11y-elements` from your CSP's `trusted-types` too, if you wrote it by hand (the [Docker feature](HOWDOI_USE_DOCKER_FEATURE.md#trusted-types)'s CSP follows `trustedTypes`).

## Markup in a11y-elements

```ts
import { h } from 'a11y-elements/core';
import { notify } from 'a11y-elements/overlays/snackbar';
import { html, raw } from '../core/index.js';

notify(html`Saved <b>${name}</b>`);
const summary = h('p', {}, html`<b>${title}</b>`, raw(summaryHtml));
```

- An `html` template's values are escaped, as in a component's template.
- `raw()` is sanitized, and also loses Nutin's binding attributes (`data-event`, ...) and the `id`/`name` values that would shadow a `document` or `<form>` property.
- `trustedRaw()` keeps those, but is sanitized too: event handlers, `javascript:` URLs and `<script>` still go. Nothing given to a11y-elements is inserted as is, unless `trustLevel` is `'trusted'`.
- Markup is parsed in the context of where it goes: a `<tr>` under a `<tbody>`, SVG elements under an `<svg>`.
- a11y-elements' `raw()`/`trustedRaw()` from another copy of the library (a CDN bundle on the same page) are recognized too, and sanitized the same way.

Plain strings stay text, as before.

## Trust level

```js
// nutin.config.js
a11y: {
  trustLevel: 'normal',  // 'strict' | 'normal' | 'trusted'
},
```

The [trust level](../API/COMPONENTS/HOWDOI_CONTROL_HTML_SANITIZATION.md#trust-levels) a11y-elements' content is sanitized at, as a component's `trustLevel` (`'normal'` when it's left out). `'strict'` also strips `<iframe>`, `<object>`, `<embed>` and `data:` URLs; `'trusted'` doesn't sanitize. Another value stops the build.

It's sent to the browser as a build-time constant (`globalThis.__NUTIN_A11Y_TRUST_LEVEL__`), not as a config key. Outside a bundle (in tests), it's `'normal'`, whatever `nutin.config.js` says.

## Tests

testin-nutin imports a11y-elements from `node_modules`, not from a bundle: `a11y-host-hook.js` redirects it the same way, in the test runner and in each [`testinNutin.isolate`](../TESTING/HOWDOI_WRITE_A_TEST.md#custom-elements) worker. Your tests then see a11y-elements as your app does.

`src/core/a11y-host.test.js` runs a11y-elements' own host contract (`a11y-elements/core/host-contract`) on the adapter, with `includeFramework`. After upgrading a11y-elements, it says whether the adapter still does what the library relies on; so does the typecheck, since the adapter is typed against the library's host module.

## Limits

- **Only the bundled package is redirected.** Elements loaded from a CDN (`dist/browser/`) keep their own sanitizer and policy: list `'a11y-elements'` in `trustedTypes` for them.
- **Removing it** is by hand, like every feature: remove `a11y` from `nutin.config.js` and `.nutin-meta.json`'s features, the files above, and the lines `nutin-add a11y` added to the build, test runner and core files (the commit that added the feature shows them). a11y-elements then uses its own sanitizer and policy again.
