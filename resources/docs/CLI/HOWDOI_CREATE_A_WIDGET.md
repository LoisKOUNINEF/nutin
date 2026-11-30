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
    components/hello/     -- the starter's root component
  core/widget/            -- the shell: the custom elements, their styles (updated by nutin-update, like the rest of core)
  index.html              -- the demo page: a host page, for dev and serve only
tools/
  widget/                 -- validate:widget
```

The starter element is named after the project: `my-widget`, or `shop-widget` for a project named `shop` (a custom element name needs a hyphen).

Compared with a web app:

- **No router, views, i18n or SEO.** Each element mounts its own root component. `generate` makes components and services.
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

- **Tags** are lowercase, with a hyphen, and unique: the build checks them. Start them with your project's name, so they can't clash with the host page's own custom elements. Write each one as a quoted key at the start of its line: the build reads them from the source.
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

The root renders *inside* the element (light DOM, no shadow root). Below it, components are plain Nutin components: children, catalogs, services, the event bus.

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
- **Data out: DOM events on the element.** The shell dispatches `ready` after an element's first render, and `error` when its constructor, first render or `onConfigChanged()` throws (`event.detail.error`), instead of throwing on the host page. Neither bubbles. Your components dispatch their own, e.g. `this.element.dispatchEvent(new CustomEvent('checkout', { bubbles: true, detail: { total } }))`.
- **`customElements.whenDefined('my-widget')`** resolves once the script has run.
- **The element follows the host page.** Moved elsewhere (`appendChild`, `moveBefore()`, a framework reordering nodes), it keeps its state. Removed, its components are destroyed. Added back, it renders afresh.
- **Loaded twice** (two script tags, two versions), the first one wins: the second defines nothing and adds no styles.

**The host page's CSP**, if it has one:

- `script-src` allows the widget's origin.
- No `style-src 'unsafe-inline'` needed: the styles go into a constructed stylesheet (`document.adoptedStyleSheets`). Where that's unavailable, the fallback `<style>` gets the script tag's `nonce`.
- With `require-trusted-types-for 'script'`, `trusted-types` lists the widget's policy name, its tag (`trusted-types my-widget`). Without it, that widget doesn't render, and the rest of the page is unaffected.
- `font-src`, `img-src` and `connect-src` allow the widget's origin if it loads fonts, images, or calls its API there.

## Styles

Write SCSS as in any Nutin app: `src/styles/main.scss` and each component's own `.scss`. The build compiles each file under the widget's tags (`my-widget .card { … }`, or `:is(shop-cart, shop-badge) .card { … }` with several), so none of it reaches the host page.

It also starts the styles with a reset:

- On the element, `all: initial` stops what it would inherit from the host page (font, color, line-height, text-transform…): it starts from `16px/1.5 system-ui` and a dark grey. Custom properties still come through.
- Inside it, host rules on bare elements (`* {}`, `div {}`, `button {}`) are reverted to the browser's styles. They're as specific as the reset, and the widget's styles come after the host page's, so the widget wins that tie. Your own rules are more specific.

**What still gets through:** host rules with an `#id` (`#main button`), more specific class selectors (`.entry-content p`) on properties your styles don't set, and `!important`. To be safe:

- **Prefix your class names with the tag** (`my-widget__title`, as the starter does): a host page's `.title {}` never matches them.
- **Set the properties that matter** on your elements, rather than relying on the browser's defaults.

**Theming:** let host pages adjust the widget through custom properties, which cross the reset: `color: var(--my-widget-accent, #0a7)`. Document the ones you support.

**The build refuses** (it fails with the list):

- selectors outside the tags, and `html`, `body`, `:root` or `:host` rules under them, which never match inside an element;
- `@keyframes`, `@font-face` families, `@property` and `@counter-style` names that don't start with a tag: they're document-wide and would clash with the host page's;
- `@import`, and root-relative `url('/…')`, which would resolve against the host page.

**Assets and fonts:** write relative URLs (`url('assets/fonts/my-widget.woff2')`): they resolve against `widget.js`'s folder, wherever it's served from. In code, `assetUrl('assets/logo.svg')` (from core) does the same. Cross-origin fonts need the server's CORS headers (the Docker feature sends them).

**`rem` units follow the host page's root font size**, not the widget's. Use `px` or `em` where that matters.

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
npm run validate:widget -- --url https://cdn.example.com/my-widget/v1/widget.js
```

`src/index.html` is a host page for development: put your elements on it, with the attributes and listeners a real host would use. It's served by `dev`/`serve`, and isn't part of the widget.

`validate:widget` checks the production build (no source maps or sources in `dist/src`, not a dev build), prints `widget.js`'s size, and the snippet for a host page:

- for a **versioned URL** (`/v1/`, `@1.2.3`, a content hash in the name), with an `integrity` hash and `crossorigin` (SRI);
- for a stable URL, without: each deploy changes the file, and a pasted hash would then block it.

**Tests:** components test as in any Nutin app. To test an element itself, define it in the test's window (custom elements are per window), in `beforeAll()`:

```js
import { registerWidgets } from '#root/dist/src/core/widget/widget.js';
import { widgets } from '#root/dist/src/app/widgets.js';

beforeAll(() => registerWidgets(widgets));
```

## Serve it

`widget.js` and the assets are static files: any CDN or static host serves them. Send `Access-Control-Allow-Origin: *` for the fonts and for SRI.

`nutin-add docker` builds an nginx image for them: CORS on every response, a plain-text 404 for anything else, and `widget.js` cached for 5 minutes (a deploy shows within 5 minutes). See [Widget servers](../OPTIONS_AND_FEATURES/HOWDOI_USE_DOCKER_FEATURE.md#widget-servers).

**Versioning:** a host page linking to `/widget.js` gets each deploy. To let hosts upgrade when they choose, and use SRI, publish each release under its own path (`/v1/widget.js`, `/v1.2.0/widget.js`) and keep the older ones.

## Limits

- **Light DOM:** host styles can reach in where they're more specific than the widget's (see [Styles](#styles)). For isolation from a hostile host page, embed a web app in an `<iframe>` instead.
- **Errors in a template or an event handler** don't reach the `error` event: core reports a template error in the console in development and renders nothing for it; a handler's error goes to the host page's `window.onerror`.
- **Host pages without Trusted Types support** ignore the policy: nothing to do.
- **Shadow DOM**, an imperative `mount(element, config)` API and a global name for the widget aren't available yet.
