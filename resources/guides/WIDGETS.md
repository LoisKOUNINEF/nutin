---
description: "A guide on how to build a Nutin widget and embed it in a Nutin application."
ogImage: /assets/images/og-covers/og-cover-guides-widgets.jpg
---

# How to build and embed a Nutin widget?

This guide describes how to build a widget other sites can embed, and how to embed one in a Nutin web app: loaded on demand, with Trusted Types and a CSP.

For the reference (attribute types, the shell's events, styles, `mount()`, `validate:widget`), see [How do I create a widget?](https://nutin.dev/docs/cli/create-a-widget).

```bash
nutin-new shop --type widget
```

## Build the widget

### Design its public API

A widget's API is what host pages use: **attributes** in, **events** out, **theme variables** for its looks. Write it above the root component:

```ts
// src/app/components/cart/cart.component.ts

// <shop-cart currency="EUR" limit="10">
// - currency: the prices' currency. Default: USD.
// - limit: the most items the cart holds.
// Events: cartchange when the count or the total changes,
// detail { count, total }.
// Theme: --shop-cart-accent, --shop-cart-surface, --shop-cart-color-scheme.
```

Treat it as a contract: host pages you don't control depend on it.

### Root component

```ts
// src/app/widgets.ts
import { defineWidgets } from '../core/index.js';
import { CartComponent, cartAttributes } from './components/cart/cart.component.js';

export const widgets = defineWidgets({
  'shop-cart': { component: CartComponent, attributes: cartAttributes },
});
```

```ts
// src/app/components/cart/cart.component.ts
import { WidgetComponent, html } from '../../../core/index.js';
import { CartListComponent } from '../cart-list/cart-list.component.js';
import { emptyCart, totalOf } from '../../model/cart-state.js';
import type { CartState } from '../../model/cart-state.js';

export const cartAttributes = { currency: 'string', limit: 'number' } as const;
type CartConfig = Nutin.WidgetConfig<typeof cartAttributes>;

const templateFn = () => html`<div class="shop-cart__root" data-component="list"></div>`;

export class CartComponent extends WidgetComponent<CartConfig> {
  #state: CartState = emptyCart();

  constructor(mountTarget: HTMLElement, config: CartConfig) {
    super({ templateFn, mountTarget, config });
  }

  public override registerChildren(): Nutin.ComponentConfig[] {
    return [{
      selector: 'list',
      factory: (el) => new CartListComponent(el, {
        state: this.#state,
        currency: this.config.currency ?? 'USD',
        onChange: (state) => this.#onChange(state),
      }),
    }];
  }
}
```

### Keep state across attribute changes

A changed attribute re-renders the root, and its children are created again. Keep the visitor's state **in the root**, and build the children from it: the re-render keeps it.

Override `onConfigChanged()` only when an attribute changes that state:

```ts
// A lower limit drops the extra items; the rest stays.
public override onConfigChanged(config: CartConfig, changed: string[]): void {
  if (changed.includes('limit') && config.limit !== undefined) {
    this.#state = { ...this.#state, items: this.#state.items.slice(0, config.limit) };
  }
  super.onConfigChanged(config, changed); // takes the config and re-renders
}
```

### Send events to the host

```ts
// One event per change, only when what the host cares about moved.
#onChange(state: CartState): void {
  const moved = state.items.length !== this.#state.items.length || totalOf(state) !== totalOf(this.#state);
  this.#state = state;
  if (!moved) return;
  this.element.dispatchEvent(new CustomEvent('cartchange', {
    bubbles: true,
    composed: true,
    detail: { count: state.items.length, total: totalOf(state) },
  }));
}
```

- Plain data in `detail`: no class instances, no DOM nodes.
- `composed: true` lets it out of a shadow root (`encapsulation: 'shadow'`). It changes nothing in light DOM.

### Several elements on one page

Ids must be unique on the host page. Give each element its own prefix:

```ts
let instances = 0;

export class CartComponent extends WidgetComponent<CartConfig> {
  #uid = `shop-cart-${++instances}`;
  // ... passed to the children's config: uid: this.#uid
}
```

```html
<!-- cart-list.component.html -->
<label class="shop-cart__label" for="${config.uid}-coupon">Coupon</label>
<input class="shop-cart__input" id="${config.uid}-coupon" aria-describedby="${config.uid}-coupon-hint">
<p class="shop-cart__hint" id="${config.uid}-coupon-hint">One per order.</p>
```

### Theme variables

Map each public variable to a Sass variable, with a fallback, in one file:

```scss
// src/styles/base/_variables.scss
$surface: var(--shop-cart-surface, #ffffff);
$accent: var(--shop-cart-accent, #2563eb);
$radius: var(--shop-cart-radius, 8px);
```

```scss
// src/app/components/cart/cart.component.scss
@use "variables" as *;

.shop-cart__root {
  // The reset clears color-scheme: native inputs follow the host's theme through this one.
  color-scheme: var(--shop-cart-color-scheme, light);
  // Lay out by the widget's own width: host columns vary.
  container-type: inline-size;
  border-radius: $radius;
  background: $surface;
}

// A class's display (flex, grid) would beat the browser's [hidden] rule.
.shop-cart__root [hidden] {
  display: none !important;
}

@container (min-width: 480px) {
  .shop-cart__list { display: grid; grid-template-columns: 1fr auto; }
}
```

- `--shop-cart-font` and `--shop-cart-color` are already read by the reset: see [Styles](https://nutin.dev/docs/cli/create-a-widget#styles).
- List every variable in your README: they're part of the API.

### Keep the logic out of the DOM

```text
src/app/
  model/        -- state, rules, wording: no DOM
    cart-state.ts
    cart-state.test.js
  components/   -- render the model, and send its changes up
```

The model tests without a DOM, and the components stay thin.

### A demo host page

`src/index.html` isn't shipped. Make it a real host page: set the theme variables, and log the events.

```html
<!-- src/index.html -->
<body>
  <button type="button" id="theme">Dark theme</button>
  <span id="log" role="status"></span>
  <shop-cart currency="EUR"></shop-cart>
  <script>
    const cart = document.querySelector('shop-cart');
    const log = document.getElementById('log');
    const themes = {
      light: { surface: '#ffffff', accent: '#2563eb', color: '#1f2328', 'color-scheme': 'light' },
      dark: { surface: '#0d1117', accent: '#58a6ff', color: '#e6edf3', 'color-scheme': 'dark' },
    };
    let dark = false;
    const applyTheme = () => Object.entries(themes[dark ? 'dark' : 'light'])
      .forEach(([name, value]) => cart.style.setProperty(`--shop-cart-${name}`, value));
    document.getElementById('theme').addEventListener('click', () => { dark = !dark; applyTheme(); });
    applyTheme();
    cart.addEventListener('ready', () => { log.textContent = 'ready'; });
    cart.addEventListener('error', (event) => { log.textContent = `error: ${event.detail.error}`; });
    cart.addEventListener('cartchange', (event) => { log.textContent = JSON.stringify(event.detail); });
  </script>
</body>
```

### Serve it from its own origin

```bash
nutin-add docker
```

```js
// nutin.config.js
widget: {
  // ...
  budget: { gzip: 12288, include: ['css'] }, // validate:widget fails above it
},
```

- The image serves `widget.js` and its files only, with CORS: see [Widget servers](https://nutin.dev/docs/options-and-features/use-docker-feature#widget-servers).
- Run `npm run validate:widget` in CI.
- For customers who host the widget themselves, `npm run package:widget` writes a release zip with a manifest and SRI hashes: see [Release archive](https://nutin.dev/docs/cli/create-a-widget#release-archive).
- To let host pages upgrade when they choose, and use SRI, publish each release under its own path: see [Serve it](https://nutin.dev/docs/cli/create-a-widget#serve-it).
- Host pages read cross-origin Resource Timing sizes (`transferSize`) as 0, unless your server sends `Timing-Allow-Origin`. Add it to `tools/docker/cors.conf` if the widget reports its own size:

```text
# tools/docker/cors.conf
add_header Timing-Allow-Origin "*" always;
```

## Embed it in a Nutin web app

### Load it on demand

```ts
// src/app/helpers/shop-cart/load-shop-cart.helper.ts
export const SHOP_CART_URL = globalThis.__NUTIN_PROD__
  ? 'https://widgets.example.com/shop-cart/widget.js'
  : 'http://127.0.0.1:9093/widget.js'; // the widget's dev server

let loading: Promise<void> | undefined;

export function loadShopCart(): Promise<void> {
  if (customElements.get('shop-cart')) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SHOP_CART_URL;
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => {
      script.remove();
      loading = undefined; // the next call tries again
      reject(new Error(`Couldn't load ${SHOP_CART_URL}`));
    });
    document.head.appendChild(script);
  });
  return loading;
}
```

- A classic `<script>`, never `import()`: the builder would bundle it into your app, and the widget would lose `document.currentScript`, which it resolves its files against.
- Loaded once, however many elements or calls.
- To load it with the page instead, add `<script src="…/widget.js" defer></script>` to `src/index.html`'s `<head>`.

### With Trusted Types

With `trustedTypes` on, a script's `src` takes a `TrustedScriptURL`. Create a policy that allows only the widget's URL:

```ts
// src/app/helpers/shop-cart/load-shop-cart.helper.ts
let loaderPolicy: { createScriptURL(url: string): unknown } | undefined;

