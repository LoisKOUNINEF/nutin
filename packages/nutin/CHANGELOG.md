# Changelog

## 3.4.0

### Changes

- **Widgets:** `package:widget` makes a production build, then the release archive `dist/<name>-<version>.zip` (name and version from `package.json`), with a `.sha256`. It runs `validate:widget`'s checks first.
    - Under one `<name>-<version>/` folder, the zip holds `dist/src` (no `.gz`/`.br` copies), a `manifest.json` (sizes, `integrity` hashes, the `<script>` snippets, the Trusted Types policies), and the project files listed in the new `widget.package.files`.
    - In a listed Markdown file, everything from a line `<!-- package:end -->` on stays out of the zip..
    - Reproducible: the same sources give the same bytes (`SOURCE_DATE_EPOCH` sets the entries' time).
- **Widgets:** the bundle says which version it is, from `package.json`. The first line of a production `widget.js` (and `widget.shadow.js`) is `/*! <name> <version> */`, and `customElements.get('<tag>').version` gives the version running on a page. `package:widget` fails when a bundle's first line doesn't match `package.json`. See [Which version is installed](https://nutin.dev/docs/cli/create-a-widget#which-version-is-installed).
- **Browser extensions:** `package:extension` writes the store ZIPs in plain Node, and `validate:extension` reads them the same way: the `zip` and `unzip` commands are no longer needed (Windows works without WSL).
- **New `a11y` feature (`nutin-add a11y`):** a11y-elements (1.5.0 or later) runs on the app's own sanitizer and Trusted Types policy. See [How do I use the a11y feature?](https://nutin.dev/docs/options-and-features/use-a11y-feature)
    - The bundle has one sanitizer and one policy (`nutin`): a11y-elements' own are left out, and `nutin-add` removes `'a11y-elements'` from `trustedTypes`, unless the project loads a11y-elements' `dist/browser/` bundle.
    - `a11y.trustLevel` in `nutin.config.js` (`'normal'` by default) sets the level its content is sanitized at.
    - testin-nutin redirects it the same way, in isolate workers too, and `src/core/a11y-host.test.js` runs a11y-elements' host contract.
    - `nutin-add` adds `a11y-elements` to `package.json`'s `dependencies`.
- **`nutin-add markdown`** adds `marked` and `gray-matter` to `devDependencies`. The first build still offers to install them when they're missing. `nutin-update` now compares `package.json`'s `dependencies` too, and finds a package in whichever section the project lists it.

### Fixes

- **Workspaces:** opt-in dependencies (Tailwind CSS, Markdown) that a workspace hoists to the root `node_modules` count as installed. They are looked up the way Node does, from the project's folder up. A dependency counts only if the project's own `package.json` lists it, so a copy in an unrelated parent folder doesn't. The package manager is read from the project's lock file, else from its workspace root's.
- **Docker:** `docker:build` (and `--dry-run`) stops with an explanation when the project is part of a workspace whose lock file is at its root.
- **`nutin-update`** no longer updates `README.md`: it's written when the project is created, and then it's yours.
- **`nutin-add`** stops before adding anything when the project is on another Nutin version than the CLI's and asks to run `nutin-update` first. Without a `.nutin-meta.json`, the one it rebuilds from your answers is written only after that check, so a refused add leaves nothing behind. It used to add features from the CLI's templates, and a project on an older version could take them and not build. It also used to record the CLI's version in `.nutin-meta.json`, so a later `nutin-update` skipped the project.
- **`nutin-add`** uses the package manager recorded in `.nutin-meta.json`, as `nutin-update` does. It used to detect it from the lock file every time, which picked npm for a project whose lock file is elsewhere.

## 3.3.0

### Changes

- **Browser extensions:** translated text through `public/_locales/` and `chrome.i18n`, when the manifest has a `default_locale`.
    - Core exports `translate(key, ...substitutions)`, `translateHtml()`, `plural(base, count, ...)`, `joinList()` and `applyDocumentLocale()`.
    - The build generates `src/app/messages.d.ts` from the default locale: keys are typed, and so is the number of substitutions each message takes. Types: `Nutin.MessageKey` / `Nutin.PluralBase`.
    - The build checks `public/_locales/` against the default locale: names, placeholders, `ui_locale` (a language tag, `pt-BR`), the plural forms each language uses. The new `check:locales` script and `validate:extension` fail on it.
    - New extensions start translated (`public/_locales/en/messages.json`, a `__MSG_` manifest). `nutin-update` doesn't add them to existing extensions. See [Removing translation](https://nutin.dev/docs/cli/create-a-browser-extension#removing-translation)
- **testin-nutin:** optional setup files for the app's own tests (`includeApp`). `testinNutin.setup: 'src/app/testing/setup.js'` (or an array) is imported before the test files. Its exported `beforeEach`/`afterEach` run around every `src/app` test, outside the suite's own `beforeEach`/`afterEach` (its `beforeAll`/`afterAll` run outside them).
- **HttpClient:** `addRequestInterceptor()` and `addResponseInterceptor()` return a closure function, like `EventBus` facades do. testin-nutin's `MockHttpClient` returns a no-op one.

### Fixes

- **`nutin-update`** merges `nutin.config.js` option by option. Line by line, a value you changed next to an option nutin added, or next to a comment it reworded, ended in conflict markers on almost every update. Now your values, the options you added and your own comments are kept, and nutin's new options and comments are added. Markers are left only where both changed the same option, or around lines that aren't single-line `key: value` options (such as a multi-line array).
- **Sanitizer:** `<noscript>` is stripped, and so is an attribute whose value closes a raw-text element, from the `'normal'` trust level up. Both could turn sanitized `raw()` content into running markup once serialized and parsed again in older browsers. SEO prerendering gets a similar fix.
- **`html`:** a `<` in a template's text that doesn't start a tag (`1 < 2`, `x <= y`) no longer turns the values after it into attributes.
- **Components:** `destroy()` releases the component (listeners, `listen()` subscriptions, children, element) even when `onBeforeDestroy()` throws, and a child whose hook throws no longer keeps its siblings alive. The error is still thrown.
- **Components:** a child component whose `render()` throws is destroyed with its parent (before, its `listen()` subscriptions outlived it).

## 3.2.1

### Changes

- **Widgets:** Both light and shadow DOM from one build.
    - `widget.encapsulation: ['light', 'shadow']` writes `dist/src/widget.js` (light DOM) and `dist/src/widget.shadow.js` (shadow roots); both share `assets/`. A host page picks one by the file it loads.
    - The styles go through the light-DOM checks first: a both-modes widget follows the light-DOM rules (no `:host`, `html` or `body` rules), for both files.
    - `dev`/`serve` build both files: the demo page loads `widget.js`, or `widget.shadow.js` with `?shadow` in its URL.
    - `validate:widget` checks both files, and prints a snippet for each: `--url` is `widget.js`'s, and `widget.shadow.js` is next to it, with its own `--sri` hash.
    - `'light'` and `'shadow'` work as before. See [Both modes](https://www.nutin.dev/docs/cli/create-a-widget#both-modes).
- **Markdown:** each `markdownSources.sourceFolders` entry takes `sidebars: { pages, toc }` to hide the pages navigation and/or the "On this page" table of contents (both shown by default).

### Fixes

- **Browser extensions:**
    - `_locales/` goes in `public/`. Browsers only read it at the extension's root, and `src/assets/` ships under `assets/`, where a `_locales/` is never read. The build now warns when it finds `src/assets/_locales/`.
    - `validate:extension` checks translated manifests. `default_locale` and `_locales/` must now go together, `_locales/<default_locale>/messages.json` must be in the package, every `__MSG_` name in the manifest must be one of its keys, and `name` must not resolve to an empty string.
- **`generate component` / `generate view`** no longer generate a `.scss` file when `tailwind` is on in `nutin.config.js`.
- **testin-nutin and builds take turns.** Running the tests while `dev` rebuilt after an edit, or while another build ran, failed some test files at random with missing `dist/` files. The test runner now holds the build lock while it reads `dist/`. It waits for a running build to finish first, and a build that starts during the tests waits for them, however long they take.
- **testin-nutin `MockRouter`** has `getQueryParams()` and `getQueryParam(key)`, like `Router`, seeded with `setQueryParams()`. `reset()` clears them.
- **testin-nutin coverage** is skipped, with a warning, when no test of `src/core` or `src/app` runs.
- **SEO prerender:** route guards now get the route's params. They used to get the page URL as their params, and the `config/seo.json` route's `mockParams` as their query, so a guard that checks a param (`({ page }) => page === 'a' || '/'`) refused every prerender.

## 3.2.0

### Features

- **Widget projects: `nutin-new --type widget`:** custom elements that other sites embed with one script: `<script src=".../widget.js" defer>`, then `<my-widget name="Ada">`. See [How do I create a widget?](https://www.nutin.dev/docs/cli/create-a-widget).
    - `src/app/widgets.ts` maps each tag to its root component and the attributes it reads (`defineWidgets()`, typed: `'string'`, `'number'`, `'boolean'`, `'json'`). It starts with one element, named after the project, with `GreetComponent` (`src/app/components/greet/`) as its root component. That tag is recorded in `.nutin-meta.json` (`widgetTag`): the Trusted Types policy, the theme variables and the generator's class prefix keep its name when the package is renamed.
        - A tag has no `.` (HTML allows one): it's also the styles' selector, where `shop.cart-x` would mean `<shop class="cart-x">` on the host page. The build refuses one, and the starter tag never has one (`shop.js` → `shop-js`).
        - A `widgetTag` in `.nutin-meta.json` that isn't a valid tag fails `nutin-add`/`nutin-update` with a hint, rather than being written into the generated code. A tag read from `src/app/widgets` is used only when valid; otherwise the tag comes from the package's name.
    - One IIFE `widget.js`, its CSS inside (a constructed stylesheet, or a `<style>` with the script's nonce), that keeps its name. Its assets and relative `url()`s resolve against the script that loaded it, never another `widget.js` on the page. Loading it twice defines the elements once.
    - It creates no scripts and loads no chunks: a host page's CSP allows it by its origin in `script-src`, or by a nonce on its script tag (with `'strict-dynamic'`).
    - Trusted Types are on, with a policy named after the widget's tag. No router, views, i18n or SEO. `src/index.html` is a demo host page for `dev`/`serve`, no `public/favicon.ico`.
    - Styles stay inside the elements: each stylesheet (a component's too) is compiled under the widget's tags, after a reset that stops the host page's inherited styles and bare-element rules. Host pages theme the reset's font and color through custom properties: `--my-widget-font`/`--my-widget-color` (named after the starter tag) for every element, `--<tag>-font`/`--<tag>-color` for one. The build fails on CSS that would leak or never apply (sibling selectors like `my-widget + p`, `html`/`body`/`:root` rules, unprefixed `@keyframes`/`@font-face`/`@property` names, `@import`, root-relative `url()`), and on invalid or duplicate tags. With `tailwind: true`, `src/styles/tailwind.css` is set up for it (prefixed `tw:` utilities, theme values inlined, no preflight).
    - `nutin.config.js` gets a `widget` block. `globalName` (`false` by default) defines a global for pages that mount from script: `MyWidget.mount('my-widget', parent, { count: 3 })` appends the element with that config object, and returns `{ element, update(config), unmount() }`. `update()` merges into the config and goes through `onConfigChanged()`. When the page already has another copy of the script that defined the elements first, this copy leaves the global out (its `mount()` couldn't configure the other copy's elements). `mount()` refuses any name that isn't one of the widget's tags, `'toString'` included. `reset: false` drops the style reset, so the host page's fonts and styles apply (islands on your own site).
    - `widget.encapsulation: 'shadow'` renders each element in an open shadow root: styles compiled as written, one stylesheet adopted by every root (a `<style>` with the nonce as the fallback), and the page gets the elements' reset plus the `@font-face`/`@property` rules a shadow root ignores. Focus and text selection are kept across re-renders inside a root. The starter's `greet` event is `composed`, so it crosses the root.
    - `generate component` writes a root class under the starter tag (`<div class="my-widget__cart">`, with an empty `.my-widget__cart` rule), so the host page's classes never match it. `--class-prefix <name>` picks another prefix.
    - `validate:widget` checks the production build (no source maps or sources) and prints widget.js's size (failing above `widget.budget`, any of `{ min, gzip, brotli }` in bytes, when set: the JS only by default, plus the bundled CSS and the files in `assets/` with `include: ['css', 'assets']`) and the `<script>` snippet for a host page (`-- --url https://cdn.example.com/my-widget/v1.2.0/widget.js`). `--sri` adds an integrity hash, for a URL whose file never changes once published: it's never guessed from the URL.
    - With `nutin-add docker`, the image serves `widget.js` and its assets only, with CORS (`Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`), a plain-text 404 for anything else, and a 5-minute cache on `widget.js`. See [Widget servers](https://www.nutin.dev/docs/options-and-features/use-docker-feature#widget-servers).
    - `dev` and `serve` send the same two CORS headers (`Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`), so a host page on another origin can also `fetch()` the widget's files during development, not only run `widget.js`.
    - The starter widget is 24.5 KB *(minified)* / 9 KB *(gzip)* / 8.1 KB *(brotli)*.

- **`nutinIf(condition, branch)` and `.nutinElse(branch)`:** If/else in templates, exported from core.
    - `${nutinIf(user.isAdmin, () => html`<div data-component="admin"></div>`).nutinElse(html`<p>Read-only</p>`)}`. Without `.nutinElse()`, a false condition renders nothing.
    - `data-optional` stays, for emptiness after hydration.
    - See [How do I use conditional and iterative rendering?](https://www.nutin.dev/docs/api/use-conditional-and-iterative-rendering).

- **`nutinFor(items, render)` and `.nutinElse(branch)`:** Lists of markup in templates, exported from core.
    - `${nutinFor(task.tags, (tag) => html`<li>${tag}</li>`).nutinElse(html`<li>No tags</li>`)}`. `items` is any iterable; `null`/`undefined` are empty. See [How do I use conditional and iterative rendering?](https://www.nutin.dev/docs/api/use-conditional-and-iterative-rendering#nutinfor).
    - Catalogs stay for items with their own behaviour or state, or kept across renders. See [Catalog or nutinFor?](https://www.nutin.dev/docs/api/register-child-components#catalog-or-nutinfor).

- **`getCatalogComponents(parent, selector)`:** The instances of a catalog's items, exported from core.
    - `getCatalogComponents<TaskCardComponent>(this, 'tasks')[i].paint(row)` patches one item without re-rendering the parent.
    - Read from the DOM on each call: call it again after each render instead of keeping the result.
    - With one `[data-catalog]` container, `result[i]` is `items[i]`; several containers come one after the other.
    - To find one item by id: `getCatalogComponents(this, 'tasks')[this.tasks.findIndex(task => task.id === id)]`.

- **`getChildComponents(parent, ComponentClass)`:** The parent's children that are instances of a class, exported from core, typed from the class.
    - `getChildComponents(this, PanelComponent).forEach(panel => panel.paint(state))`. In DOM order: several for a placeholder repeated in `nutinFor` items. Children of nested components are skipped.
    - To tell apart two placeholders of the same class, match the attributes copied from them: `.find(panel => panel.getElement().matches('.sidebar'))`.
    - Use `getCatalogComponents()` for catalogs.

- **`trustedTypes` in `nutin.config.js`:** parses HTML through a Trusted Types policy named `nutin`, so the app runs on a page whose CSP has `require-trusted-types-for 'script'`. Off by default, and then none of its code is bundled. With the `docker` feature, nginx's CSP gets `require-trusted-types-for 'script'; trusted-types nutin;`. See [Trusted Types](https://www.nutin.dev/docs/api/control-html-sanitization#trusted-types).
    - An array instead of `true` turns it on too, and names the page's other policies, such as an embedded widget's tag: `trustedTypes: ['shop-widget']` gives `trusted-types nutin shop-widget;` in the Docker CSP. The build refuses names CSP doesn't accept, duplicates, and the app's own policy name.

### Changes

- **Smaller default bundle:**
    - A new app's `bundle.js` is now 28 KB *(minified)* / 10.2 KB *(gzip)* / 9.2 KB *(brotli)*, down from 34 KB / 11.5 KB / 10.5 KB.
    - The `es2020` target no longer turns each class field into a helper call. Browsers: Safari 15, Chrome 84, Firefox 90 or later. **To support older browsers**, list the features to lower for your target in the new, optional `builder.esbuild.lowerClassFeatures` of `nutin.config.js` (e.g. `['class-field', 'class-private-field', 'class-private-method']`). See the [Builder](https://www.nutin.dev/docs/tools/builder) docs.
    - core's private members are now `#private`. TypeScript `private` names were bundled in full; `#private` ones are minified. `#private` members drop the `_` prefix. Tests or JS code that still read one now read `undefined`, so test through the public API instead. See [How do I spy on methods?](https://www.nutin.dev/docs/testing/spy-on-methods).
    - `Lifecycle` is now a set of module functions. It is exported with the same `Lifecycle` namespace, so APIs are unchanged. A test can no longer `spyOn(Lifecycle, '…')` (it throws). Spy on `AppEventBus.emit` or subscribe instead. See [How do I spy on methods?](https://www.nutin.dev/docs/testing/spy-on-methods).
    - The DOM-clobbering-safe reads (`safe-dom.helper.ts`) no longer cache prototype lookups. `templateContentOf()` now returns early for any element other than forms, documents and `<template>`s.
    - `date` pipe: its options are built in one place instead of four objects. The output is unchanged.
    - Dev-only diagnostics: the new `globalThis.__NUTIN_PROD__` is `true` in prod client bundles. A check wrapped in `if (!globalThis.__NUTIN_PROD__)` is left out of them, along with the work that builds its message, which `drop: ['console']` alone keeps.
    - Prod error messages: in prod bundles, `Service`, `View` and the DOM-clobbering-safe reads throw short messages, or the missing property's name. Dev builds and tests keep the full messages.
    - html`` keeps its scan state in local variables (`base-component/helpers/html.helper.ts`). The tokenizer that tracks where each `${}` lands used a state object whose property names are now local variables of `html()`.
    - `EventBus` keeps its subscriptions in one place. A single map of `{ callback, once }` entries per event replaces the callback lists and the separate subscription list kept beside them. The `Nutin.Subscription` type is kept.
    - No seo.json title lookup without `generateSEOFiles`. The new `globalThis.__NUTIN_SEO__` lets esbuild drop it, like `__NUTIN_I18N__` for i18n.
    - Web apps with i18n off: The router no longer subscribes to `language-changed`, and `CONFIG`, `LANGUAGES` and `DEFAULT_LANGUAGE` are dropped when nothing reads them.
    - All the builder's defines are now documented: what each one is, which bundles get it, and how to guard code with one. See [Builder](https://www.nutin.dev/docs/tools/builder).
    - `mountElement()` appends or replaces directly, instead of passing an options object.
    - Component roots are now kept in a `WeakMap` from root element to instance (`dom.helper.ts`), instead of a `WeakSet`.
    - `Navigation` calls `AppEventBus` directly, instead of through a bus it kept in a private field. It's still an object, so tests can `spyOn(Navigation, 'navigateTo')`, and `useEventBus()` still redirects it.
    - In prod bundles, a template that throws is no longer wrapped for its report. `render()` reports the component whose `generateTemplate()` threw with a `console.error`.
    - Built-in pipes are opt-in. A new app's `main.ts` no longer calls `registerPipes()`: the call is there, commented out, with a link to the docs. Each pipe is now its own export (`datePipe`, `currencyPipe`, `uppercasePipe`…); register only the ones you use. `registerPipes()` still registers them all. See [What pipes are available?](https://www.nutin.dev/docs/api/what-pipes-are-available).
    - The `data-pipe` pass is opt-in too. A bundle that never uses `AppPipeRegistry` (nor `registerPipes()`) leaves the pass and the registry out. Without the registry, `data-pipe` is ignored (dev builds warn), including `data-pipe-source`, which no longer replaces the element's text.

- **Browser extensions: no unused background script or permission.**
    - A popup project no longer gets `src/extension/background.ts`, nor the manifest's `background` entry: Chrome registered an empty service worker, and Firefox loaded an empty background script. To run code with the popup closed, add the file and the entry: the build bundles `background.ts` only when the manifest declares it. `nutin-update` never changes `src/extension/`, like `src/app/`: an existing popup keeps its `background.ts` and the manifest's `background` entry. To drop them, remove the manifest's `background` entry, then delete `background.ts`.
    - The starter's manifest no longer asks for the `storage` permission, which it didn't use. The `chromeApiService` storage methods need it: add `"storage"` to `permissions` with their first use. A side panel keeps `sidePanel`; Firefox's manifest, which drops it, then has no `permissions` key instead of an empty list.

- **Browser extensions: no `favicon.ico`.** New extension projects no longer get `public/favicon.ico` or its `<link rel="icon">`, and the build no longer warns when it's missing.

- **`markdown` feature: the nav, content and landing components use `nutinIf()` and `nutinFor()`** instead of `cond ? html`…` : ''` and `.map()`, and show how to use them. Same markup.

- **No more `GETTING_STARTED.md`:** new projects no longer get it.

- **Generated docs per project type:** `AGENTS.md` and `README.md` share one text, and each type adds its own parts (`templates/types/<type>/partials/`, Handlebars partials).

- **`docker` feature:**
    - Docker scripts: `docker:build` and `docker:run` now take flags. `--help` lists them. With npm, pass them after `--`: `npm run docker:run -- -d`. Ports stay in `nutin.config.js`: `dockerPorts`. `-p`/`--publish` are refused.
    - New `--dry-run` flag for `docker:build` and `docker:run`.
    - New defaults for `docker:run`: the container is named after the project, and a foreground run is removed when it stops. If the name is already taken, `docker:run` says how to free it.
    - Scoped package names now work.
    - nginx caching: changed translations and Markdown pages now show right after a deploy. Production builds now write a content-hashed copy of `/locales/*.json` and `/generated/*.json` (new `tools/builder/core/prod-bundle/hash-data-files.js`).
    - `nginx.conf.template`:
        - Every file nginx doesn't cache as hashed is now revalidated on each use.
        - HTML is `no-cache` instead of `no-store`, so unchanged pages are a `304` and back/forward navigation is instant.
        - Each location sends a single `Cache-Control` header (`expires` is gone).
        - Only the files the build hashes are `immutable`.
        - The i18n redirects are cached for an hour instead of indefinitely.
        - `nutin-update` never changes `src/app/`, so an updated project's `MarkdownManifest` keeps fetching the plain `/generated/*.json`. The file is kept next to its hashed copy, and is now revalidated. To use the cached copy, wrap the URL in `MarkdownManifest.urlFor()` with `dataFileUrl()`.

- **`nutin-update --dry-run`:** shows what the update would do, without writing anything.

- **`nutin-add` can be undone with git, like `nutin-update`:**
    - Before writing anything, it checks that the repo is clean: no changes and no untracked files. When feature(s) have been added, it prints the undo command `git checkout -- . && git clean -fd`.
    - Without git, or outside a git repository, it warns and asks to confirm. `-y`/`--yes` adds without asking; without it, a non-interactive shell changes nothing.
    - New `--allow-dirty` flag to add with uncommitted changes.
    - `nutin-add all` checks once, and prints the undo command once.
    - New `--dry-run` flag: lists every file adding the feature would create or modify, without writing anything. Files that can't be patched automatically are reported with the change to apply by hand, as in a real run. `nutin-add all --dry-run` shows each feature on top of the ones before it. It never stops on uncommitted changes or asks for confirmation: it says when a real run would stop.

- **Tailwind CSS:**
    - Now only scans your app. `src/styles/tailwind.css` turns off Tailwind's automatic source detection and lists `src/app` and `src/index.html`. `src/core` and `tools/` no longer add unused utilities.
    - With the `markdown` feature, the build also scans each `markdownSources` folder, so HTML blocks in Markdown pages can use Tailwind classes.
    - To use Tailwind classes elsewhere, add an `@source "rel/to/path";` line to `src/styles/tailwind.css`.

- **`generate --dry-run`:** lists the files `generate` would create, without writing anything.

- **testin-nutin:**
    - `test()` is now an alias of `it()`.
    - Skip tests with `it.skip` / `test.skip`, or a whole suite with `describe.skip`. The report lists each skipped test (`SKIPPED: …`), and the summary and `coverage/summary.md` show `⏭ Skipped: N` when there are any.
    - Run only some tests with `it.only` / `test.only`, or a whole suite with `describe.only`. A `.only` anywhere in the run skips every other test: those are counted as skipped but not listed. The summary then warns `⚠️ .only is active`, so a `.only` left in a file is noticed.
    - Skip beats only: an `it.only` in a `describe.skip` is skipped. A `describe()` nested in a `describe.skip` / `describe.only` takes its parent's mode.
    - New `testinNutin.isolate` in `nutin.config.js` (default `{ loadTimeout: 30, files: [] }`, or the files alone as an array): `files` lists test files (path substrings) that each run in their own worker thread, with their own modules and one jsdom window for their import and all their suites. Use it for custom elements. Each isolated file loads jsdom again (a few hundred milliseconds; the workers run in parallel). See [How do I write a test?](https://www.nutin.dev/docs/testing/write-a-test). New `tools/testin-nutin/core/queue/run-isolated.js` and `isolated-file.js`.
    - `loadTimeout`: seconds each isolated file may take to load (30 by default). One still loading after that (a top-level `await` still pending, on a request or a timer that keeps its worker alive) is stopped and reported as a file that failed to load, instead of holding the whole run forever. See [How do I configure testin-nutin?](https://www.nutin.dev/docs/testing/configure-testin-nutin).

- **Dev Dependencies:** new apps get `jsdom` 31, `sass` 1.108, `linkedom` 0.18.15. Extensions get `@types/chrome` 0.3.8. The markdown feature installs `marked` 18.3, and Tailwind CSS installs `tailwindcss` and `@tailwindcss/cli` 4.3.5. *Note: Since sass 1.92, declarations written after a nested rule are emitted after it, in source order, like native CSS nesting.*

- **CLI tests:** the `@nutin/cli` package now has its own tests (`npm test` in `packages/nutin`, Node's built-in test runner). They aren't published.

- **`nutin-new --type <type>`:** `webapp` (default) or `extension`. `--extension [surface]` still works, with a deprecation warning: it's an alias of `--type extension [--surface <surface>]`. `.nutin-meta.json` now records `"type"` (next to `"extension"`, which older versions read). An unknown `"type"` there stops `nutin-add`/`nutin-update` with the valid ones, not a stack trace.

- **Browser extensions no longer get router, view, i18n or SEO code.** `generate` makes no views, and `src/core/config.ts` isn't generated. The extension bundle is 142 B smaller (gzip). Web apps are unchanged. **Existing extension projects**, after `nutin-update`: delete the files it lists as no longer generated, and remove `initI18n` from `src/app/main.ts`. `nutin-update` lists both steps in its output and in `NUTIN-UPDATE-REPORT.md`, only when updating from a version before 3.2.0.

- **Docker: the CSP blocks `<style>` elements.** `style-src-elem 'self'` joins `style-src 'self' 'unsafe-inline'`. An injected `<style>` can no longer read the page out through attribute selectors or `@import`. `style="…"` attributes and `element.style` still work. Browsers without `style-src-elem` (before Chrome 75, Firefox 108, Safari 15.4) keep the previous policy. A `<style>` the app inserts itself (at `trustLevel: 'trusted'`, or from a library) now has to be a stylesheet file. An external stylesheet (a CDN) needs its origin in `style-src-elem`: in `style-src` alone, it's now blocked.

- **Docker: the security headers are in one file.** `tools/docker/security.conf` holds them, and each location of `nginx.conf.template` that sets a header includes it, instead of repeating six lines (a location's own `add_header` still drops its parent's). `/health` now sends them too (with CORS on a widget's server), so every response carries them. The image copies it to `/etc/nginx/nutin/`. `nutin-update` adds the file, and merges the change into your `nginx.conf.template` and `Dockerfile.template`. See [Headers](https://www.nutin.dev/docs/options-and-features/use-docker-feature#headers).

- **CLI templates are organized by project type:** a shared `base/`, `types/<type>/`, and `branches/` folders for the files that vary by type or feature. Generated projects are unchanged.

- **`validateProjectName()` is exported** from `lib/src/create-app/new-app-prompt.mjs`, so the website's project configurator can test its name rule against the CLI's. Nothing else changes.

### Fixes

- **Browser extensions: Firefox for Android's minimum version.** Firefox's manifest now sets `browser_specific_settings.gecko_android.strict_min_version` to `142.0`, the first Firefox for Android that reads `data_collection_permissions`. `web-ext lint` warned that the `140.0` minimum, which Android also used, predates it. Desktop Firefox stays at `140.0`, the ESR.

- **Docker with i18n: the locale redirects send the security headers.** The 301s from `/` and from unprefixed paths (`/docs` → `/en/docs`) set their own `Cache-Control`, which dropped the security headers. Both locations now include `security.conf`, like every other location.

- **testin-nutin without `#app`:** an `index.html` with no `id="app"` element (a router-less app, a widget) made core's own tests fail. The test DOM now adds one.
- **Core tests no longer print `Nothing to mount <div> into: its mount target is null.`** (15 times). The `getCatalogComponents` and `getChildComponents` tests sat in a nested `describe()`, which doesn't get its parent's `beforeEach`. So they mounted into `null` instead of a test element. They're now top-level `describe()`s with their own hooks.
- **testin-nutin and DOM events:** `element.dispatchEvent(new CustomEvent(...))` (or `new Event(...)`) in app code threw in tests: they were Node's classes, not the test DOM's. They're now the test DOM's.

- **`nutin-add` on a browser extension without `.nutin-meta.json`:** `nutin-add docker`, `markdown` or `all` added the feature anyway. It now detects the extension first and refuses, as with a meta.

- **Catalogs warn instead of rendering nothing silently:** `createCatalogComponents()` given a `Set`, a `Map`, a generator or another value without a numeric `length` rendered an empty catalog with no warning. Dev builds now warn and point to `Array.from(set)` / `[...map.values()]`, and do the same for a string.

- **Tabs left open across a deploy no longer hit 404s on the previous build's files:**
    - Translations and Markdown manifests fall back to their plain URL when their content-hashed copy is gone.
    - An uncaught `import()` that can't fetch one of the app's own chunks now gets the same recovery as a lazy route: one full page load of the current URL. A failure at the same URL afterwards only logs, however late: Safari's error doesn't name the module, so a third-party one can't be told apart.
    - Neither page load happens while the browser is offline, which also applies to lazy routes. Before, a lazy route could reload into the browser's offline page.
    - Neither happens either when `sessionStorage` doesn't keep the record of the last reload (blocked, or accepting writes without keeping them), lazy routes included.

- **Router:**
    - Routes: the build now warns when `src/app/routes.ts` has no `'/404'` route. Without one, an unknown URL renders a blank page, and an in-app link to one does nothing. It's a warning, not an error: if a `/404` is spread in from another file, the build doesn't see it.
    - The 404 page keeps the whole URL that was asked for. The query string and hash used to be dropped from the address bar.
    - The first 404 load no longer adds a history entry.
    - A guard that returns `'/404'` now renders the `/404` view at the guarded URL, instead of redirecting to `/404`. A direct visit to `/404` still renders it.
    - While the `/404` view is shown, the router adds `<meta name="robots" content="noindex">` to `<head>` and removes it on the next matched route. The server answers unknown URLs with the app (HTTP 200), so without it crawlers could index 404 pages. A robots tag of your own in `index.html` is left alone. *Note: adding known routes in `nginx.config.template` has been evaluated and dropped: costs/benefits ratio was too low.*

- **testin-nutin:**
    - A test that leaves a `console` method stubbed can no longer hide the report. The runner now captures the console methods when it starts, and puts them back before printing the report (new `tools/testin-nutin/core/real-console.js`). [How do I spy on methods?](https://www.nutin.dev/docs/testing/spy-on-methods) shows the pattern.
    -  A test filter that matches no file fails instead of passing with 0 tests. Coverage with nothing measured no longer also reports "No uncovered code found".
    - Failure traces: a failing test, hook or test file that fails to load now prints the error's message and the trace through the test and the code it called. A thrown non-`Error` prints as a string. New `tools/testin-nutin/core/clean-stack.js` does the trimming.

- **Kept children keep more state in browsers without `Element.moveBefore()` (Safari):** a kept child is still detached and re-inserted there. Besides focus, caret and scroll, `base-component/helpers/preservation.helper.ts` now also restores:
    - Running and paused CSS animations, which continue from where they were instead of restarting.
    - A text selection inside the child (plain text or `contenteditable`).
    - Open popovers, which closed when the child left the document. Reopening them fires their `beforetoggle` / `toggle` events.

    Iframes still reload, custom elements are still disconnected and reconnected, and CSS transitions and modal dialogs still don't survive. Only `moveBefore()` keeps those, so browsers that support it are unchanged.

    A render that keeps no child (every first render, and SSR's) captures nothing. For the renders that do, SSR gives linkedom's document a `getSelection()` that returns `null` (new `installDocumentStubs()` in `tools/builder/core/seo/ssr/ssr-polyfills.js`).

- **Clearer messages from the build, dev, generator, docker and test tools:**
    - Stack traces: an expected error prints its message only. A real bug keeps its stack.
    - `--debug`: `npm run build -- --debug` (or `NUTIN_DEBUG=1`) shows every stack.
    - A failed step ends with one line naming its script, relative to the project.
    - `FORCE_COLOR=0` now turns colours off even on a terminal. Any other value turns them on.
    - Fixed or gated messages.
    - Less noise: the dev loop no longer repeats "For production, use …" on every rebuild.
    - Runtime errors (dev builds) are prefixed and name what failed.

- **`nutin-update` trusts `.nutin-meta.json` and the project's npm config less:**
    - The version check runs again right before `npm pack`, so no caller can reach the shell command with an unchecked version.
    - An invalid version is quoted in the error message: control characters and terminal escape codes show as text instead of reaching the terminal, and a non-string value no longer reads like a valid one.
    - The previous version's templates are fetched from a temporary folder, so a project's own `.npmrc` can no longer point `npm pack` at another registry. `~/.npmrc`, the global npmrc and `npm_config_*` environment variables still apply.
    - A `packageManager` other than `npm`, `yarn`, `pnpm` or `bun` is ignored.
    - A `"type"` that doesn't match the project's files stops `nutin-update` and `nutin-add` with the type to set. A `"type"` that isn't `webapp`, `extension` or `widget` now stops them too. So does an `extension` that isn't `side-panel` or `popup`, or that `src/extension/manifest.json` contradicts.

- **`AppEventBus.once()` handlers run once:**
    - A `once()` handler that emits its own event, or one emitted by a handler before it, is no longer called again. Emitting its own event from inside it used to recurse until the call stack overflowed, each overflow caught and logged as a failing listener.
    - A `subscribe()` of the same callback to the same event now stays. It was removed with it.

- **A `raw()` returned directly from `generateTemplate()` now renders.** It rendered nothing. It is now parsed in place, stripped of binding attributes and sanitized at `trustLevel`, like a `raw()` between elements. `raw()` now returns a plain `SafeHtml` (the internal `RawHtml` class is gone).

## 3.1.3

### Changes

- **SEO prerendering**:
    - The sanitizer, `stripBindingsFrom()` and `stripClobberingNamesFrom()` now also clean a template's own children. In browsers and jsdom, a parsed template has none, so their output is unchanged.
    - The string forms had the same problem during prerendering, and are fixed.
    - No longer crashes on libraries that read DOM getters off their prototypes.
    - The SSR polyfills (`tools/builder/core/seo/ssr/ssr-polyfills.js`, new `installSpecAccessors(window)`) now give each of these prototypes an accessor that resolves as `node[name]` would:
        - `Node`: `nodeType`, `nodeName`, `ownerDocument`, `parentNode`, `parentElement`, `childNodes`, `firstChild`, `lastChild`, `previousSibling`, `nextSibling`, `textContent`
        - `Element`: `children`, `attributes`, `localName`, `namespaceURI`, `tagName`, `firstElementChild`, `nextElementSibling`
        - `DocumentFragment`: `children`
        - `HTMLTemplateElement`: `content`
    - It also covers the case that failed silently: linkedom's `Node.prototype` getters for `childNodes`, `firstChild`, `nextSibling` and `textContent`.

- **i18n**: `i18n` in `nutin.config.js` now lists the languages.
    - `i18n: ['en', 'fr']` turns i18n on, the first language being the default. `i18n: []` turns it off, and is the default for new projects.
    - `i18n: true` and `i18n: false` still work. `true` lists no language, so it means English only, and the build warns about it.
    - **`nutin-update` migrates existing projects.** The update summary says what it will do, and the confirmation asks for it. `i18n: true` becomes the `config/languages.json` list, the default language first. `i18n: false` becomes `[]`, and the update prints the dropped list. A list you already wrote is kept. With no `i18n` option at all (an extension), then `config/languages.json` is deleted.

- **`nutin-update`**: **An `AGENTS.md` that only differs by its "generated with Nutin X" line no longer counts as edited by you.** It's updated in place. When you did edit it, the new version line merges without a conflict, even with your edits right next to it.

- **Browser extension projects**:
    - New extension projects no longer get the tools their build never runs:
        - `tools/builder/core/seo/`, with the `linkedom` devDependency;
        - `tools/builder/core/i18n/`;
        - `tools/builder/core/prod-bundle/compress-files.js`;
        - `config/seo.json`.
    - The builder now runs without a `config/` folder.
    - **Existing extension projects:** `nutin-update` lists those files as no longer generated and leaves them in place, along with `config/seo.json`: you can delete them. It also reports `linkedom` as no longer needed, without removing it.

## 3.1.2

### Security

- **`raw()` sanitizer bypass through DOM clobbering, fixed.**
In `<form onclick="…" action="javascript:…"><input name="attributes"></form>`, `form.attributes` is the `<input>`. The sanitizer read `attributes` straight off each element, so it saw no attributes on such a form, and its event handlers and `javascript:` action were kept at `normal` and `strict`.
    - The sanitizer and every helper that reads rendered elements now read a form's or the document's properties from their prototypes (new `safe-dom.helper.ts`). This fixes:
        - a control named `localName`, `removeAttribute`, `querySelectorAll` or `childNodes` used to make rendering throw or drop `raw()` content.
        - a control named `parentElement` sent the nested-component check into an endless loop, which froze the tab.
        - tokens such as `@name`, `@id` and `@attr:` returned the `<input>` instead of a string.
    - `raw()` content now loses any `id`/`name` that names a `document` or `<form>` property, or starts with `__NUTIN` (new `SecurityHelper.stripClobberingNamesFrom(root)` and `stripRawMarkup(markup)`).

## 3.1.1

### Changes

- **Back/forward across a same-page link no longer re-renders the view.** When a popstate only changes the URL's `#hash` (path and query string unchanged), the router leaves it to the browser, as without a router: the scroll position is restored and focus stays where it was. Before, the view was torn down and rebuilt, the page scrolled to the top and focus moved to the `<h1>`. On a ~1,700-node Markdown page that rebuild took 30–125 ms, with 50–70 ms long tasks, on a fast desktop. A change of locale prefix or query string still re-renders. Default app bundle: +43 B gzip.
- New apps get `chokidar` 6 (was 5). On macOS and Windows it watches with one native recursive watcher instead of one per watched file and directory: the dev watcher is ready in about half the time. Existing apps keep their version, and the tools work with both.

## 3.1.0

### Features

- **Browser extension projects: `create-nutin-app --extension [side-panel|popup]`.** Generates the app as a Chrome and Firefox extension: its UI is the side panel or the popup.
    - Generated files: `src/extension/manifest.json` (Manifest V3: name from the project, the side panel or popup, `storage` permission, placeholder icons in `src/assets/icons/`) and `src/extension/background.ts` (side panel: the toolbar button toggles it, with `setPanelBehavior` in Chrome and `sidebarAction.toggle()` in Firefox). `main.ts` mounts a root `AppComponent` into `#app` instead of starting the router, and `index.html` gets a `<title>`.
    - `nutin.config.js` gets an `extension` block (`browsers`, Firefox's `geckoId`).
    - There are no `serve`/`dev` scripts. 
    - `nutin-update` never updates `src/extension/`, like `src/app/`.
    - The build writes one unpacked extension per browser listed in `extension.browsers`, in `dist/chrome` and `dist/firefox`, next to `dist/src`.
    - Store packages: 
        - `package:extension` (or `package:extension:chrome`/`:firefox`) runs a prod build and writes `dist/<name>-<browser>-<version>.zip` with its `.sha256`. The ZIPs are reproducible: sorted entries, timestamps from `SOURCE_DATE_EPOCH` or a fixed date. It needs the `zip` command, and refuses a dev build. 
        - `validate:extension` checks each package before a release: the manifest's shape for its browser, every file it references, no source maps, compressed copies or sources, and the version against `package.json` (and `--tag vX.Y.Z`).
        - `lint:extension` runs Mozilla's `web-ext lint` on `dist/firefox` (`web-ext` is a devDependency). The scripts are made for CI: one `package:extension:<browser>` per job.
    - `src/app/services/chrome-api/chrome-api.service.ts`: storage (`local`/`sync`/`session`: get, set, remove, change events), the active tab's URL and tab changes, `openTab()` for http(s) pages only, and `browser()` (Chrome or Firefox). It reads `chrome` on every call.
    - Docs: [How do I create a browser extension?](https://www.nutin.dev/docs/cli/create-a-browser-extension) (loading and reloading, configuration, what ships, packaging, store submissions, `web-ext lint` warnings and a note for AMO reviewers).
- **Query parameters, on every route, the default route (`/`) included.** The router parses the URL's query string (`/?tab=settings`) and hands it to the view before `render()`, alongside the route params, which stay separate. Views get `getQueryParams()`, `getQueryParam(key)` and `hasQueryParam(key)`, and the router gets `getQueryParams()` and `getQueryParam(key)`. Values are decoded, and a repeated key keeps its last value. Route guards receive them as a second argument: `(params, query)`. Default app bundle: +117 B gzip.
    - `NavigationManager.replaceState(path)` now keeps the current query string, as it already kept the hash. A view's `onEnter()` that rewrites the URL (such as the `markdown` feature's redirect from `/<id>` to its first page) used to drop it.

### Changes

- **Faster rendering.** The render sanitizer (`normal`/`strict`) checks the template's elements in a single flat pass instead of a recursive walk, with the same output. Render is ~30% faster on a 500-row list, and ~45% faster on a 3-element component. Default app bundle: +12 B gzip.
- **`render()` after `destroy()` is ignored.** A late render (after an `await`, a timer, a pending `window` listener) used to rebuild the destroyed component's template and compose new children that nothing ever destroyed, so their event bus subscriptions leaked for the page's lifetime. Now `render()` and `listen()` on a destroyed component do nothing and warn in development, `destroy()` is idempotent, and the new read-only `isDestroyed` lets app code skip async work early.
- `destroy()` now empties the component's `eventListeners` list along with removing the listeners, so a destroyed component no longer holds references to its DOM nodes and handlers.
- **`useEventBus()`: `MockEventBus` now reaches components and services.** `useEventBus(bus)`: before, a mock created in a test saw none of them, since they all use the `AppEventBus` singleton. `AppEventBus` keeps its identity and type. New `EventBusApi` type. Default app bundle: +37 B gzip.
- `@value` now reads `<select>` elements (it gave `''`, so a `change:_onPick:@value` handler got nothing and had to take `@target`).
- **A template that throws now names its component.** When `generateTemplate()` throws during `render()`, a `console.error` gives the component's class name before the error is rethrown. Only the innermost failing component reports it. Default app bundle: +26 B gzip.
- **`date` and `currency` pipes default to the page's language.** Without a locale argument (or with an empty one), they now use `<html lang>`, or `en` when it's empty. Pass a locale to keep the old output.
- **New `numeric` date format, with an optional pattern.** `date:,numeric` gives the locale's numeric date (`10/28/2026` in `en-US`, `28/10/2026` in `fr-FR`). A 4th argument sets the order instead: `YYYY`, `YY`, `MM` and `DD`, zero-padded, with any separator (`date:,numeric,false,DD/MM/YYYY` → `15/03/2024`, `YYYY-MM-DD` → `2024-03-15`). The `time` flag (3rd argument) adds hour and minute in the locale's format.
- **Stricter `tsconfig.json` for new apps:** `noUnusedParameters`, `noImplicitOverride`, `noImplicitReturns` and `noFallthroughCasesInSwitch` are on. Mark each hook you override with `override` (`protected override onAfterRender(): void`), and prefix a parameter you deliberately don't read with `_`.
- **New `typecheck` script**: `builder.js --typecheck` copies the sources, merges the `.html` templates, then runs `tsc --noEmit` with the `data-event` handler references, and stops there: nothing is bundled and `dist/` is left as it is. Use it in CI. A plain `tsc --noEmit` doesn't see the merged templates, so it reports every template-only handler as unused under `noUnusedLocals`.
- **The build copies all of `public/` and `src/assets/`.** `public/` used to contribute only `favicon.ico`, and `src/assets/` only binary files (images, fonts, media): a font's `LICENSE.txt`, a `robots.txt`, a `.well-known/` folder or a service worker had no way into `dist/src`. Both are now copied as they are, except `.DS_Store`, `Thumbs.db` and `.gitkeep`. Prod builds hash only `bundle.js` and `main.css`, so copied `.js`/`.css` files keep their names (before, any `.js`/`.css` file was renamed, which broke references to it).
- **Docker: files without a hashed name are revalidated, not cached for a year.** The nginx config cached every `.js`, `.css`, image and font as `immutable` for a year, as if all of them had a content-hashed name. Only `bundle.<hash>.js`, `main.<hash>.css` and `chunks/` do. Those keep the one-year cache. Every other static file (from `src/assets/` and `public/`) is now sent with `Cache-Control: no-cache`: the browser keeps it, but checks it on each use (a `304` while it's unchanged), so a replaced image or script shows right after a deploy.
- **testin-nutin warns about a stale build.** The app and framework tests run against `dist/`, so after a failed build (or an edit followed by `testin-nutin:only`) they tested the old code and could pass. The runner now warns, naming the file, when anything in `src/`, `config/`, or `nutin.config.js`, changed after the last successful build. Test files don't count.
- Updated AGENTS.md.

## 3.0.0

v3 is a major revision focused on security, performance and maintainability.
It corrects or reworks several earlier decisions and establishes a more solid, stable fundation for the future.

### Breaking Changes

- **Templates are escaped at output**

    - New `html` tag, `raw()` and `trustedRaw()`. In an `html`... template, every `${}` is HTML-escaped, so data from any source renders as text and can't inject markup or `data-event`/`data-component` attributes. Nested `html` results are inserted as-is. Unquoted attribute values (`title=${x}`) are quoted automatically, so a value with spaces can't add attributes. `raw()` inserts HTML unescaped: at render it's parsed, stripped of Nutin's binding attributes and sanitized as nodes, so injected markup can't call component methods or mount children; in tag position (`<input ${raw('checked')}>`) it keeps only safe attributes; `trustedRaw()` keeps them, for markup you wrote yourself (the new [`markdown` feature](#features) uses it).
    - `data-optional="${value}"` still removes its element when `value` is `null`/`undefined`: in that attribute, `html` writes them as the literal strings the check looks for. Everywhere else they render as empty.
    - `html` checks URL attributes (`href`, `src`, `action`, `formaction`, `poster`, `background`, `xlink:href`) at every trust level, `trusted` included: a value from data that makes one a `javascript:` URL is replaced with `about:invalid#nutin-blocked`, with a warning in development. At `normal`/`strict` such a link now keeps an inert `href` instead of losing the attribute. A scheme written in the template itself (`href="/p/${id}"`) is left alone. New `SecurityHelper.isScriptUrl()`.
    - `raw()` inside `<textarea>`/`<title>` is inserted as text (entities decoded, tags shown as written, `<` escaped so it can't close the element). This also stops a `raw('</textarea>…')` from breaking out of the element in `String()` of the template. Nested `html` and `trustedRaw()` there are unchanged.
    - `String()` of a template with `raw()` no longer corrupts sources containing `$&`, `$1`, … (they were read as replacement patterns).
    - `data-event` tokens now pass raw values instead of HTML-escaped ones. Removed `SecurityHelper.sanitizeInputElement()`.
    - The default `normal` trust level now also strips `srcdoc` attributes, SVG `<animate>`/`<set>` elements that rewrite a URL attribute and `javascript:` URLs. `data:` URLs are still stripped under `strict` only.
    - `normal` also strips `<style>`, `<link>`, `<base>` and `<meta>` elements, SVG `<script>`, and `data:`/`javascript:` documents in `<iframe>`/`<object>`/`<embed>`. Move `<style>` blocks from templates into the component's `.scss`. `style="…"` attributes are kept.
    - Rendering inserts the sanitized nodes directly instead of assigning the sanitized string to `innerHTML`. New `SecurityHelper.sanitizeToFragment()`; `sanitizeTemplate()` still returns a string.
    - Migration: tag each `template`/`templateFn` with `html` (`import { html } from core`), drop `.join('')` on mapped `html` results, and wrap markup you trust in `raw()`. The build warns about every untagged template that contains `${}`, since its values are no longer escaped anywhere.

- **`HttpClient` URLs, bodies and responses**

    - URLs: endpoints are joined onto the base URL as URLs (not strings) and rejected before `fetch` when they leave its origin or path. Before, `${baseUrl}${endpoint}` let an endpoint like `@other.host/x` send the request and its default headers (e.g. `Authorization`) to another host. The base URL's own query is kept. Without a base URL, a relative endpoint now resolves against the page's origin, and default headers only go to that origin. Only `http:`/`https:` URLs are accepted. Error messages leave out query strings.
    - Encoded `/` and `\` (`%2F`, `%5C`) in a path are rejected, since servers often decode them into separators; list APIs that expect them in the new `trustedAPIs` option.
    - Bodies: `FormData`, `Blob`, `URLSearchParams`, binary data and streams are sent as they are (they used to be sent as `{}`); `0`/`false`/`''` are sent (they were dropped). `Content-Type: application/json` is only set for JSON bodies, so GET/DELETE no longer trigger a CORS preflight. Headers merge case-insensitively, and request interceptors get a `Headers` object.
    - Responses: 204/205 and empty bodies resolve to `undefined` (they threw); `+json` types are parsed (they were returned as text). Response interceptors get a clone, so reading its body no longer breaks the request.
    - Redirects: a followed redirect that ends outside the base URL (or, without one, on another origin than requested) now throws instead of returning that origin's response, and response interceptors don't see it. Browsers strip `Authorization` on cross-origin redirects but forward custom headers (e.g. `X-Api-Key`), so APIs using those should pass `redirect: 'error'`.

- **Framework types live in a global `Nutin` namespace**

    - The public types are now declared in `src/core/internals.d.ts`, inside `declare namespace Nutin`, and no longer exported from `core/index`. Use them without an import: `Nutin.ComponentConfig`, `Nutin.BaseComponentOptions`, `Nutin.ComponentOptions`, `Nutin.ComponentProps`, `Nutin.ViewOptions`, `Nutin.CatalogConfig`, `Nutin.CatalogItemConfig`, `Nutin.CatalogItemObject`, `Nutin.CatalogItemPrimitive`, `Nutin.Template`, `Nutin.TrustLevel`, `Nutin.Routes`, `Nutin.RouteGuard`, `Nutin.RouteConfig`, `Nutin.ViewFactory`, `Nutin.RouteMatch`, `Nutin.Router`, `Nutin.EventBus`, `Nutin.HttpClient`, `Nutin.HttpClientOptions`, `Nutin.RequestConfig`, `Nutin.QueryValue`, `Nutin.HttpMethod`, `Nutin.Language`, `Nutin.Translations`, `Nutin.PipeFunction`, `Nutin.GlobalMountable`, `Nutin.GlobalConfig`, `Nutin.RegisterGlobalsOptions`, `Nutin.Subscription`, and the event maps (`Nutin.EventMap`, `Nutin.EventKey`, `Nutin.AppEventMap`…).
    - `IRouter`, `IEventBus`, `IHttpClient`, `IHttpClientOptions` and `IRequestConfig` lose their `I` prefix: `Nutin.Router`, `Nutin.EventBus`, `Nutin.HttpClient`, `Nutin.HttpClientOptions`, `Nutin.RequestConfig`.
    - Only the name `Nutin` is global, so these types can no longer collide with lib.dom (as `NavigationEventMap` did) or with other packages' global types.
    - Migration: remove these names from your `import { … } from '…/core/index.js'` lines and prefix them with `Nutin.`. In `src/app/globals.d.ts` (not touched by `nutin-update`), wrap your `declare interface AppEventMap { … }` in `declare namespace Nutin { interface AppEventMap { … } }`: until then, emitting an app event is a type error. Classes and functions (`Component`, `View`, `html`, `AppRouter`, …) are still imported as before.

- **No teardown on page unload**

    - Services no longer register a `beforeunload` listener, and the generated `main.ts` no longer calls `Service.destroyAll()` there. That teardown ran before the page was actually left: a page restored by Back from the back/forward cache, or kept after a cancelled "Leave site?" prompt, came back with every service disposed.
    - `dispose()`, `MyService.destroy()` and `Service.destroyAll()` now all run `registerCleanup` callbacks; before, only `dispose()` did.
    - Migration: delete the `window.addEventListener('beforeunload', …Service.destroyAll()…)` block from `src/app/main.ts`, along with its `Service` import if nothing else uses it.

- **`data-event` only cancels navigation defaults**

    - A `data-event` handler now calls `preventDefault()` for link clicks (`<a href>`), form `submit` events and submit-button clicks inside a form, whether or not it takes arguments. Call `@event`'s `preventDefault()` in your handler for any other default you relied on.
    - `TokenHelper.resolve()` no longer calls `preventDefault()`.

- **`nutin new`: `-p` replaces `-pm`**

    - The package manager flag is now `-p, --package-manager`, and only accepts `npm`, `yarn`, `pnpm` or `bun`. Any other value used to end up in the install command and in the generated scripts. `-pm` was a multi-letter short flag that newer Commander versions reject.

- **Typed `emit()` payloads and `getInstance()` arguments**

    - `AppEventBus.emit(event, data)` requires the payload its `Nutin.EventMap` entry declares; `emit('navigate')` no longer compiles. An event declared `undefined` takes none. The framework's payload-less events (`reload`, `before-render`, `after-render`, `before-destroy`, `after-destroy`) are now declared `undefined` instead of `{}`.
    - `MyService.getInstance(...args)` checks its arguments against the service's constructor and returns the service's type. A service without its own constructor accepts no arguments. `Service`'s own constructor takes none.
    - Migration: in `src/app/globals.d.ts`, declare payload-less app events as `undefined` instead of `{}` (or pass `{}` when emitting them); fix the type errors reported for `getInstance()` calls.

### Features

- **JS-only projects**

    - `nutin-new --js-only` generates a plain JavaScript project. TypeScript remains the default and recommended option, and documentation only covers TypeScript.

- **New `markdown` feature (`nutin-add markdown`)**

    - Compiles Markdown folders listed in `nutin.config.js`'s `markdownSources.sourceFolders` into `/generated/<name>.json` manifests at build time.
    - Rendered by a `MarkdownView` with navigation and a table of contents. Each folder gets a route from `markdownRoutes()` (spread into `appRoutes`), and its manifest is loaded on first visit (`loadAll()` preloads every manifest). 
    - The `markdown` feature's routes are lazy by default: `markdownRoutes({ view })` accepts a factory returning a Promise.
    - Adding a folder only takes a config change. Supports YAML frontmatter, hub (table of contents) files, sections in routes (`/docs/:section?/:slug?`) and internal links between pages. 
    - Duplicate slugs and broken links fail the build; content is validated before building. A page listed more than once in a folder's hub files (twice, or in two hubs) fails the build too. Hub entries may use `-`, `*` or `+` bullets; any other list item under `## Table of Contents` is ignored with a warning giving its line. Broken internal Markdown links are all reported at once per page.
    - Heading ids turn accents into plain letters (`Été` → `ete`) and give a heading repeated on a page a `-1`, `-2`, ... suffix. Table of contents entries, page descriptions and hub descriptions are plain text: a description is the first paragraph or list item, without Markdown marks or HTML tags.
    - A folder whose manifest can't be loaded shows "This page couldn't be loaded." (new `loadError` locale key) instead of its empty state, and is tried again on the next visit.
    - Customizable from your own files: `markdownRoutes({ view })` builds each folder's view; `MarkdownView` takes `navComponent`, `contentComponent`, `landingComponent` (your own classes) and `onContentRendered(element, page)` (e.g. syntax highlighting), and its getters are protected. The nav, content and landing components take their template as an optional third constructor argument, and their render helpers are exported.
    - Easy to restyle: the feature's styles have no specificity (`:where()`), so any app rule wins, and sizes are custom properties on `.markdown-view` (`--markdown-gap`, `--markdown-nav-width`, `--markdown-toc-width`, `--markdown-line-height`).
    - `landing` folder option: the bare route shows an index of the folder (hub title, description, groups and pages; with `sectionInPath`, a landing per section) instead of its first page, prerendered and in the sitemap with `generateSEOFiles`. It's styled like the folder's pages (`.markdown-landing` and `.markdown-landing__body` share the content styles).
    - `ogImage` folder option: the default `og:image` of the folder's SEO pages.
    - Without hub files, subfolders are groups in the navigation, titled after the folder (`01-getting-started/` → "Getting started"); a page's frontmatter `group` overrides it.
    - In-app navigation sets `document.title` to the page's title, like its prerendered SEO page.
    - With `generateSEOFiles: true`, every page is prerendered at its own URL with its title, description and `og:image` (new frontmatter `ogImage`), and listed in `sitemap.xml`, with no `config/seo.json` entries needed. A `seo.json` route for the same URL overrides the generated one; `seo: false` on a folder opts it out. Descriptions taken from a page's first paragraph are plain text (no `[link](url)` or `**` marks).
    - i18n: with `i18n: true`, a folder with one subfolder per language (`markdown-content/en/`, `markdown-content/fr/`) is compiled to one manifest per language (`/generated/<name>.<lang>.json`). The default language defines the pages; a missing translation shows the default-language page and is listed in a build warning, and a page that only exists in a translation fails the build. Links carry the `/<lang>` prefix, a language change reloads the current page in the new language, and with `generateSEOFiles` every language gets its own SEO page with `hreflang` alternates. The feature's UI texts are translatable through `src/app/markdown/locales/<lang>.json`.
    - `docker:build` works with the `markdown` feature: the Dockerfile copies every `markdownSources` folder into the image build (folder names with spaces included). A folder outside the project is rejected with a clear error.

- **Keeping children across re-renders**

    - Children can now survive their parent's re-render. Give a single child a `keep` value in `registerChildren()`, or a catalog a `keepBy(item, index)`: while that value stays the same (and, for catalogs, the item is shallow-equal), the child keeps its instance and DOM — its factory isn't called and it isn't re-rendered. Its focus, caret, scroll position and unsaved input are kept. A changed or removed value still destroys and recreates it, and children without one are recreated as before.
    - A kept child is moved into its new placeholder with `Element.moveBefore()`, so it never leaves the document: iframes don't reload, CSS animations keep running and custom elements don't get `disconnectedCallback`. Where `moveBefore()` isn't supported (Safari), it is re-inserted, and focus, caret and scroll are restored.
    - New `onKept()` lifecycle hook, called on a kept child instead of a render.

- **Code splitting**

    - The client bundle is now built with esbuild's code splitting: each dynamic `import()` becomes a chunk fetched only the first time it runs instead of being inlined in `bundle.js`.

- **Lazy routes**

    - A route's view factory may return a Promise: `'/reports': () => import('./views/reports/reports.view.js').then((m) => new m.ReportsView())`. New type `Nutin.ViewFactory`.
    - If a chunk fails to load, the router logs it and does a full page load of the target URL. A URL that fails again within 10 seconds is only logged.
    - Don't use lazy routes for the default route (`/`) (or the `404`, to a lesser extent).

- **Focus moves to the new view after navigation**

    - After an in-app navigation (link, `Navigation.navigateTo()`, back/forward, guard redirect, `/404`), the router focuses the view's `<h1>`, else the `<h1>` in `<main>`, else the view itself while announcing the page title in a polite live region. Keyboard and screen-reader users used to be left at the top of the page with no signal that it had changed.
    - An element without a `tabindex` gets `tabindex="-1"` and no focus ring while focused (it isn't interactive), both removed on blur. The page isn't scrolled to it. The first load and `Navigation.reload()` don't move focus.

- **`data-event` handlers are checked**

    - TypeScript builds check every handler named in a component's or view's template (`data-event="click:_save"`) against its class: a typo fails `tsc`, reported at the template's line with TypeScript's "Did you mean" suggestion. The check references the handlers from the class in `dist-build`'s copy only, for `tsc`, and is removed before bundling. Handlers named with `${}` aren't checked, and a handler used by a subclass's template must be `protected`.
    - Template-only handlers now count as used, so new apps' `tsconfig.json` enables `noUnusedLocals`. Existing apps can add it (`nutin-update` lists it as a difference).
    - At runtime, a `data-event` whose handler doesn't exist logs a `console.warn` naming the component and the method (development builds only). It used to be ignored silently.

- **Views can set their document title**

    - New `View.documentTitle()`: return a title (e.g. the article shown) and the router uses it for `document.title` after each navigation, before `config/seo.json`'s title, the `<viewName>.title` translation and `viewName`.

- **`nutin-update` reports `package.json`/`tsconfig.json` drift**

    - The update summary now lists each `scripts`/`devDependencies` entry and `tsconfig.json` option that differs from what the installed nutin generates. They are listed only: nothing is written.

### Changes

- **i18n links are localized at render.** A root-relative `<a href="/docs">` is rendered as `/en/docs/` (current language, trailing slash as in the canonical URL), so prerendered SEO pages and copied links point at the real page. They used to link to `/docs`, which served the bare SPA shell with a 200 (no title, canonical or `hreflang`) as a duplicate of `/en/docs/`. External, relative, already-prefixed and file links are left as written; i18n-off builds don't include the code.

- **Docker: unprefixed paths redirect with i18n.** The `docker` feature's nginx config 301-redirects every unprefixed, extension-less path (`/docs` → `/en/docs`) to the default language, not only `/`, so old and external links stop getting a duplicate shell. `/health` is now an exact-match location so the redirect can't catch it. Language codes in `config/languages.json` must be letters, digits and `-`.

- **Prerendered SEO pages drop Nutin's binding attributes.** `data-event`, `data-i18n`, `data-component`, `data-catalog`, `data-bind`, `data-pipe` and `data-pipe-source` are removed from the HTML written by `generateSEOFiles`: the app renders the page again when it starts, so nothing ever binds them. They're removed on the DOM, so text showing them (code samples) is kept, as are classes, styles and other `data-*` attributes. On nutin.dev: −10% HTML, −6% brotli. `SecurityHelper.stripBindingsFrom(root)`, the in-place version of `stripBindings(markup)`, is now exported.

- **`.html` templates are type-checked.** The build now merges `.html` templates into their components and views before running `tsc` (it ran on `src/`, where they were still `__TEMPLATE_PLACEHOLDER__`), so `${task.nmae}` in an `.html` template fails the build like it does in an inline one. Errors are reported at the `.html` file and line. An app upgrading may see errors that were always there. Builds otherwise produce the same output: templates are still minified, after type-checking. `tsc` now runs on `dist-build`'s copies through a generated `dist-build/tsconfig.json` that extends yours (removed at the end of the build).

- **Core's static helper classes are now modules of functions.** The 16 helpers made only of static methods (`DomHelper`, `SecurityHelper`, `TokenHelper`, `NavigationManager`, `HttpBuilder`, …) export plain functions, imported as namespaces (`import * as DomHelper from './helpers/dom.helper.js'`). esbuild can now shorten their names and drop what's unused: a fresh app's bundle went from ~34 KB to ~30 KB minified (~10 KB → ~9 KB brotli). Their former `private static` members are no longer exported.
    - Calls are unchanged: `TokenHelper.registerCustomToken()`, `SecurityHelper.escapeHtml()`, `NavigationManager.replaceState()` work as before (`core/index.ts` exports them as namespaces).
    - Code that subclassed a helper, reassigned one of its members, or spied on it in tests (`spyOn(NavigationManager, 'replaceState')`) must change: module namespaces are read-only. Spy on what the function calls instead (e.g. `window.history.replaceState`), or check its effect.
    - `nutin-update` merges the helper files you edited, like any other core file.

- **Node 24 required.** The CLI and generated apps now declare `engines.node: ">=24"` (was `>=22`), and the SEO prerender bundle targets `node24`. The Docker feature's image and the CI workflows already used Node 24. Upgraded apps: set `engines.node` in `package.json` by hand (`nutin-update` doesn't manage it).
- **CLI dependencies upgraded.** handlebars 4.7.10 (fixes a critical advisory), inquirer 14 (drops `tmp`, flagged high), commander 15, fs-extra 11.4. `npm audit` is clean. With commander 15, extra arguments are rejected (`nutin update extra` errors instead of ignoring `extra`).

- **`src/core` files import each other directly, not through `core/index.ts`.** The barrel made circular imports (e.g. `Component` → `index.ts` → `BaseComponent` → `index.ts`), which a single bundle tolerated but code splitting doesn't: once core code is shared between chunks, a class could be evaluated before the class it extends (`Class extends value undefined`). Apps keep importing from `core/index.ts`. Internally, `ViewRenderManager.renderNewView()` now takes the view instance instead of its factory.

- **`nutin-update` merges files you edited.** A file you changed that also changed upstream used to be left at the old version, with a two-way diff in `NUTIN-UPDATE-REPORT.md`. The files around it were updated, so the project often didn't build until you merged by hand, and nothing said so. Now your file and the new version are merged three-way against the old one (`git merge-file`):
    - Edits that don't overlap are merged cleanly.
    - Overlapping ones get `diff3` conflict markers (yours / the original nutin version / the new one), and the update says the project won't build until they're resolved. This means `nutin-update` now writes to files you edited.
    - Files left with markers are recorded in `.nutin-meta.json` (`unmergedFiles`). Running `nutin-update` again refuses to update while any are left and lists them, instead of saying "Already up to date".
    - `NUTIN-UPDATE-REPORT.md` is now a short list of merged, conflicting and binary files, without diffs.
    - `nutin-update` needs git for this (the binary only, not a repository). Without it, it stops before changing anything.
    - Before writing anything, `nutin-update` checks that the project folder is committed: no changes and no untracked files (ignored files don't count), in a git repository. Otherwise it lists them and stops. So an update can always be undone with `git checkout -- . && git clean -fd`, which it prints when done. New `--allow-dirty` flag to skip the check.

- **The router keeps every path on the site.** A path passed to `Navigation.navigateTo()` that combined a dot segment and a backslash (`/./\host`, `/a/..\/host`) was normalized to `//host`, which the browser reads as another host. The 404 view rendered, then `pushState` threw a `SecurityError`; and when the route's view failed to load (a lazy route after a deploy), the full page load went to that host. Paths are now collapsed again after parsing, so they always stay on the current origin (`/host`). This matters when an app navigates to a path it didn't write (e.g. a `?next=` parameter).

- **Apps without the router build.** The route check only runs when app code imports `routes.ts` (or `generateSEOFiles` is on, since prerendering uses `appRoutes`), and `index.html` only needs an `id="app"` element in those cases. An app that mounts its components into its own elements (a widget in an existing page, a browser extension popup) needs neither. A mount target that isn't found (a selector matching nothing, or a `null` element) now logs a `console.error` in development instead of leaving the page silently empty. testin-nutin's framework tests still mount into `#app`: without it, keep an empty `<div id="app"></div>` in `src/index.html` or set `testinNutin.includeFramework: false`.

- `build:prod` runs `node tools/builder/builder.js --prod` instead of `NODE_ENV=production node …`, which Windows shells don't understand. `NODE_ENV=production` still works, so existing `package.json` scripts keep working.

- The dev server (`serve`, `dev`) listens on `127.0.0.1` only, the address it prints, instead of every network interface.

- `dev`, `serve`, `serve:prod` and `serve:only` accept a port: `npm run dev -- --port 3000`, `npm run serve -- --port=3000`, or `PORT=3000 npm run dev`. Precedence is `--port` > `PORT` > `9090` (default). Invalid ports fail fast with a clear error.

- **live-server is replaced by a built-in dev server** (`tools/dev/serve.js`, `node:http`, no dependency). live-server hasn't been released since 2019 and pulled in outdated dependencies. The new server logs its URL and fails with a `--port` hint when the port is busy (live-server silently moved to a random port). Prerendered SEO pages are served from their folder's `index.html`. Page navigations without a matching file get the SPA shell, even when the URL contains a dot (`/users/john.doe` used to 404); a missing asset gets a 404. `dev` reloads open pages after each successful rebuild (Server-Sent Events, via an external script so a CSP without `'unsafe-inline'` still allows it). `serve`/`serve:prod` no longer live-reload. Existing apps can remove `live-server` from their `devDependencies`.

- New apps get `esbuild` 0.28, `jsdom` 30 and `chokidar` 5 (they were on 0.25, 26 and 4). Existing apps keep their versions, and the updated tools work with both.

- **New TypeScript apps use TypeScript 7** (`^7.0.2`, the native compiler).

    - The build's route check (`validate-routes.js`) no longer imports `typescript`, since TypeScript 7 has no JavaScript API. It now uses esbuild for both TS and JS apps and reports the line of each duplicate route. A duplicate key anywhere in `routes.ts` is now reported, not only inside `appRoutes`. The CLI keeps its own pinned TypeScript 5.9.3 for `--js-only` generation; that version is separate from your app's.
    - The generated `tsconfig.json` no longer sets `baseUrl` (removed in TypeScript 7) or the empty `paths`.
    - The global `NavigationEventMap` declaration in `core/internals.d.ts` is now `Nutin.RouterEventMap`. lib.dom now has its own `NavigationEventMap` (the Navigation API), and the two merged into conflicting `navigate` types.
    - To upgrade an existing app: run `nutin-update`, set `"typescript": "^7.0.2"` in `devDependencies`, and remove `baseUrl` and the empty `paths` from `tsconfig.json`. The updated tools also still work on TypeScript 5.

- The `dev` watcher now also rebuilds when files are added or deleted (e.g. by `npm run generate`), and when `config/`, `public/` or `nutin.config.js` change. It used to react to edits of existing `src/` files only.

- Opt-in dependencies (Tailwind, `markdown`) are installed by one shared helper, `tools/utils/ensure-deps.js`. Outside an interactive terminal (CI, the dev watcher) it no longer installs packages on its own; pass `-- -y` to allow it. The `-y` env variable is `NUTIN_ASSUME_YES`. The Tailwind CLI is started through `node`, so it also works on Windows.

- Dynamic SEO routes are written to their real URL: `/blog/:slug` with `mockParams: { "slug": "hello-world" }` goes to `/blog/hello-world/` and is listed in `sitemap.xml` under that URL. Before, it went to a literal `:slug/` folder that no URL reached. New optional `outputPath` route field overrides that path.

- Prod builds compress files last, so prerendered SEO pages, `index.html`, `sitemap.xml` and `robots.txt` also get `.gz`/`.br` versions.

- testin-nutin mocks match the real services' public APIs.

- `I18nService.onLanguageChange(callback)` now returns a function that unsubscribes the callback, like `Navigation.onNavigate()`. `MockI18n` does the same.

- New `testin-nutin:only` script runs the tests without rebuilding.

- i18n: Two folders with the same name in different places (e.g. `admin/user/` and `public/user/`) used to overwrite each other's translations silently, since locales are keyed by folder name. That now fails the build and names both folders.

- `runCommand` no longer goes through a shell outside Windows, so arguments with spaces are passed unsplit.

- `dev` no longer leaves the server and watcher running (holding the port) when the terminal tab/window is closed or `dev-serve.js` is killed hard: it now handles `SIGHUP`, and both children exit when their IPC channel to it drops.

- Prod builds no longer hash or compress the copied `src/app` and `src/core` sources.

- `nutin-add` now also updates base files that depend on the added feature. The change is applied as a patch, so your own edits to those files are kept. When you edited right around it, each inserted block is placed next to the unchanged lines it belongs with instead. If those lines are gone too, the file is left untouched and the patch is printed to apply by hand.

- `nutin-add` features share a single `// Nutin features` block in `nutin.config.js`.

- New apps still get empty `src/app/components/` and `src/app/services/` folders, but no longer get a `.gitkeep` inside them.

- **Smaller prod bundle**: a new app's `bundle.js` goes from ~39 KB to ~30 KB minified (~10 KB gzipped, ~9 KB brotlied).

    - Core services you don't use are left out of the bundle.
    - With `i18n: false`, the i18n code is left out of the bundle (unless app code references `I18nService`). New `initI18n()` loads the translations when `i18n` is enabled and does nothing otherwise. `main.ts` now calls `await initI18n()` instead of checking `nutinConfig.i18n` itself. `I18nService.initTranslations()` is unchanged.
    - With i18n disabled, a per-language `title` in `config/seo.json` resolves to its first value. It used to depend on the browser's language.
    - The browser bundle no longer includes the tooling-only parts of `nutin.config.js` (`builder`, `testinNutin`, `dockerPorts`, `markdownSources`).

### Fixes

- i18n lookups only follow a translation file's own keys: `translate('constructor')` returned `Object`'s source text.

- The `docker` feature's nginx config sends `X-XSS-Protection: 0` (the old `1; mode=block` is deprecated and can itself be abused in older browsers).

- A parent's render no longer applies `data-pipe` a second time to content inside its child components.

- When a route guard redirects during back/forward navigation, a `reload()` or the first page load, the address bar now shows the redirect target. The guarded URL is replaced in history instead of being left in place, so Back no longer lands on it again. Redirects from in-app navigation still add a new history entry.

- New apps no longer ship with a CSS reset.

- A build killed by Ctrl-C, `kill` or a crash no longer leaves `.build-lock` behind. The next build used to wait 2 minutes and then fail. The lock is released on `SIGINT`/`SIGTERM`/`SIGHUP`, and a lock whose process is gone is freed right away.

- `$$`, `$&`, `` $` `` and `$'` in component/view templates are kept literally when merged. `Cost: $$5` used to become `Cost: $5`, and `$&` pasted the placeholder back in. The same applies to prerendered SEO pages (`$&` in rendered content duplicated the `#app` element).

- SEO files generation
    - `robots.txt`: a bot listed in `disallowBots` stays fully blocked even when a route also names it in `disallow`. A bot with its own group now repeats the global `disallow: true` paths, since robots.txt groups don't inherit `*`. With i18n, disallowed paths cover each `/<lang>/` prefix, and dynamic segments become `*`.
    - `sitemap.xml` leaves out routes disallowed for every bot, and its URLs are XML-escaped.
    - SEO prerendering runs each route's guards first, as an anonymous visitor. A route a guard blocks or redirects (e.g. a logged-out `/admin` sent to `/`) is no longer written as public static HTML. It's also left out of `sitemap.xml`, with a build warning naming it. Guards that allow the route still run, so loader guards have their data when the page renders.
    - SEO prerendering fills any element with `id="app"`, not only `<main id="app">`, and keeps its attributes (other elements used to get empty pages). It fails the build when index.html has no closed `#app` element.
    - SSR's route check passes the locales folder, so a locale fetch during module load no longer throws an unhandled rejection.
    - SEO page generation no longer expands `$&`, `` $` ``, `$'` in `config/seo.json` titles/descriptions (they copied raw page HTML into `<title>`/meta tags). The page URL and `hreflang` links are now HTML-escaped too.

- Sass partials (`_name.scss`) under `src/app` are no longer compiled on their own, which duplicated their CSS in the output.

- testin-nutin:
    - `toBeLessThan`/`toBeGreaterThan` no longer pass when both values are equal.
    - a `beforeEach`/`afterEach`/`beforeAll`/`afterAll` declared after some `it()` calls now applies to them too.
    - TODO lines now show the real `.test.js` path in TypeScript projects instead of `.test.ts`.
    - `testin-nutin:watch` works and also rebuilds before each run, watches `src/` (plus `tools/` with `includeTools`), and reacts to added and deleted files. A change made while tests are running now triggers another run instead of being dropped.
    - A test file that fails to import (syntax error, bad import) now fails the run with exit code 1. It used to be printed and skipped, so CI passed.
    - The printed `Time` (and the coverage summary's) is the whole run, from the runner's start: it only counted running the queued tests, leaving out Node startup and importing the test files (about a third of the run).

- A coverage run that covers no file now reports 0% instead of 100%, so it fails a threshold instead of passing it.

- The SSR "unguarded browser global" hint points to the real `tools/builder/core/seo/ssr/ssr-polyfills.js` path.

- A component no longer binds, fills or reads the `data-event`, `data-bind` and `data-i18n` elements of nested child components. A child `data-event="click:toggle"` used to fire the parent's `toggle()` too, the parent's `props` overwrote the child's `data-bind` fields, and `getValues()` returned them.

- `data-optional` cleanup only looks inside the rendering component. It used to scan the whole document on every render, and it missed components rendered while detached.

- `props.className` accepts several space-separated classes; it threw `InvalidCharacterError`.

- A comma inside a quoted `data-event` literal (`click:_tag:'a,b'`) no longer splits it into two arguments.

- The `date` pipe's time flag reads `"true"`/`"false"` from templates: `date:en-US,long,false` showed the time.

- Router:
    - A navigation whose guards resolve after a newer navigation has started is dropped; it used to render over the newer one.
    - The query string is kept by `navigate()`, `reload()`, back/forward and language switches.
    - Route params are URL-decoded (`/users/J%C3%B6rg` → `Jörg`).
    - Static route segments match literally (`.` in a pattern matched any character).

- `EventBus.emit()`: a listener that throws is reported with `console.error` and no longer keeps the other listeners from running.

- i18n no longer crashes the app at load when the browser blocks site storage (`localStorage` throws a `SecurityError`). Teardown keeps the saved language preference; `resetTranslations()` still forgets it.

- Catalog items no longer get the `normalizeKeys` array spread into their props as `0`, `1`, … keys.

- Template minification no longer breaks a template that contains a nested `html`, such as ``${items.map((i) => html`<li>${i}</li>`)}``. An inline template was cut at the inner backtick, and the minifier closed the "unclosed" markup, turning the code into a syntax error. The build now finds the real end of each template. A template that can't be minified safely, such as one with `style="${…}"` or a dynamic tag name, is kept as written, with a note in the build output.

- `nutin-add` builds the feature template path from the generator's templates root instead of recomputing it. The CLI also drops several unused leftovers.

- `nutin new` no longer fails when git isn't installed or `git init` fails. It warns and creates the project without a repository.

- `nutin-update` and `nutin-add` in a project without `.nutin-meta.json` no longer crash (stdin closed, e.g. CI) or wait forever (stdin an open pipe) when the shell is non-interactive. They exit with a message that says to run the command in a terminal or create `.nutin-meta.json` by hand, with an example. Nothing is written.

## 2.1.1

### Changes

- `src/app` no longer has an imposed structure. 

The generator now creates elements in `src/app/<path>/` instead of `src/app/<type>s/<path>/` (e.g. `generate view user/user-view` → `src/app/user/user-view/`). 

New projects still ship `components/`, `services/` (empty) and `views/` as the suggested layout, so pass the folder explicitly to keep it (`generate component components/my-component`).

- Removed the `src/app/{components,views,services}/index.ts` barrel files from new projects, and the generator no longer appends exports to them. 

Import app elements by their file path.

Import Nutin elements by the framework's barrel (`src/core/index.ts`).

- Sass now compiles every `.scss` file under `src/app` instead of only `src/app/components` and `src/app/views`.

- The generator now exits before writing anything if the target folder already exists and isn't empty, since folder names carry no type suffix.

- Dev builds (`dev`/`serve`/`build`) now bundle with esbuild too, unminified with a sourcemap and `console`/`debugger` kept, so npm runtime dependencies work in dev without import maps or vendoring. tsc's per-file output is still emitted for testin-nutin.

- Sass now resolves `@use "pkg:<package>/<path>"` imports through `node_modules`.

- The default `builder.esbuild.target` in `nutin.config.js` is now `es2020` (was `es2015`), which libraries relying on native `async` functions (e.g. Alpine) require. Existing projects keep their own `nutin.config.js` value.

- Generated SEO HTML now includes `hreflang` alternates (one per language plus `x-default`) when i18n is enabled, `og:type` and `twitter:card` (`summary_large_image`) meta tags, and an absolute `og:image`/`twitter:image` URL (a relative `ogImage` in `config/seo.json` is now prefixed with `baseUrl`).

- The router now supports `#hash` fragments: navigating to `path#id` keeps the hash in the URL and scrolls to the matching element, falling back to the top of the page. The hash is also kept on reload and on language change.

- New `NavigationManager.replaceState(path)` (exported from `core/index.ts`) rewrites the current URL without adding a history entry. The router now updates history before rendering the new view, so a view's `onEnter()` can call it without the change being overwritten.

- Docker feature: `tools/docker/Dockerfile.template` now defaults to Node `24.21.0` (was `22.23.2`) Alpine `3.24` (was `3.20`, end-of-life) for the nginx runtime image (nginx `1.26` → `1.30`).

- Docker feature: in i18n projects, nginx now redirects a bare `/` to the default language (generated into `nginx.conf` through a new `__ROOT_REDIRECT_PLACEHOLDER__` token).

### Fixes

- `generate` with a missing argument now prints its usage message instead of crashing.

- Attributes set on a `data-component` placeholder (`class`, `id`, `aria-*`, `data-*`, …) are now kept on the mounted component's element instead of being dropped. Classes are merged with the component's own.

- Builds now take a lock (`.build-lock/`, gitignored) before touching `dist-build`, so concurrent builds (a manual build during `dev`, or stray watcher processes) no longer corrupt each other's output.

- The dev watcher no longer drops a file change made while a rebuild is running. It now rebuilds again once the current build finishes.

- Stopping `dev` now kills the whole process group of live-server and the watcher (including an in-flight build), so no orphaned watcher processes are left behind. On Windows, the process tree is killed with `taskkill` instead.

- SSR now renders views into a real `<main id="app">`, so unset `data-optional` fields are removed from prerendered HTML instead of leaking the literal text `undefined`.

- Ctrl/Cmd/Shift/Alt-clicks and middle-clicks on `<a href>` elements with a `data-event` click handler now fall through to the browser's native behaviour (e.g. open in a new tab), instead of being intercepted.

- Docker feature: nginx now issues relative redirects (`absolute_redirect off`), so the trailing-slash redirect on prerendered routes no longer leaks the container's internal port or scheme behind a proxy. A route directory without its own `index.html` now serves the SPA shell instead of a 403.

## 2.1.0

### Changes

- `View`'s `viewName` is now a required constructor option. Every `View` subclass must now pass `viewName` explicitly.
- Removed the `generator` object from `nutin.config.js`. The generator now always scaffolds a stylesheet, and gates locale/test file generation on the existing `i18n` and `testinNutin.includeApp` flags.

### Fixes

- Restored `document.title` updates on route change, regressed silently in 2.0.0's rewrite, default to the view's `viewName`.
- Fixed leaked-listener/subscription bug that affected every re-rendering component. Previously-mounted child components (single or catalog) are now properly destroyed before a re-render mounts their replacements.
- `HttpClient`'s constructor `defaultHeaders` are now actually merged into outgoing requests (previously silently dropped — only per-call `config.headers` were sent).
- `data-optional` elements with literal `"null"` text content (e.g. `<span data-optional>null</span>`) are now correctly removed, matching the existing `"undefined"` handling.
- `revealGlobals` now restores the element's original `display` value by default (captured automatically by `hideGlobals`), instead of always forcing `block`; an optional second argument still allows an explicit override.
- A `data-pipe` chain segment with an empty name (e.g. `data-pipe=":arg"`) now logs a warning and is skipped, instead of silently aborting the entire chain with no write-back.
- Removed a redundant duplicate translation-file fetch on startup when i18n is enabled.

## 2.0.0

Version 2.0.0 focuses on simplicity and clear APIs over feature accumulation: fewer abstractions, clearer responsibilities, and a more focused API. 

### Breaking Changes

- Renamed `BaseComponent`'s `childConfigs()` to `registerChildren()` and `catalogConfig` to `createCatalogComponents()`.
- Raised the required Node.js version from `>=18` to `>=22`.
- Removed all libraries except `Pipes`, as they did not fit Nutin's philosophy.
- Removed `Store`. Its responsibilities were unclear and largely duplicated what services already provide.
- Removed the `force` parameter from `listenToRenderEvents()`. It is no longer needed.

### Architecture & API

- Clarified and separated the responsibilities of the base classes:
  - **`BaseComponent`**: render lifecycle, hydration, DOM lifecycle, DOM and EventBus subscriptions, teardown, render guard, and composition orchestration.
  - **`Component`**: props (`className`, `style`, `data-bindings`), configuration/defaults/normalization, and template generation through `templateFn`.
  - **`View`**: route parameters, navigation hooks (`onEnter()` / `onExit()`), and view identity (`viewName`).

- Components and Views now inherit `listen()` and `listenToRenderEvents()` methods with automatic unsubscription.
- Added explicit lifecycle hooks:
  - **Component:** `onBeforeRender()`, `onAfterRender()`, `onBeforeDestroy()`, `onAfterDestroy()`
  - **View:** `onEnter()`, `onExit()`

- Simplified the EventBus API:
    - Added `AppEventMap` for app-level events. Nutin's internal events are no longer declared in `globals.d.ts`.
    - Event payload types are now objects.
    - EventBus now exposes domain facades for `Navigation` and `Lifecycle` events.
    - Event subscription functions (`on*`) now return a closure for unsubscription.
    - `AppEventBus` can still be used directly when needed (`once()`, etc.), but subscriptions must then be unsubscribed manually through the `onBeforeDestroy()` hook.
```ts
// emit
Navigation.navigateTo('path');
// closure
const unsub = Navigation.onNavigate(this.doStuff);
// onDestroy
unsub()
```

### Services

- Services now expose a single `getInstance()` method.
- Arguments can be passed to `getInstance()`, but are only used during the first instantiation.

### Configuration & Build

- Added `nutin.config.js` as the central configuration file for Nutin options, builder, generator, and testing.
- Added optional Tailwind CSS v4 support as a utility layer alongside SASS.
- Added globally scoped stylesheets co-located with feature files. **Use unique class names.** Nutin's naming convention encourages prefixes such as `home__header`.
- HTML templates can now be either inline or external `.html` files. Defining both, or neither, fails the build.
- Added configurable Docker ports through `nutin.config.js`.
- Dockerfile now builds a Brotli-enabled image.

### SEO & i18n

- Added optional generation of static SEO files from `config/seo.json`.
  - Production builds generate static HTML for each route using the actual components.
  - Only `title`, `description`, and `ogImage` remain hand-authored SEO content.
  - Generates `robots.txt` and `sitemap.xml`.
  - Supports per-route `disallow` and `disallowBots`.

- i18n now uses the URL, aligning with common practices and allowing static SEO HTML to be generated for each language.

### CLI & Developer Experience

- Added `nutin-update`, which updates Nutin to the latest patch or minor version by diffing the project against the new templates and merging compatible changes. Unresolved conflicts are reported.
- Added `nutin-add docker`.
- Added `GETTING_STARTED.md`, providing the architectural context and conventions needed to start working with a Nutin project without immediately consulting the full documentation.
- Added `AGENTS.md`, providing LLMs with the minimal context required to work effectively in a Nutin project.

### TestinNutin

- Added code coverage summaries for branches, functions, and lines.
- Added `it.todo`.
- Added clock mocking for `setTimeout` and `setInterval`.

### Bug Fixes

- Numerous bug fixes and stability improvements.

## 1.3.1

- Minor features:
    - New BaseComponent protected method.
    Register events that will trigger re-render. Call this in component's constructor.
    ```ts
    // force = true: calls forceRender() instead of render()
    listenToRenderEvents(events: EventKey[], force: boolean = false): void
    ```
    - data-optional now supports JS values
    ```html
    data-optional="${myValue}"
    ```
    - PopoverView and AnchorComponents now have accessibility features
    - ButtonManager now handles checkboxes as well
    - i18nService now emits `language-changed` event and exposes related methods

- Fixes:
    - CatalogConfig no longer renders multiple containers when render() or forceRender() are triggered by events
    - Event Listeners are now destroyed properly before triggering a re-render
    - Router now correctly redirects to 404 page when URL starts with two slashes `//`.
    - Popover no longer flickers on close
    - Snackbar messages are now properly sanitized

- CLI
    - Rework: App creation flow
        - No features enabled by default
        - Presets `--preset <minimal|standard|full|cicd>`
            Minimal: External templates
            Standard: Minimal + i18n & built-in SCSS utilities.
            Full: Standard + deployment helpers & built-in testing toolkit
            CI/CD: Minimal + deployment helpers
        - Remaining flags: `--i18n`, `--deploy-helper`, `--testin-nutin`, `--transition`

## 1.3.0

Version 1.3.0 marks a stability milestone with various improvements and refinements, making this the recommended version for new projects.

- Global
    - `Service` abstract class now auto-binds methods with `this`, preventing `"this" is undefined` potential warning on initial page load.
    - Added HTML template sanitization with trustLevel that can be passed to component's `super()`.
        - trusted : no template sanitization (returns original)
        - normal (default) : remove scripts and inline event handlers
        - strict : remove iframe, object, embed, href (javascript), data: protocol, scripts and inline event handlers

- I18n
    - Removed `data-i18n-params` pipe : Default values (fallback) must now be inlined text content in component's HTML template. 

- CLI :
    - Deployment helpers is now optional (default : disabled). Flags : `--deploy-helper`  `--no-deploy-helper`
    - Fixed CLI prompts (no longer overrides answers)

- Builder / Deployment Helper
    - Now adds stylesheet & script tags in `index.html` on build time (`add-tags.js`)
    - (Production) Added file hashing (js & css) (`hash-files.js`)
    - (Production) Added Gzip and Brotli compression (`compress-files.js`). Configurable in `builder.config.js`
        - **Note : default nginx alpine image does NOT support Brotli compression.** If you want to use it :
            - uncomment brotli-related sections (`BROTLI OPTIONAL`) in `builder.config.js` and `tools/builder/core/compress-files.js`
            - enable brotli in nginx.conf
            - You'll also need to use an existing Brotli-enabled nginx image or build your own from source.
    - Enabled gzip globally in `nginx.conf` and removed `gzip.conf` (compress during build).

- StylinNutin
    - Added utility classes `u-text-center`, `u-text-right`, `u-text-left`, `u-font-primary`
    - box-shadow variables now use `$primary-color`

- TestinNutin
    - Now applies `setupJsdom()` beforeAll (was beforeEach) and `teardownJsdom()` afterAll (was afterEach) in `test-queue.js` (improved efficiency / speed)

## 1.2.3

- `nginx.conf` : fixed multi-line CSP map warning (single line map)

## 1.2.2

- Fixed Nginx security headers in child location blocks.

- Fixed package manager variable in `dev-serve.js.hbs` runCommand

- Removed ghost files

## 1.2.1

- Builder

    - Added config file `builder.config.js` file (esbuild, verbose)

- I18N

    - Added JSON config file for centralized languages (`config/languages.json`)

- testin-nutin

    - Added config file `test.config.js` (origins array, verbose boolean)
    - Added assertions + automated 'not' counterparts
    - Improved spyOn
    - Improved JSDOM setup & global registration

- Improved deployment tools Dockerfile (nginx conf + gzip)

    - Fixed typo and added comments in `nginx.conf`.
    - Extracted gzip config from Dockerfile (removed `sed` command)
    - Moved Dockerfile and deployment config files (`nginx.conf`, `gzip.conf`) into their own folder `tools/deployment`.
    - Added `docker:build` and `docker:run` scripts in package.json.

- Moved dev tools (`serve.js`, `dev-serve.js`, `watcher.js`) into their own `tools/dev` folder.

- Added explicit chokidar devDependency (sass & live-server transitive).

## 1.2.0

- Fixed `npm run dev` command. Added middleware to reload nested routes.

- Improved `data-optional` tag:
    - Can now specify which attribute to check with `data-optional="attrName"` (`src`, `href`, ...)                           
    - Now works for `img`, `input`, etc

- Event Bus : 
    - Tracks both event name + callback.                           
    - cleanupEventListeners now works correctly.                           
    - New property: `once`. `once` subscriptions automatically remove themselves after first call.

- HTTP client : 
    - Optional request / response interceptors.                           
    - Full timeout / abort controller support preserved.                           
    - onDestroy now clears interceptors to prevent memory leaks.

- Improved builder

    - Implemented `esbuild` & `html-minifier-terser`.                                 
    - Added flags `--bundle` (for production-ready build. *`npm run build --bundle` is equivalent to `npm run build:prod`)* and `--log` (verbose output). **Doesn't work with yarn or bun**.                                
    - Commands: `npm run build`, `npm run build:prod`,  `npm run serve:only`, `npm run serve`, `npm run dev`.                            

  *Note: `--prod` or `--production` will set NODE_ENV to production, and have the same effect as `--bundle`.* `const isProd = process.env.npm_config_bundle || process.env.NODE_ENV === 'production';`

- Improved deployment tools Dockerfile (nginx conf + gzip)

- stylin-nutin (generator)
    - When generating a component, prompts (boolean) to generate a `_component-name.scss` file in `styles/components` (forwarded by `styles/components/_index.scss`).

## 1.1.0

- Added index access in CatalogConfig. Use with `config.index`.
```typescript
interface CatalogItemBase {
  index: number;
}
type CatalogItemObject<T extends object> = T & CatalogItemBase;
interface CatalogItemPrimitive extends CatalogItemBase {
  value: string | number | boolean | null | undefined;
}

// type safety
type CatalogItemConfig<T = any> =
  T extends object ? CatalogItemObject<T> : CatalogItemPrimitive;
```

**Notes:** *Primitive data arrays (string, number, etc) needs to be accessed with `config.value`.*

## 1.0.2

- Partially fixed `npm run dev` script when using internal templates. *Page still needs to be reload manually from time to time.*

## 1.0.1

- Fixed typo issue when using i18n feature
