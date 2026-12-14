# Working on this project

This project was generated with Nutin 3.3.0.

## Architecture

```
src/
  app/            application code (components, services)
  assets/         images, fonts, … — copied as they are into dist/src/assets
  core/           Nutin framework internals — see "Nutin" section before editing
  styles/         project-level Sass
  index.html      the demo host page, served by dev/serve (not shipped: only widget.js is, and widget.shadow.js with both modes)
public/           copied as it is to the root of dist/src (favicon, robots.txt, .well-known/, …)
tools/            builder, dev server, generator, testin-nutin runner, docker (optional)
nutin.config.js   build/feature config — see below
.nutin-meta.json  Nutin version, package manager, enabled features (source of truth for what's installed)
```

## Conventions

- Favor small, composable components.
- This is a widget: custom elements that other sites embed with one script. No router, views, i18n or SEO. `src/app/widgets.ts` maps each tag to its root component; build each element from its child components. See "Widget".
- Import framework code from the `core/index.js` barrel — do not deep-import into `core/`. App elements have no barrels: import them by file path.
- Framework types (`Nutin.ComponentConfig`, `Nutin.ComponentOptions`, `Nutin.CatalogConfig`, `Nutin.Template`, `Nutin.RequestConfig`, …) live in the global `Nutin` namespace declared in `core/internals.d.ts` — use them without importing. App events extend it in `src/app/globals.d.ts` (`declare namespace Nutin { interface AppEventMap { … } }`).
- `src/app/` layout is free; `components/`, `services/` is the default suggestion.
- Conditionals and lists in templates, one style everywhere:
  - A block of markup shown, hidden, or picked from several: `nutinIf(cond, () => html\`…\`)`, with `.nutinElse(() => …)` for the other branch. Chains nest: `nutinIf(a, …).nutinElse(() => nutinIf(b, …).nutinElse(…))`. Pass every branch as a thunk (only the branch taken is built), and give a strict boolean (`!!note.name`, `pending !== null`, `list.length > 0`). Write `nutinIf(!x, …)`, not `x ? '' : html\`…\``.
  - Attribute values, class modifiers, text, tag-position toggles (`${checked ? raw('checked') : ''}`) and `data-component` selectors stay ternaries.
  - Lists of plain markup: `.map((item) => html\`…\`)`. Use `nutinFor(items, …).nutinElse(…)` only for a list that can be empty and shows an empty state (never an `<option>` or a radio, which would be a pickable value). Lists of items with their own behaviour or s
tate are catalogs.
  - Import `nutinIf`/`nutinFor` in the component's `.ts` with `// @ts-ignore : function used in HTML template`, as `raw` is.
- One file ships: `dist/src/widget.js`, a classic script (IIFE) with the styles inside (with `widget.encapsulation: ['light', 'shadow']`, `widget.shadow.js` too: one per mode). A dynamic `import()` is bundled in, not split into a chunk. It keeps its name in prod builds (host pages link to it): version it in the URL (`/v1/widget.js`).

## Commands