function trustedShopCartUrl(): string {
  loaderPolicy ??= (globalThis as { trustedTypes?: { createPolicy(name: string, rules: object): typeof loaderPolicy } }).trustedTypes
    ?.createPolicy('shop-cart-loader', {
      createScriptURL: (url: string) => {
        if (url !== SHOP_CART_URL) throw new TypeError(`shop-cart-loader only allows ${SHOP_CART_URL}, not ${url}`);
        return url;
      },
    });
  return (loaderPolicy ? loaderPolicy.createScriptURL(SHOP_CART_URL) : SHOP_CART_URL) as string;
}

// In loadShopCart():
script.src = globalThis.__NUTIN_TRUSTED_TYPES__ ? trustedShopCartUrl() : SHOP_CART_URL;
```

List both policies: the widget's own (named after its tag) and your loader's.

```js
// nutin.config.js
trustedTypes: ['shop-cart', 'shop-cart-loader'],
```

Builds without Trusted Types fold the check away and drop `trustedShopCartUrl()`.

### CSP (docker feature)

Add the widget's **path** to `script-src`, not its whole host, and to `connect-src` if the widget fetches files from there:

```text
# tools/docker/nginx.conf.template, in the CSP map (single line)
script-src 'self' https://widgets.example.com/shop-cart/; ... connect-src 'self' https://widgets.example.com/shop-cart/;
```

Add `font-src` and `img-src` the same way if it loads fonts or images from its origin. See [Adding origins in CSP map](https://nutin.dev/docs/options-and-features/use-docker-feature#adding-origins-in-csp-map).

### Create the element from a component

```ts
// src/app/components/cart-panel/cart-panel.component.ts
import { Component, html } from '../../../core/index.js';
import { loadShopCart } from '../../helpers/shop-cart/load-shop-cart.helper.js';

