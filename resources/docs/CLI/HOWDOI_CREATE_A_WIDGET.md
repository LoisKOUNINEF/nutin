# How do I create a widget?

A widget is a Nutin app that runs on a page someone else owns: a booking form, a chat bubble, a pricing calculator, interactive islands on a server-rendered site. The host page adds one script and the widget's elements:

```html
<script src="https://cdn.example.com/my-widget/v1/widget.js" defer></script>
<my-widget name="Ada"></my-widget>
```

```bash
nutin-new my-widget --type widget
```

`--js-only` works too. The type is chosen when the project is created; it can't be added to an existing project.

## What you get

```text
src/
  app/
    widgets.ts            -- the elements: tag → root component and its attributes
    components/greet/     -- the starter's root component, GreetComponent
  core/widget/            -- the shell: the custom elements, their styles (updated by nutin-update, like the rest of core)
  index.html              -- the demo page: a host page, for dev and serve (and the release archive's example page)
tools/
  widget/                 -- validate:widget, package:widget
```

The starter element is named after the project: `my-widget`, or `shop-widget` for a project named `shop` (a custom element name needs a hyphen).

Compared with a web app:

- **No router, views, i18n or SEO.** Each element mounts its own root component. `generate` makes components and services. A component's template gets a root class under the starter tag (`my-widget__cart`), so the host page's classes never match it: see [Generator](../TOOLS/GENERATOR.md#widget-projects).
- **One file ships: `widget.js`,** with the styles inside. It keeps its name (no content hash), since host pages link to it.
- **Styles are scoped to the elements** at build time, and the build fails on CSS that would reach the host page (see [Styles](#styles)).
- **Trusted Types are on** (`trustedTypes: true`), with a policy named after the widget's tag.
- **`nutin-add markdown` is refused** (Markdown pages need the router). `nutin-add docker` works: see [Serve it](#serve-it).

## Elements and their root components

`src/app/widgets.ts` lists the elements:

```ts
import { defineWidgets } from '../core/index.js';
import { CartComponent, cartAttributes } from './components/cart/cart.component.js';
import { BadgeComponent } from './components/badge/badge.component.js';

export const widgets = defineWidgets({
  'shop-cart': { component: CartComponent, attributes: cartAttributes },
  'shop-badge': BadgeComponent,
});
```

- **Tags** are lowercase letters, digits, `_` and `-`, start with a letter, have a hyphen, and are unique: the build checks them. No `.`, though HTML allows it: the tag is also the styles' selector, where `shop.cart` would mean a class. Start them with your project's name, so they can't clash with the host page's own custom elements. Write each one as a quoted key of the `defineWidgets({…})` object, not a computed key (`[TAG]:`) or a spread: the build reads them from the source.
- **Attributes** map each config key to a type: `'string'`, `'number'`, `'boolean'` (present and not `"false"`) or `'json'`. A camelCase key is a kebab-case attribute (`accountId` ↔ `account-id`). A missing attribute, an invalid number or invalid JSON is `undefined`.

```ts
import { WidgetComponent, html } from '../../../core/index.js';

export const cartAttributes = { currency: 'string', limit: 'number' } as const;
type CartConfig = Nutin.WidgetConfig<typeof cartAttributes>; // { currency?: string; limit?: number }

export class CartComponent extends WidgetComponent<CartConfig> {
  constructor(mountTarget: HTMLElement, config: CartConfig) {
    super({ templateFn, mountTarget, config });
  }
}
```

**Which root component?**

- **An element with attributes needs a `WidgetComponent` root.** When the host changes an attribute, the shell calls its `onConfigChanged(config, changed)`, once per microtask however many attributes changed, with the whole parsed config and the keys that changed. The default takes the new config and re-renders; override it to patch instead. A plain `Component` can't take a new config (`config` is protected), so `defineWidgets()` refuses one for an element with attributes: the compiler reports it.
- **An element without attributes takes any component**, as a bare class (`'shop-badge': BadgeComponent`). It's constructed with its mount target only, and nothing ever changes its config.

`defineWidgets()` also checks that each component takes the config its attributes give. The keys of a component's config are all optional: the host may leave any attribute out.

The root renders *inside* the element (light DOM; with `encapsulation: 'shadow'`, in its [shadow root](#shadow-dom)). Below it, components are plain Nutin components: children, catalogs, services, the event bus.

**Several elements share the page's services.** Every element of the widget runs in the same bundle, so a service (and the event bus) is shared: adding to a cart from `<shop-product>` can update `<shop-cart>`. Two `<shop-cart>`s share it too: keep per-element state in the components, and page-wide state in services.

## On the host page

```html
<script src="https://cdn.example.com/my-widget/v1/widget.js" defer></script>
<my-widget name="Ada"></my-widget>
<script>
  const widget = document.querySelector('my-widget');
  widget.addEventListener('ready', () => { /* rendered */ });
  widget.addEventListener('error', (event) => console.warn(event.detail.error));
  widget.setAttribute('name', 'Grace'); // data in: attributes
</script>
```

- **Data in: attributes.** Set them in the markup or with `setAttribute()`, any time.
- **Data out: DOM events on the element.** The shell dispatches `ready` after an element's first render, and `error` when its constructor, first render or `onConfigChanged()` throws (`event.detail.error`), instead of throwing on the host page. So do errors from its components afterwards: a `data-event` handler that throws or whose promise rejects (an `async` one), the re-render it triggers, and a `listen()`/`listenToRenderEvents()` callback. Each one goes to the element its component is in. Neither bubbles. Your components dispatch their own, e.g. `this.element.dispatchEvent(new CustomEvent('checkout', { bubbles: true, composed: true, detail: { total } }))` (`composed` lets it out of a [shadow root](#shadow-dom), and changes nothing in light DOM).
- **`customElements.whenDefined('my-widget')`** resolves once the script has run.
- **The element follows the host page.** Moved elsewhere (`appendChild`, `moveBefore()`, a framework reordering nodes), it keeps its state. Removed, its components are destroyed. Added back, it renders afresh.
- **Loaded twice** (two script tags, two versions), the first one wins: the second defines nothing and adds no styles.
- **Which version runs?** `customElements.get('my-widget').version` is the `version` in `package.json` when `widget.js` was built, for the copy that defined the tag. See [Which version is installed](#which-version-is-installed).

### Mounting from script

For pages that create elements from code (an island on your own site, a single-page app), give the widget a global in `nutin.config.js`:

```js
widget: {
  globalName: 'MyWidget', // window.MyWidget (false, the default, defines none and ships no mount code)
  reset: true, // The style reset on each element (`true` by default)
  /*
    Any of { min, gzip, brotli }, in Bytes.
    Default counts JS only, include: ['css', 'assets'] to count more
   */
  budget: false,
  package: { files: ['README.md'] }, // The files package:widget adds to its zip (the default)
},
```

```js
const handle = MyWidget.mount('my-widget', document.querySelector('#slot'), { name: 'Ada', count: 3 });
handle.element.addEventListener('error', (event) => console.warn(event.detail.error));
handle.update({ count: 4 }); // merged into the config: onConfigChanged(config, ['count'])
handle.unmount();            // removes the element: its components are destroyed
```

- `mount(tag, parent, config)` appends a `<my-widget>` inside `parent` and renders it before returning. Its config is the object you pass, as it is: numbers stay numbers, objects stay objects, nothing is parsed from strings. A tag without attributes takes no config. The element's attributes are then ignored.
- `ready`, and an `error` from the first render, fire on `handle.element` once `mount()` has returned, so listeners added right after it get them. Later errors work as for markup.
- `update(config)` merges into the config (set a key to `undefined` to unset it). The keys whose value changes go to the root's `onConfigChanged(config, changed)`, once per microtask, as attribute changes do.
- Moves, removal and the styles work as for markup elements, and both kinds can share a page.
- The global name must be a JavaScript identifier. If one by that name already exists (the script loaded twice, or another script's), the first one is kept.

**The host page's CSP**, if it has one:

- `script-src` allows the widget's origin.
- No `style-src 'unsafe-inline'` needed: the styles go into a constructed stylesheet (`document.adoptedStyleSheets`). Where that's unavailable, the fallback `<style>` gets the script tag's `nonce`.
- With `require-trusted-types-for 'script'`, `trusted-types` lists the widget's policy name, its tag (`trusted-types my-widget`). Without it, that widget doesn't render, and the rest of the page is unaffected. A Nutin app with Trusted Types lists it in its own config: `trustedTypes: ['my-widget']`.
- `font-src`, `img-src` and `connect-src` allow the widget's origin if it loads fonts, images, or calls its API there.

## Styles

Style it as in any Nutin app: write SCSS `src/styles/main.scss` and each component's own `.scss`, or use Tailwind CSS (See [How do I use Tailwind CSS](https://nutin.dev/docs/options-and-features/use-tailwind-css). The build compiles each file under the widget's tags (`my-widget .card { … }`, or `:is(shop-cart, shop-badge) .card { … }` with several), so none of it reaches the host page.

It also starts the styles with a reset:

- On the element, `all: initial` stops what it would inherit from the host page (font, color, line-height, text-transform…): it starts from `16px/1.5 system-ui` and a dark grey, unless the host page sets the theme variables below. Custom properties still come through.
- Inside it, host rules on bare elements (`* {}`, `div {}`, `button {}`) are reverted to the browser's styles. They're as specific as the reset, and the widget's styles come after the host page's, so the widget wins that tie. Your own rules are more specific.

**`reset: false`** in `nutin.config.js`'s `widget` block drops both rules, for islands on your own site that should take its fonts and styles. Your styles are still compiled under the tags, and the build's leak check is unchanged.

**What still gets through:** host rules with an `#id` (`#main button`), more specific class selectors (`.entry-content p`) on properties your styles don't set, and `!important`. To be safe:

- **Prefix your class names with the tag** (`my-widget__title`, as the starter does): a host page's `.title {}` never matches them.
- **Set the properties that matter** on your elements, rather than relying on the browser's defaults.

**Theming:** the reset reads two custom properties per element, which cross it:

- `--my-widget-font` and `--my-widget-color`, named after the starter element's tag, theme every element of the widget;
- `--<tag>-font` and `--<tag>-color` theme one tag, before the shared ones: `--shop-badge-color` for `<shop-badge>`.

```css
:root { --my-widget-font: 15px/1.6 Inter, sans-serif; --my-widget-color: #222; }
shop-badge { --shop-badge-color: #a00; }
```

`font` takes the shorthand (size and family at least). Add your own the same way, for what the reset doesn't cover: `color: var(--my-widget-accent, #0a7)`, documented for host pages. With `reset: false` there's no reset, so these two aren't read.

**The build refuses** (it fails with the list):

- selectors outside the tags, and `html`, `body`, `:root` or `:host` rules under them, which never match inside an element;
- `@keyframes`, `@font-face` families, `@property` and `@counter-style` names that don't start with a tag: they're document-wide and would clash with the host page's;
- `@import`, and root-relative `url('/…')`, which would resolve against the host page.

**Assets and fonts:** write relative URLs (`url('assets/fonts/my-widget.woff2')`): they resolve against `widget.js`'s folder, wherever it's served from. In code, `assetUrl('assets/logo.svg')` (from core) does the same. Cross-origin fonts need the server's CORS headers (the Docker feature sends them).

**`rem` units follow the host page's root font size**, not the widget's. Use `px` or `em` where that matters.

### Shadow DOM

For hard isolation from the host page's styles, without an iframe, render each element in a shadow root:

```js
widget: {
  encapsulation: 'shadow', // 'light' (the default): the element's own children
},
```

- **Your styles are compiled as written**, not under the tags: nothing outside the shadow root can match, and the page's rules can't reach in. The leak check doesn't run (nothing can leak), and Tailwind's preflight is usable.
- **One stylesheet** is shared by every element's root (`shadowRoot.adoptedStyleSheets`), or, where constructable stylesheets are missing, a `<style>` per root with the script's `nonce`.
- **The page gets a small stylesheet too**: the reset on the elements themselves (as in light DOM: a rule on the element inside the shadow root would lose to the page's), and the rules a shadow root ignores, `@font-face` and `@property` (Tailwind's), which are document-wide anyway: name them after the widget, as in light DOM.
- **Events** cross the shadow boundary only with `composed: true`: the starter's `greet` sets it. The shell's `ready` and `error` are dispatched on the element itself.
- **Theming:** custom properties (the [theme variables](#styles) included) are inherited into the root. To let host pages style specific parts, add `part="title"` to them: the page targets `my-widget::part(title)`.
- The root is open (`element.shadowRoot`), for tests and devtools.
- **What still gets through:** the page's `!important` rules on the element itself, and the properties it inherits from its parents where the reset is off (`reset: false`).

### Both modes

To let each host page choose, build both from one project:

```js
widget: {
  encapsulation: ['light', 'shadow'],
},
```

`build:prod` then writes `dist/src/widget.js` (light DOM) and `dist/src/widget.shadow.js` (shadow roots), next to each other, so both resolve the same `assets/`. Each file is byte for byte the one a build in that single mode writes. A host page picks one by the file it loads:

```html
<script src="https://cdn.example.com/my-widget/v1.2.0/widget.js" defer></script>        <!-- light DOM -->
<script src="https://cdn.example.com/my-widget/v1.2.0/widget.shadow.js" defer></script> <!-- shadow roots -->
```

Write the widget for both:

- **The light-DOM rules apply to the styles**, for both files: the build checks the light-DOM compile first. No `:host`, `html`, `body` or `:root` rules, and no Tailwind preflight. Prefix class names, `@keyframes`, `@font-face` families and `@property` names with the tag.
- **Events** use `bubbles: true, composed: true`, so they reach the host page from a shadow root too.
- **Theming** goes through custom properties. `::part()` only reaches the shadow file's elements: offer it as an extra, never as the only way to style something.
- `rem` follows the host page's root font size in both.

Both files define the same elements, with the same Trusted Types policy, theme variables, class prefix and `globalName`. A page that loads both gets the elements of whichever runs first, like a script loaded twice.

### Tailwind CSS

Set `tailwind: true`: `src/styles/tailwind.css` is ready for a widget, and its output is compiled under the tags like the SCSS.

- Utilities are prefixed (`tw:flex`, `tw:p-2`), so the host page's own classes never match them.
- Theme values are inlined into the utilities (`theme(inline)`): Tailwind's theme variables would sit on `:root`, outside the elements.
- No preflight: it targets the host page's `html` and `body`. The build warns if you add it back.
- No `layer()`: a layered rule loses to the reset, which isn't layered.
- Tailwind's `animate-*` keyframes (`spin`, `ping`…) are document-wide: the build refuses them. Define your own in `@theme`, named after the widget.

## Develop, build and test

```bash
npm run dev          # the demo page, rebuilt and reloaded on each change
npm run build:prod   # dist/src/widget.js (the styles inside it), its .gz/.br copies and the assets
npm run validate:widget -- --url https://cdn.example.com/my-widget/v1.2.0/widget.js --sri
npm run package:widget  # the release archive for your customers: see below
```

`src/index.html` is a host page for development: put your elements on it, with the attributes and listeners a real host would use. It's served by `dev`/`serve`, isn't part of `widget.js`, and is the example page in the [release archive](#release-archive). With [both modes](#both-modes), every build writes both files: the page loads `widget.js`, and `widget.shadow.js` with `?shadow` in its URL (`http://localhost:9090/?shadow`).

`validate:widget` checks the production build (no source maps or sources in `dist/src`, not a dev build), prints `widget.js`'s size, and the snippet for a host page:

- `--url <where widget.js is served>`: the snippet's URL (an absolute `http(s)` URL; `--url=<url>` works too);
- `--sri`: adds an `integrity` hash and `crossorigin` (SRI). Only for a URL whose file never changes once published (`/v1.2.0/`, `@1.2.3`, a content hash in the name): at a stable URL each deploy changes the file, and a pasted hash would then block it. Nothing guesses this from the URL for you (`/sites/42/` may be a tenant, not a version): without `--sri`, a URL that looks versioned gets a hint.

With both modes, it does the same for `widget.shadow.js`: its size, and its snippet at the URL next to `--url`'s (`…/v1.2.0/widget.shadow.js`), with its own hash. Each build records its modes (`dist/.widget-modes.json`): after a change of `widget.encapsulation`, `validate:widget` asks for a new build rather than check the old one.

**A size budget:** set `widget.budget` in `nutin.config.js`, in bytes, with any of `min`, `gzip` and `brotli`: `budget: { gzip: 10240 }`. `validate:widget` then fails naming each size over its budget and by how much, and otherwise prints what's left. With both modes, each file is checked against it (the shadow-DOM one is usually a little bigger). `false`, the default, sets no limit: your code grows by design. Run it in CI to catch a dependency that doubles the widget.

By default the budget counts the JS only: `widget.js` without the CSS bundled into it (`validate:widget` prints the split). `include` counts more:

- `'css'`: all of `widget.js`, its CSS included;
- `'assets'`: the files in `dist/src/assets/`, each compressed only where that shrinks it (an SVG does; a `.woff2` or a `.png` counts at its own size).

```js
budget: { gzip: 12288, include: ['css', 'assets'] },
```

The split reads `dist/.widget.css`, which the build writes next to `dist/src` (never served). Without it (a build from before), the budget counts all of `widget.js`.

**Tests:** components test as in any Nutin app. To test an element itself, define it in the test's window (custom elements are per window), in `beforeAll()`:

```js
import { registerWidgets } from '#root/dist/src/core/widget/widget.js';
import { widgets } from '#root/dist/src/app/widgets.js';

beforeAll(() => registerWidgets(widgets));
```

## Release archive

When customers host the widget themselves or bundle it into their app, give them a zip:

```bash
npm run package:widget
```

It makes a production build, checks it like `validate:widget` (and fails the same way), then writes `dist/<name>-<version>.zip` and `dist/<name>-<version>.zip.sha256` (the `sha256sum` format). The name, without its scope, and the version (semver) come from `package.json`. Everything is under one `<name>-<version>/` folder:

- `dist/src`, without its `.gz`/`.br` copies: `widget.js` (and `widget.shadow.js` with [both modes](#both-modes)), `assets/`, the demo page `index.html` as the example page, and `public/`'s files;
- `manifest.json`: the tags, each bundle's sizes (as the budget measures them), its `integrity` hash and its snippet (with a relative `src`: the hash covers the file, so it stays valid wherever the customer serves it), and the Trusted Types policy names their CSP lists (`trustedTypesPolicies`): the widget's, then those of `trustedTypes` in `nutin.config.js` when it's an array (a library's that the widget bundles);
- the files listed in `widget.package.files`, from the project's root, at the same path.

```js
widget: {
  package: { files: ['README.md', 'LICENSE', 'docs/EULA.md'] }, // Default: ['README.md']
},
```

A listed file that doesn't exist fails the command: a license is never left out silently.

**One README for both:** in a listed Markdown file, everything from a line `<!-- package:end -->` on stays out of the zip. A new widget's `README.md` starts with what customers need (embedding, CSP, self-hosting), then the marker, then the project's Development and Build sections. `nutin-update` doesn't touch an existing `README.md`: add the marker yourself, and the `package:widget` script (the update's summary lists it).

**Reproducible:** the same sources give the same bytes, so anyone can check a release against its `.sha256`. The entries' time is `SOURCE_DATE_EPOCH` (CI can set it to the commit's time), else 1980-02-01. The zip is written in plain Node: no `zip` command needed, on Windows too.

**No precompressed copies:** hosts that bundle the widget, or serve it behind a CDN, compress it themselves. A server set up for precompressed files (nginx `brotli_static`/`gzip_static`, Caddy `precompressed`) needs them made next to `widget.js`, and made again on every update (`brotli -q 11 widget.js`, `gzip -9 -k widget.js`): the README's self-hosting section says so.

### Which version is installed

Every production bundle says its version, so a site that only copied `widget.js` can tell which release it has:

- **In the file:** the first line of `widget.js` (and `widget.shadow.js`) is `/*! my-widget 1.2.0 */`, the archive's name and version. Most minifiers keep it when a customer bundles the file again.
- **On the page:** `customElements.get('my-widget').version` is `'1.2.0'`. It stays when the comment is stripped, and tells which copy runs when a page loads two.

Both come from `package.json`: change its `version` before each release. `package:widget` fails when a bundle's first line doesn't match it. `build:prod` doesn't need valid ones, but warns: without a valid name or version, there's no comment, and without a valid version, `version` is `undefined`. Development builds have the property only.

A banner of your own (`builder.esbuild.banner`, a license for example) comes after that line.

## Serve it

`widget.js` (and `widget.shadow.js`, with both modes) and the assets are static files: any CDN or static host serves them. Send `Access-Control-Allow-Origin: *` for the fonts and for SRI.

`nutin-add docker` builds an nginx image for them: CORS on every response, a plain-text 404 for anything else, and `widget.js` (`widget.shadow.js`) cached for 5 minutes (a deploy shows within 5 minutes). See [Widget servers](../OPTIONS_AND_FEATURES/HOWDOI_USE_DOCKER_FEATURE.md#widget-servers).

**Versioning:** a host page linking to `/widget.js` gets each deploy. To let hosts upgrade when they choose, and use SRI, publish each release under its own path (`/v1/widget.js`, `/v1.2.0/widget.js`) and keep the older ones; `validate:widget --url <that URL> --sri` prints the snippet with its hash.

## Limits

- **Light DOM:** host styles can reach in where they're more specific than the widget's (see [Styles](#styles)). For isolation from a hostile host page, embed a web app in an `<iframe>` instead.
- **Errors the shell can't see** don't reach the `error` event: your own promise chains (`fetch().then(() => this.render())`: catch them yourself, or `await` them in an `async` handler), timers, and listeners a service subscribes to the bus itself (`AppEventBus.subscribe`), which log in development only.
- **Host pages without Trusted Types support** ignore the policy: nothing to do.