- Serve: `npm run serve` (build + serve), `npm run serve:prod` (prod build + serve), `npm run serve:only` (no rebuild), `npm run dev` (watch mode, reloads the page after each rebuild). Port defaults to 9090; override with `-- --port <n>` or `PORT=<n>`.
- Build: `npm run build` (dev) or `npm run build:prod` (production). Opt-in dependencies (Tailwind, `markdown`) are installed after a prompt in an interactive terminal (`-- -y` skips it). Outside one, a dev build installs them only with `-- -y` (or `NUTIN_ASSUME_YES`), and a prod build never does: install them first (CI, Docker).
- Type check only: `npm run typecheck` (`tsc --noEmit` on the merged templates; `dist/` is left as it is). Use it in CI instead of a plain `tsc --noEmit`, which reports every template-only `data-event` handler as unused.
- Release check: `npm run validate:widget` checks the prod build (no source maps, sources or dev build in `dist/src`), prints `widget.js`'s size (failing above `widget.budget` when set) and the `<script>` snippet for a host page, for `widget.shadow.js` too with both modes (`-- --url <URL>`: `widget.js`'s, `widget.shadow.js` is next to it; `--sri` adds an integrity hash, only for a URL whose file never changes, like `/v1.2.0/widget.js`).
- Generate: `npm run generate ELEMENT ELEMENT_NAME` (`ELEMENT` = `component`/`service`; `ELEMENT_NAME` may be a nested path, generated in `src/app/<path>/`; fails if that folder already exists and isn't empty; `--dry-run` lists the files without writing them).
- Test: `npm run testin-nutin` (build + run), `npm run testin-nutin:only` (no rebuild: it warns when sources changed after the last successful build, e.g. after a failed one), `npm run testin-nutin:watch`, `npm run testin-nutin:coverage`, `npm run testin-nutin:verbose`.
- Update Nutin: `nutin-update` refuses to run unless the project is committed (no changes, no untracked files; `--allow-dirty` skips the check). Files edited here that also changed upstream are merged three-way; overlapping edits get `diff3` conflict markers, and the project won't build, nor will `nutin-update` run again, until they're resolved (listed in `.nutin-meta.json`'s `unmergedFiles` and `NUTIN-UPDATE-REPORT.md`).

## Widget

- **Elements:** `src/app/widgets.ts` exports `defineWidgets({ 'nutin-configurator': entry, ... })`. Each key is a tag: lowercase, with a hyphen, unique, not a name HTML reserves (`font-face`…); start them with the project's name, so they can't clash with the host page's elements. The build reads the tags from the source: write each one as a quoted key of that object, not a computed key (`[TAG]:`) or a spread (`...more`), which fail the build. A regex literal holding a quote (`/'/`) inside a `defineWidgets()` value confuses that reading: move it to a constant outside the call.
- **Entries:** `{ component, attributes: { accountId: 'string', count: 'number', open: 'boolean', data: 'json' } }`, or a bare component class for an element without attributes. Each key's attribute is its kebab-case form (`accountId` ↔ `account-id`). Parsing: `'boolean'` is present and not `"false"`, a bad number or JSON and a missing attribute are `undefined`. The root's config type is `Nutin.WidgetConfig<typeof attributes>`.
- **Roots:** an element with attributes needs a `WidgetComponent` root (from core): `defineWidgets()`'s types refuse a plain `Component` there. When the host changes attributes, the shell calls its `onConfigChanged(config, changed)` once per microtask, with the whole parsed config and the keys that changed; by default it takes the config and re-renders: override it to patch instead. An element without attributes takes any component class, constructed with its mount target only.
- **Lifecycle:** each connected element mounts its root inside itself and dispatches `ready` after the first render. A move (`moveBefore()`, or a remove and an insert in the same task) keeps the instance; a removal destroys its components; added back, it renders afresh.
- **Errors** become an `error` event on the element (`event.detail.error`, doesn't bubble), never an exception on the host page: from the root's constructor, first render and `onConfigChanged()`, and afterwards from components' `data-event` handlers (one that throws, or whose promise rejects), the re-renders they trigger, and `listen()`/`listenToRenderEvents()` callbacks; each on the element its component is in. Out of the shell's reach: your own promise chains (catch them, or `await` them in an `async` handler), timers, and listeners a service subscribes itself (`AppEventBus.subscribe`: logged in development only).
- **Events out:** components dispatch their own on their element: `this.element.dispatchEvent(new CustomEvent('checkout', { bubbles: true, composed: true, detail: { total } }))`. `composed` lets it out of a shadow root. The host listens on the element.
- **Services are shared** by every element on the page (one script, one instance each): per-element state belongs in components.
- **Styles (light DOM, the default):** each stylesheet, a component's too, is compiled under the tags (`nutin-configurator .card`, `:is(a-b, c-d) .card` with several), after a reset: `all: initial` on the element, and the host's rules on bare elements (`*`, `div`, `button`) reverted inside it. The build fails on CSS that would reach the host page or never apply: selectors outside the tags, `html`/`body`/`:root`/`:host` rules, `@keyframes`/`@font-face`/`@property`/`@counter-style` names that don't start with a tag, `@import`, root-relative `url('/…')`. Host rules with an `#id`, more specific classes and `!important` still get in: prefix class names with the tag (`nutin-configurator__title`; `generate component` writes a root class that way, `--class-prefix <name>` picks another prefix) and set the properties that matter.
  - Relative `url()`s resolve against `widget.js`'s folder; in code, `assetUrl('assets/logo.svg')` (from core). `rem` follows the host page's root font size.
  - Theming: the reset reads `--nutin-configurator-font`/`--nutin-configurator-color` for every element, and `--<tag>-font`/`--<tag>-color` for one, before them. Add your own custom properties the same way for host pages.
  - Tailwind (`tailwind: true`): `src/styles/tailwind.css` imports utilities prefixed `tw:`, with no preflight and no `layer()`; its `animate-*` keyframes fail the build.
- **`nutin.config.js` `widget` block:**
  - `globalName` (`false` by default): `window.<name>.mount(tag, parent, config)` appends the element inside `parent` with that config object as it is (no attributes), and returns `{ element, update(config), unmount() }`. `update()` merges into the config and goes through `onConfigChanged()`. After `mount()`, the first `ready`/`error` waits a microtask, for listeners added to `handle.element`.
  - `reset` (`true` by default): `false` drops the reset, so the host page's fonts and styles apply (islands on your own site). The styles stay under the tags.
  - `encapsulation` (`'light'` by default): `'shadow'` renders each element in an open shadow root. Styles are compiled as written, with no leak check; every root adopts one shared stylesheet; the page gets the elements' reset and the `@font-face`/`@property` rules a shadow root ignores. Events need `composed: true` to get out; host pages style marked parts with `::part()`. `['light', 'shadow']` builds both: `widget.js` (light DOM) and `widget.shadow.js` (shadow roots), next to each other, so they share `assets/`; each is the file a build in that one mode writes, and the host page picks one. The styles then follow the light-DOM rules, which are checked first: no `:host`, `html` or `body` rules, no Tailwind preflight. Theme through custom properties: `::part()` reaches only the shadow file's elements, so it can't be the only way to style something.
  - `budget` (`false` by default): `{ min?, gzip?, brotli? }` in bytes, for the JS only, or with `include: ['css', 'assets']`: `validate:widget` fails above it.
- **The host page's CSP:** `script-src` allows the widget's origin, or the host gives the script tag a nonce (with `'strict-dynamic'`): the widget creates no scripts, so that tag is all it needs. No `style-src 'unsafe-inline'`: the styles go into a constructed stylesheet, or a `<style>` with the script tag's `nonce` where those are missing. With `require-trusted-types-for 'script'`, `trusted-types nutin-configurator` (the policy core parses HTML through, `trustedTypes: true`). `font-src`, `img-src`, `connect-src` for what it loads from its origin.
- **Loaded twice** (two script tags, two versions, or `widget.js` and `widget.shadow.js`): the first one wins, for the elements, the styles and the global.
- **Develop and ship:** `src/index.html` is a host page for `dev`/`serve`, with the elements, attributes and listeners a real host would use; it isn't shipped. With both modes, `?shadow` in the demo page's URL loads `widget.shadow.js`. `npm run build:prod` writes `dist/src/widget.js` (and `widget.shadow.js`), then `npm run validate:widget`. With `nutin-add docker`, the image serves `widget.js` (`widget.shadow.js`) and `assets/` with CORS, and a plain 404 for anything else.
- **Tests:** custom elements are per window, and a test file's imports run in another: define the elements in `beforeAll()`, `registerWidgets(widgets)` (`#root/dist/src/core/widget/widget.js`, with `widgets` from `#root/dist/src/app/widgets.js`).

## Base classes

```
Service<T>          — app-wide singleton (event bus, http client, pipe registry, app-specific services)
BaseComponent<T>     — render/destroy engine, data-* parsing, children
└── Component        — reusable UI; config/props + data-bind
```

- `render()`: `onBeforeRender()` → sanitize the template and insert the resulting nodes (`SecurityHelper.sanitizeToFragment()`, never assigned to `innerHTML`) → mount children (`data-component`/`data-catalog`) → parse `data-i18n`/`data-pipe` → bind `data-event` listeners → `onAfterRender()`. Runs in full on every `render()` call — no virtual DOM/diffing; only children with `keep`/`keepBy` are kept (see "Children components"). For many updates per second (animation frames, game loops, live data), don't call `render()`: give the component a public method that patches its own `this.element` (e.g. `paint(state)`) and call it from the loop, instead of writing into its DOM from outside. For panels fed by the same loop, have the method compare against the last value and only touch the DOM when it changed.
- A re-render replaces the component's own nodes, which loses focus, a screen reader's position, `<details>` state and CSS transitions, and a replaced `aria-live` region may not announce. For a value that changes often (progress, counters, live-region messages, validation text), update the existing node in the handler (`this.element.querySelector(...)` + `textContent`/`setAttribute`) instead of calling `render()`. Values set this way are not escaped by `html`: use `textContent`, never `innerHTML`, and don't set URL attributes from data.
- Across a parent's re-render, focus only survives inside kept children (see "Children components"): the component's own controls are new elements. When a render must happen while one of them has focus (a toggle, a save button), mark the controls with an attribute (`data-focus="save"`), read the focused one's value before `render()` (`document.activeElement?.closest('[data-focus]')?.getAttribute('data-focus')`), and focus the matching new element right after. Fall back to the next one when it's gone or disabled.
- `destroy()`: unbinds events, unsubscribes bus listeners, destroys children, removes the element. A second call does nothing. After it, `render()` and `listen()` are ignored (with a warning in development), so a late render can't compose children nothing would destroy. Check `this.isDestroyed` after an `await` (or in a timer or `window` callback) before using the result.
- `Service`: direct `new` throws — always use `MyService.getInstance()` (or the exported const). Auto-binds all methods to the instance. `registerCleanup(fn)` callbacks run on `dispose()`, `MyService.destroy()` and `Service.destroyAll()` (tests, SSR) — nothing is torn down on page unload.
- Overridable hooks (all no-op by default): `onBeforeRender`, `onAfterRender`, `onBeforeDestroy`, `onAfterDestroy`, `onKept`, `generateTemplate()`, `registerChildren()`. Mark each override with `override` (`noImplicitOverride` is on). `Component` itself uses `onBeforeRender` (applies `props.className`/`props.style`) and `onAfterRender` (fills `data-bind` fields): call `super.onBeforeRender()`/`super.onAfterRender()` when overriding them.

## Children components

- Override `registerChildren(): Nutin.ComponentConfig[]` to declare children — matched against `[data-component="selector"]` elements in the rendered template. ComponentConfig: `{ selector: 'my-selector', factory: (el) => new MyComponent(el, {...} ), keep?: string | number }`.
- The placeholder element is **replaced** by the child's root, and its attributes are copied onto it (`class` merged, `data-component` dropped). So the parent's placeholder decides where the child sits: `<div class="card__footer" data-component="actions">` gives the child's root `card__footer`. The selector may be interpolated (`data-component="${config.editing ? 'editor' : 'preview'}"`) instead of an `if` around two placeholders: `registerChildren()` lists both, and only the one in the template mounts. For a child that sits inline (e.g. in a flex row of buttons), give it `tagName: 'span'` and `display: contents` on its root, so its own root adds no box.
- Children are destroyed and recreated on every parent render unless they have a `keep` value: with the same value on the next render, the child is kept as-is (factory not called, not re-rendered, DOM state preserved) and only its `onKept()` hook runs. Put in `keep` whatever should force a recreate. A kept child keeps its focus, text selection and scroll; a recreated one loses them, so a parent re-render takes focus away from an input or button in any child (or catalog item) that isn't kept.
- A child's `config` is `protected` and a kept child isn't re-rendered, so there is no built-in way to hand it new data. Either put that data in `keep` (a changed value recreates the child with the new data), or keep the instance from the factory (`factory: (el) => (this.panel = new PanelComponent(el, data))` — not called again while the child is kept) and call a public method you add to the child (`update(data)` that patches its DOM, or stores the data and calls `this.render()`), or look the instance up with `getChildComponents()` (below). Don't `querySelector` into a child's DOM from the parent.
- For a display list whose interactions the parent handles (links, nav, tags, `<option>`s, table rows), write the markup in the template with `nutinFor` instead (see "Security"): no child components, no wrappers. Use a catalog when an item has its own behaviour or state (inputs, toggles, async work) or must survive a parent re-render (`keepBy`).
- For repeated child components, use the inherited `createCatalogComponents({ items, elementName, selector, component })` inside `registerChildren()` instead of hand-writing one entry per item — targets `[data-catalog="selector"]`. `items` is an array: `Array.from(set)` / `[...map.values()]` for other iterables (dev warns otherwise). Add `keepBy: (item, index) => id` to keep items whose id is unchanged and whose item is shallow-equal; without it the catalog is rebuilt every render. The catalog's `props`/`defaults` are compared shallowly too: a value that's a new object or function on every render (an inline arrow callback, a `{ ... }` literal, a `.bind()`) recreates every item each time. Create those once (a class field, a cache per combination) and pass the same references. The same goes for `component`: a class defined inside `registerChildren()` is new on every render, so nothing is kept. A changed item is recreated, so catalog items always get fresh data.
- Catalog DOM shape: the container's content is replaced by one wrapper per item (`elementTag`, default `div`, with `data-index`), holding the item component's root element (its `tagName`, default `div`), holding the template. This extra level breaks `<dl>`/`<dt>`/`<dd>`, `<ul>`/`<li>`, table and CSS grid/flex layouts that expect the item markup as direct children: set `elementTag` (e.g. `li` in a `<ul>`) and the component's `tagName`, or give the wrapper/root `display: contents` (or use `subgrid`). `nutinFor` adds no wrappers: its items are exactly the markup written. A `data-component` placeholder inside `nutinFor` items mounts one child per item, all from the same factory; a `keep` on it is matched by position, so reordering the list hands a kept child to another item (use a catalog's `keepBy` for per-item identity).

- To call a public method on children without keeping references (patch one catalog item, read state the items own such as unsaved input, focus or scroll to one), look them up (`import { getChildComponents, getCatalogComponents } from` core):
  - `getChildComponents(this, PanelComponent)`: the children that are instances of that class (subclasses included), typed from it, in DOM order: several for a placeholder repeated in `nutinFor` items, and catalog items of that class too. To tell apart two placeholders of the same class, match an attribute set on the placeholder, which is copied onto the child's root: `.find(panel => panel.getElement().matches('.sidebar'))`. Define the class once (module level): one defined inside `registerChildren()` is a new class on every render and never matches.
  - `getCatalogComponents<TaskCardComponent>(this, 'tasks')` (the type is an unchecked cast, like a single child kept from its factory): the items of the `[data-catalog="tasks"]` catalog, in DOM order. With one container, `[i]` is `items[i]`; several containers with the same selector come one after the other. One item by id: `getCatalogComponents(this, 'tasks')[this.tasks.findIndex(task => task.id === id)]` (`-1` gives `undefined`). With `keepBy`, a kept item's own `config.index` is the index it was created with: map back to the data by position, never by `config.index`.
  - Both skip the children of nested components, and read the DOM on each call: call them where needed (`onAfterRender()`, a `data-event` handler, a public method) instead of keeping the result. After a re-render, a recreated child is a new instance and the old one has `isDestroyed`. In `onBeforeRender()` they return the previous render's children; from a child's constructor or render (during the parent's compose), only part of them.
  - Use them for transient work: patches, reads, focus. Data changes still go through `items` + `render()`: a patch the parent's data doesn't hold is lost when that item is recreated.

## `data-*` attributes

| Attribute | Purpose |
|---|---|
| `data-event="event:handler[:args]"` | Declarative event binding, see below. |
| `data-pipe="name[:args]\|name2..."` | Pipes value/text through registered pipes, chainable with `\|`. |
| `data-pipe-source="..."` | Overrides the raw value fed into `data-pipe`. |
| `data-optional` | Removes the element post-render if it ends up empty *after hydration* (tag-specific check: `src`/`value`/`textContent`): text from `data-i18n`/`data-pipe`, an `<input>`'s value, an `<img>` whose `src` ends up empty. For a decision made from data before render (either/or markup, a flag, which child placeholder to render), use `nutinIf`. |
| `data-optional="${x}"` | Also removes the element when `x` is `null`/`undefined` (or a whitespace-only string), whatever its content; otherwise (`''` included) the empty check above applies. |
| `data-component="selector"` | Child component mount point, from `registerChildren()`. |
| `data-catalog="selector"` | Repeated-children mount point, from `createCatalogComponents()`. |
| `data-bind="propKey"` | `Component`-only two-way field binding; read back with `getValues()`. Reads/writes `.value` on `<input>`/`<textarea>` only, `textContent` on anything else: don't put it on a `<select>` (filling it would wipe the options). |

## DOM events binding

Handlers are (re-)bound on every `render()`, not at build time. Always use methods prefixed with underscore, declared `protected`, not `private`: the editor doesn't see the template's references, and `noUnusedLocals` flags only unused private members:

```html
<div data-event="event:_myFunction:@value,@id">
```
```ts
protected _myFunction(value: string, id: string) { doStuff(value, id) }
```

The build type-checks each handler name written in a template against the class: a missing one fails `tsc` at the template line, and the build counts handlers as used for `noUnusedLocals` (on in this project, with `noUnusedParameters`, `noImplicitOverride`, `noImplicitReturns` and `noFallthroughCasesInSwitch`: mark hook overrides with `override`, and prefix a parameter you deliberately don't read with `_`). Names built with `${}` aren't checked. At runtime, a missing handler binds nothing and logs a `console.warn` in development.

One `data-event` per element, with one `event:handler`. To listen to several events on the same element (e.g. `pointerdown`/`pointerup`/`pointercancel`), or on `window`/`document`, add the listeners in `onAfterRender()` and push each `[target, eventName, listener]` onto `this.eventListeners`: they are then removed on the next render and on `destroy()`.

Tokens:
- Element: `@id`, `@class`, `@name`, `@tag`, `@value`, `@checked`, `@selected`, `@textContent`, `@innerText`, `@html`, `@attr:name`, `@dataset:key`.
- Event: `@event`, `@target`, `@x`/`@y` (`clientX`/`clientY`), `@key`, `@code`.
- String/number literals (quoted literals may contain commas).

`@value` reads `<input>`/`<textarea>`/`<select>` (and `innerText` of a `contenteditable` element). Custom tokens: `TokenHelper.registerCustomToken('@name', (el, event) => …)` / `registerPrefixedToken('@prefix:', (suffix, el) => …)` (global, from core). Token values are raw (not HTML-escaped): escaping happens when they are rendered through an `html` template.

Only defaults that leave the page are cancelled: link clicks (`<a href>`, unless modified, e.g. ctrl+click), form `submit` and submit-button clicks inside a form. Other events keep their default (typing, checking a box); take `@event` and call `preventDefault()` yourself if needed. A component only binds its own `data-event`/`data-bind`/`data-i18n` elements, not those inside nested child components.

## Core services

- `AppEventBus` — `subscribe`/`once`/`emit`/`off`. Declare app events in `src/app/globals.d.ts`'s `Nutin.AppEventMap`: `emit()` requires the declared payload, and an event declared `undefined` takes none. Inside a component, prefer `this.listen(event, cb)` (auto-unsubscribes on `destroy()`) or `this.listenToRenderEvents([event1, event2, ...])` (re-runs `this.render()` whenever any of the given events fire) over calling the bus directly. Typed facade — each `on*` subscriber returns a closure you call directly to unsubscribe (`const off = Lifecycle.onAfterRender(cb); ...; off();`), no need to keep the original callback reference around for `off()`:
  - `Lifecycle` — `beforeRender`/`afterRender`/`beforeDestroy`/`afterDestroy`, each with its `on*` subscriber.
- `AppHttpClient` — `get<T>(endpoint, config?)`, `delete<T>(endpoint, config?)`, `post/put/patch<T>(endpoint, data?, config?)`; non-OK responses throw `HttpError` (from core).
  - `config` (`Nutin.RequestConfig`): `queryParams` (`{ page: 2, tag: ['a', 'b'] }` → `?page=2&tag=a&tag=b`; `null`/`undefined` values are left out; build URLs this way rather than by concatenating a query string), `headers`, `timeout` (ms), `signal`, and `credentials`/`cache`/`referrerPolicy`/`redirect`, passed to `fetch` as-is.
  - For an API with its own base URL or headers, subclass it: `class ApiClient extends HttpClient` (constructor `(baseUrl, defaultHeaders, { trustedAPIs })`), used through `ApiClient.getInstance(…)`. Relative endpoints resolve against the page origin, or against the base URL, which rejects endpoints leaving it. Build paths from values with ``path`/users/${id}` `` (encoded `/` and `\` in paths are rejected unless the API is in the `trustedAPIs` option).
  - A followed redirect that ends outside the base URL (or the requested origin) throws. Custom headers (e.g. `X-Api-Key`, unlike `Authorization`) are forwarded on cross-origin redirects: pass `redirect: 'error'` to APIs using them.
  - FormData/Blob/`URLSearchParams` bodies are sent as-is, and `Content-Type: application/json` is only set for JSON bodies. 204/205 and empty bodies → `undefined`; `application/json` and `+json` responses are parsed.
  - `addRequestInterceptor((url, options) => …)` / `addResponseInterceptor((response) => …)`: each response interceptor gets its own clone, so reading its body is safe. Both return a function that removes that interceptor: call it in `onBeforeDestroy()` when a component or view adds one, or it stays (the client is a singleton) and runs once more per instance.
- `AppPipeRegistry` — `register(name, fn)` / `apply(name, value, args)`; backs `data-pipe`.

## Styling

- Sass is the primary styling system; Tailwind is optional (`nutin.config.js`'s `tailwind` flag). It scans `src/app`, `src/index.html` and the `markdownSources` folders for class names: a class used anywhere else needs an `@source` in `src/styles/tailwind.css`.
- Naming convention: `.my-element__my-class`.
- How it's compiled (`tools/builder/core/styles/sass.js`): `src/styles/main.scss` first, then every non-partial `.scss` under `src/app/` compiled **on its own** and appended in directory-walk order. So:
  - Shared variables, mixins and functions go in a partial in a Sass load path (`builder.sass.paths`, default `src/styles/base/`, e.g. `@use "variables";`). Keep those partials CSS-free: each file that `@use`s one emits its CSS again.
  - Variables and `%placeholders` declared in a component's `.scss` aren't visible to other components' files, and `@extend` can't reach across them.
  - Partials (`_name.scss`) under `src/app/` are only compiled where they are `@use`d.
  - Between equal-specificity rules from different component files, which one wins depends on folder order: don't rely on it.

## Pipes

Built-in pipes (args in `data-pipe="name:arg1,arg2"`). A new app registers none: call `registerPipes()` in `src/app/widgets.ts` (before `defineWidgets()`) for all of them, or register only the ones used, e.g. `AppPipeRegistry.register('date', datePipe)`. Each one is exported from core as `<name>Pipe` (`datePipe`, `capitalizeAllPipe`…), and the bundle leaves out the ones never registered:

- `currency:currency,locale` (defaults `USD`, the page's language), `date:locale,format,time,pattern` (defaults the page's language, `long`), `number:decimals` (`toFixed`, default `0`). The page's language is `<html lang>` (set by i18n), else `en`; leave the locale empty to keep it (`date:,short`). `date` formats: `long`, `short`, `numeric`, `time`. `numeric` follows the locale's order (`10/28/2026` in `en-US`) unless a pattern gives it, with `YYYY`/`YY`/`MM`/`DD` and any separator (`date:,numeric,false,DD/MM/YYYY`).
- `uppercase`, `lowercase`, `capitalize`, `capitalizeAll`, `truncate:length,suffix` (defaults `50`, `...`)
- `default:fallback`, `json`

Add your own with `AppPipeRegistry.register(name, (value, ...args) => string)`; args arrive as strings. An app that never uses `AppPipeRegistry` (nor `registerPipes()`) has no `data-pipe` pass and `data-pipe` is ignored (dev builds warn).

## Configuration

### `nutin.config.js`

Central options/tools config (see the inline comments for details):
- `tailwind` — top-level feature toggle (utilities compiled under the tags, see "Widget").
- `trustedTypes` — on: core parses HTML through a Trusted Types policy named `nutin-configurator`.
- `widget.{globalName, reset, encapsulation, budget}` — mounting from script, the style reset, light DOM, shadow roots or both (two files), `validate:widget`'s size budget: see "Widget".
- `dockerPorts`, `markdownSources` — options of the `docker`/`markdown` features, only present once added with `nutin-add <feature>`.
- `builder.{sass.paths, esbuild}` — build pipeline behavior.
- `testinNutin.{includeFramework, includeTools, includeApp, isolate, setup, jsdomOptions}` — test discovery/environment (`isolate.files`: test files run each in their own worker and jsdom window, e.g. for custom elements; `isolate.loadTimeout`: seconds each may take to load; an array is the files alone; `setup`: optional, see "Testing").

## Security

Write every template with the `html` tag (`import { html, raw } from` core): `templateFn = (task) => html\`<li>${task.name}</li>\``. Every `${}` is HTML-escaped, whatever the data's source (input, HTTP, localStorage). Nested `html` results are inserted as-is, and arrays are inserted item by item (no `.join('')`). For lists of markup, use `nutinFor` (below), with events bound to the component's own handlers (`data-event="click:_pick:@dataset:id"`). For items with their own behaviour or state, or that must be kept across renders, use `createCatalogComponents()` (see "Children components"). Unquoted attribute values (`title=${x}`) are quoted automatically. A plain value in tag position (`<input ${x}>`) is filtered like `raw()` there: plain attributes stay, handlers, bindings and script URLs are dropped. Wrap HTML you want rendered in `raw()`: it's parsed in place at render (works inside `<svg>`/`<table>`) and loses Nutin's binding attributes (`data-event`, `data-component`, `data-catalog`, `data-bind`, `data-i18n`, `data-pipe*`). `trustedRaw()` keeps them, for markup you wrote yourself (e.g. compiled Markdown). An untagged template literal escapes nothing, and the build warns about each one containing `${}`.

For if/else in a template, use `nutinIf(condition, branch)` with an optional chained `.nutinElse(branch)` (`import { html, nutinIf } from` core): `${nutinIf(user.isAdmin, () => html\`<div data-component="admin"></div>\`).nutinElse(html\`<p>Read-only</p>\`)}`. A branch is anything a `${}` takes (a plain string, `html`, `raw()`, `trustedRaw()`) or a thunk returning one, and it behaves exactly as if written in place of the call: a plain string is escaped inside `html` but is markup when returned directly from `generateTemplate()`, `raw()` strips bindings and `trustedRaw()` keeps them. Only the branch taken is called, and the untaken one is never rendered, so its children never mount. The condition is a strict `boolean` (`count > 0`, not `count`, which would render `0` with `&&`); a non-boolean warns in development. For else-if, pass a thunk as the else: `.nutinElse(() => nutinIf(b, y).nutinElse(z))`. In a component whose template is a `.html` file, keep the `nutinIf` import in its code file even though the editor reports it as unused: the build merges the template in, and deleting the import fails `tsc` at the `.html` line.

For lists, use `nutinFor(items, (item, index) => template)` with the same optional `.nutinElse(branch)` for the empty state (`import { html, nutinFor } from` core): `${nutinFor(task.tags, (tag) => html\`<li>${tag}</li>\`).nutinElse(html\`<li>No tags</li>\`)}`. `items` is any iterable (array, `Set`, `Map` entries, generator, `NodeList`); `null`/`undefined` are empty, and anything else (an object, a number, a string) warns in development and renders nothing. Each item renders exactly as an element of an array in a `${}` would, also when `nutinFor` is returned directly from `generateTemplate()`: a plain string item is escaped. The items are rebuilt on every render, like the rest of the template. A `render` that returns `undefined` (a forgotten `return`) warns in development.

Every `render()` also sanitizes the template (`SecurityHelper.sanitizeToFragment()`) and inserts the resulting nodes directly — never re-parsed from a string. `trustLevel` (`'strict' | 'normal' | 'trusted'`, default `'normal'`) controls how much is stripped (`<script>`/`<style>`/`<link>`/`<base>`/`<meta>`/`<noscript>`, inline handlers, `srcdoc`, attributes whose value closes a raw-text element (`</style>`, `</noscript>`, …), `javascript:` URLs, `data:` frames and SVG `<animate>`/`<set>` targeting URL attributes from `normal` up; `<iframe>`/`<object>`/`<embed>` and all `data:` URLs under `strict` only). Don't interpolate data into `data-event` args or `style`: use `data-x="${v}"` + `@dataset:x`. URL attributes (`href`, `src`, `action`, …) whose interpolated value makes them a `javascript:` URL get `about:invalid#nutin-blocked` instead, at every trust level. It is a second layer for `raw()` content, not a substitute for `html`.

## Testing (testin-nutin)

Nutin's own hand-built test runner + jsdom - not Jest. Tests are plain JavaScript (`*.test.js` importing the compiled `#root/dist/...` output), so they aren't type-checked. `describe`/`it` (`test` is an alias of `it`), `beforeAll`/`beforeEach`/`afterEach`/`afterAll` (one of each per suite, no stacking - anywhere inside the `describe` statement, not top-level). `it.todo(name)` lists a pending test; `it.skip`/`describe.skip` skip, `it.only`/`describe.only` run only those tests (any `.only` skips the rest of the run, don't leave one in). All globals — no imports needed in test files.

- Matchers: `toBe`, `toEqual`, `toContain`, `toBeTruthy`/`toBeFalsy`, `toBeDefined`/`toBeUndefined`, `toBeInstanceOf`, `toHaveBeenCalled`/`toHaveBeenCalledWith`, `toBeLessThan`/`toBeGreaterThan`, `toThrow` — each has a `.not` counterpart.
- `spyOn(obj, 'method')` returns `.calls`/`.callCount`/`.lastCall`, `.andCallFake(fn)`/`.andReturn(v)`, `.restore()` — unlike mocks, calls pass through by default. Core helpers exported as namespaces (`SecurityHelper`, `TokenHelper`) are read-only modules and can't be spied on: spy on what they call (e.g. the DOM method) or check the effect.
- `tools/testin-nutin/mocks/` has ready-made `MockEventBus`/`MockHttpClient`.
- `useEventBus(bus)` (from `core/index.js`) routes every `subscribe`/`once`/`emit`/`off` made through `AppEventBus` to `bus`, e.g. a `MockEventBus`: components' `listen()`, the `Lifecycle` facade and app services alike. `useEventBus(null)` restores the real bus. A subscription stays on the bus it was made on: install it before mounting or initializing (`beforeEach`), restore it after destroying (`afterEach`).
- `useFakeTimers()`/`useRealTimers()`/`advanceTimersByTime(ms)`/`runAllTimers()` for time-dependent code; `flushPromises()` for pending promises.
- `silenceConsole(method | methods, fn)` runs `fn` with those `console` methods muted (sync or async). Use it in any test that triggers an expected warning/error.
- `$(selector)`/`$$(selector)` — `document.querySelector`/`querySelectorAll` (as an array).
- Test discovery/scope controlled by `nutin.config.js`'s `testinNutin.includeApp`/`includeFramework`.
- Optional `testinNutin.setup: 'src/app/testing/setup.js'` (or an array of paths from the project root; not in `nutin.config.js` by default) for setup shared by the app's own tests. Its top-level code runs once before the test files are imported (again in the worker of each isolated `src/app` file), in the same process as the framework tests. Its exported `beforeEach`/`afterEach` run around every `src/app` test only: setup `beforeEach`s in order, the suite's `beforeEach`, the test, the suite's `afterEach`, setup `afterEach`s in reverse; an `afterEach` runs only if its `beforeEach` was reached. A suite's `beforeAll`/`afterAll` run outside them (before the first, after the last): set up what a `beforeAll` needs in it, not in a setup `beforeEach`. Other exports are ignored. Use it instead of repeating the same hooks in every app test file.
- Tests run against the built `dist/src/index.html`, and the framework tests (`includeFramework`) mount into its `#app` element. An app without the router that has no `#app` keeps an empty `<div id="app"></div>` in `src/index.html` (not `hidden`: focus tests need it focusable), or sets `includeFramework: false`.

## Nutin

Nutin provides the project tooling, build pipeline and generated structure. Its source code lives in `src/core/`.

Tests are an important source of documentation. They describe expected behavior and should be consulted before modifying existing functionality.
Before changing existing functionality, inspect the corresponding tests.
When adding behavior, add or update tests.

When modifying Nutin `core/` files:

1. Explore the alternatives: is modifying Nutin core files the best approach long-term? Always ask for validation.
2. Check the corresponding Nutin documentation and tests.
3. Preserve existing conventions.
4. Inspect existing implementations before creating new abstractions.
5. Reuse existing utilities/helpers where appropriate.
6. Do not rewrite generated configuration unnecessarily.
7. Keep changes focused on the requested feature.
8. Run tests.

## Documentation

[Nutin Documentation](https://www.nutin.dev/docs)