// How long to wait for ready before giving up.
const LOAD_TIMEOUT = 10_000;

const templateFn = () => html`
  <button type="button" data-event="click:_open">Open cart</button>
  <p role="status" data-note></p>
  <div data-slot></div>
`;

export class CartPanelComponent extends Component {
  #widget: HTMLElement | undefined;
  #ready = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(mountTarget: HTMLElement) {
    super({ templateFn, mountTarget });
  }

  protected override onBeforeDestroy(): void {
    clearTimeout(this.#timer);
  }

  protected _open(): void {
    if (this.#widget) return;
    const widget = document.createElement('shop-cart');
    widget.setAttribute('currency', 'EUR');
    // Listen before it's in the page: an element already defined fires ready as it connects.
    widget.addEventListener('ready', () => {
      this.#ready = true;
      clearTimeout(this.#timer);
    });
    // Before ready, an error means it can't start.
    widget.addEventListener('error', () => {
      if (!this.#ready) this.#fail();
    });
    this.#widget = widget;
    this.element.querySelector('[data-slot]')!.appendChild(widget);
    this.#timer = setTimeout(() => this.#fail(), LOAD_TIMEOUT);
    loadShopCart().catch(() => this.#fail());
  }

  // Back to a usable page: a retry starts from a new element.
  #fail(): void {
    clearTimeout(this.#timer);
    if (this.#ready || this.isDestroyed) return;
    this.#widget?.remove();
    this.#widget = undefined;
    this.element.querySelector('[data-note]')!.textContent = "Couldn't load the cart.";
  }
}
```

- The element can go in before its script loads: it upgrades when the script has run.
- `ready` and `error` don't bubble: listen on the element itself.
- Set data through attributes, any time: `widget.setAttribute('currency', 'USD')`.

### Check what its events carry

The widget is code from another origin, maybe another version. Check `detail` before using it:

```ts
// In _open(), with AppEventBus imported from core/index.js
widget.addEventListener('cartchange', (event) => {
  const { count, total } = (event as CustomEvent<{ count?: unknown; total?: unknown }>).detail ?? {};
  if (typeof count !== 'number' || typeof total !== 'number') return;
  AppEventBus.emit('cart:change', { count, total });
});
```

```ts
// src/app/globals.d.ts
declare namespace Nutin {
  interface AppEventMap {
    'cart:change': { count: number; total: number };
  }
}
```

The rest of your app listens to `cart:change` and never touches the widget.

### Style or enhance its light DOM

In light DOM (the default `encapsulation`), the widget's markup is part of your page:

- **Theme it** through its variables, from your own stylesheet:

```scss
// cart-panel.component.scss
.cart-panel shop-cart {
  --shop-cart-surface: var(--color-surface);
  --shop-cart-accent: var(--color-accent);
  --shop-cart-color-scheme: dark;
}
```

- **Enhance it** with your own code, e.g. a highlighter the widget doesn't ship. Watch it, since it re-renders its own parts:

```ts
#enhanced = new WeakSet<HTMLElement>();
#observer: MutationObserver | undefined;

// In _open(), after creating the element:
this.#observer = new MutationObserver(() => {
  widget.querySelectorAll<HTMLElement>('pre code').forEach((code) => {
    if (this.#enhanced.has(code)) return; // enhancing changes it too: once per element
    this.#enhanced.add(code);
    highlight(code);
  });
});
this.#observer.observe(widget, { childList: true, subtree: true });

// In onBeforeDestroy():
this.#observer?.disconnect();
```

Rely only on what the widget documents (a `data-language` on each `<code>`, say), not on its class names.

### Develop both together

```bash
# In the widget's project
npm run dev -- --port 9093

# In the web app's project
npm run dev
```

A dev build of the app loads `http://127.0.0.1:9093/widget.js` (`SHOP_CART_URL`). The widget's dev server sends CORS headers, so the app can fetch its files from the other port too.

## Important

- **Your app's localized links don't reach the widget.** Root-relative `href`s are localized when your templates render, not in the widget's markup. Pass a localized base URL as an attribute instead (`widget.setAttribute('docs-url', '/en')`).
- **`error` before `ready`** means the widget couldn't start. After `ready`, it's an error the widget reports while running: the element is still there.
- **Light DOM doesn't isolate the widget from a hostile page.** Use `encapsulation: 'shadow'` to keep host styles out, or an `<iframe>` to keep host scripts out too.
