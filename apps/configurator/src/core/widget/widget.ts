// The widget shell: one light-DOM custom element per src/app/widgets.ts entry, each mounting a root component.
// The host page talks to an element through its attributes (in) and DOM events (out): `ready`, `error`,
// and whatever the components dispatch. Components inside are plain Nutin components.
import { Component } from '../base-classes/component/component.js';
import { setErrorHook } from '../base-classes/base-component/helpers/event.helper.js';

// A root component, as the shell drives it.
interface WidgetRoot {
  render(): HTMLElement;
  destroy(): void;
}

type RootWithConfig<C> = new (mountTarget: HTMLElement, config: C) => WidgetRoot & {
  onConfigChanged(config: C, changed: string[]): void;
};

// An element with attributes: a root that takes the parsed config (a WidgetComponent).
// One without: any root component, constructed with its mount target only.
type WidgetEntry<A extends Nutin.WidgetAttributes> =
  | { component: RootWithConfig<Nutin.WidgetConfig<A>>; attributes: A }
  | (new (mountTarget: HTMLElement) => WidgetRoot);

// The script that loaded the widget, read once while it runs: assets resolve against it.
// widget.js is a classic script (IIFE), so this runs with document.currentScript set. Never guessed
// from the page's other scripts: another widget.js there may be someone else's, on another origin.
// null (in tests): assets resolve against the page.
const SCRIPT = document.currentScript as HTMLScriptElement | null;
const SCRIPT_BASE = new URL('.', SCRIPT?.src || location.href).href;

/** The URL of a file shipped with the widget (`assetUrl('assets/logo.svg')`), from the script's folder. */
export function assetUrl(relativePath: string): string {
  return new URL(relativePath, SCRIPT_BASE).href;
}

/**
 * The root of an element with attributes. When the host changes them, the shell calls
 * `onConfigChanged(config, changed)` once per microtask, with the whole parsed config and the
 * keys that changed. By default it takes the new config and re-renders: override it to patch instead.
 */
export abstract class WidgetComponent<K extends object = Record<string, unknown>> extends Component<HTMLElement, K> {
  public onConfigChanged(config: K, _changed: string[]): void {
    this.config = config;
    this.render();
  }
}

/**
 * The app's elements: `defineWidgets({ 'my-widget': { component: MyComponent, attributes: { name: 'string' } } })`.
 * Each entry's attributes give its component's config type (`Nutin.WidgetConfig<typeof attributes>`),
 * and the compiler checks the component takes it.
 */
export function defineWidgets<const M extends Record<string, Nutin.WidgetAttributes>>(
  map: { [Tag in keyof M]: WidgetEntry<M[Tag]> },
): { [Tag in keyof M]: WidgetEntry<M[Tag]> } {
  return map;
}

// accountId ↔ account-id
const toAttributeName = (key: string): string => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function parseAttribute(type: Nutin.WidgetAttributeType, value: string | null): unknown {
  if (type === 'boolean') return value !== null && value !== 'false';
  if (value === null) return undefined;
  if (type === 'number') {
    const number = Number(value);
    return value.trim() === '' || Number.isNaN(number) ? undefined : number;
  }
  if (type === 'json') {
    try {
      return JSON.parse(value);
    } catch {
      return undefined;
    }
  }
  return value;
}

// Errors stay inside the widget: the host gets an `error` event on the element, not an exception.
function report(element: HTMLElement, error: unknown): void {
  if (!globalThis.__NUTIN_PROD__) console.error(`<${element.localName}>:`, error);
  element.dispatchEvent(new CustomEvent('error', { detail: { error } }));
}

// Every tag defined so far, as a selector: an error is reported on the closest of them.
const definedTags: string[] = [];

// Errors thrown by a component's data-event handlers (and the re-renders they trigger, sync or
// async) and by its listen()/listenToRenderEvents() callbacks: reported on the element above it.
// A component outside every element (destroyed meanwhile) can only log, in dev.
function reportComponentError(component: { getElement(): HTMLElement }, error: unknown): void {
  const element = widgetElementOf(component.getElement());
  if (element) report(element, error);
  else if (!globalThis.__NUTIN_PROD__) console.error(error);
}

// The closest widget element around a node. In shadow roots, up through each root's host.
function widgetElementOf(node: Element): HTMLElement | null {
  const selector = definedTags.join(',');
  let found = node.closest<HTMLElement>(selector);
  if (globalThis.__NUTIN_WIDGET_SHADOW__) {
    for (let root = node.getRootNode(); !found && root instanceof ShadowRoot; root = root.host.getRootNode()) {
      found = root.host.closest<HTMLElement>(selector);
    }
  }
  return found;
}

// Relative url()s would resolve against the host page: make them absolute, from the script's folder.
function withAbsoluteUrls(css: string): string {
  return css.replace(/url\((["']?)(?![a-z][\w+.-]*:|\/|#)/gi, (_match, quote: string) => `url(${quote}${SCRIPT_BASE}`);
}

// Once per document. A constructed stylesheet needs no `style-src 'unsafe-inline'`, and comes after
// the page's own stylesheets (it wins their ties). Appended: the host may have its own.
// Else a <style> at the end of <head>, with the script's nonce for a CSP that uses nonces.
function installStyles(id: string, css: string): void {
  const styles = withAbsoluteUrls(css);
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(styles);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return;
  } catch {
    // No constructable stylesheets: the <style> below.
  }
  const style = document.createElement('style');
  style.id = id;
  if (SCRIPT?.nonce) style.nonce = SCRIPT.nonce;
  style.textContent = styles;
  document.head.append(style);
}

// Shadow roots (widget.encapsulation: 'shadow'): every root shares one constructed stylesheet, made
// on first use. Else (no constructable stylesheets) each root gets a <style>, with the script's nonce.
let shadowStyles = '';
let shadowSheet: CSSStyleSheet | null | undefined;

function attachShadowWithStyles(element: HTMLElement): ShadowRoot {
  const root = element.attachShadow({ mode: 'open' });
  if (!shadowStyles) return root;
  if (shadowSheet === undefined) {
    try {
      shadowSheet = new CSSStyleSheet();
      shadowSheet.replaceSync(shadowStyles);
    } catch {
      shadowSheet = null;
    }
  }
  if (shadowSheet) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, shadowSheet];
  } else {
    const style = document.createElement('style');
    if (SCRIPT?.nonce) style.nonce = SCRIPT.nonce;
    style.textContent = shadowStyles;
    root.append(style);
  }
  return root;
}

// An element's config from script (mount() and its handle's update()), instead of its attributes.
const SET_CONFIG = Symbol('setConfig');
type ScriptConfigurable = HTMLElement & { [SET_CONFIG](config: Record<string, unknown>): void };

// Either kind of entry, as the element drives it: a bare component ignores the config argument.
type AnyRoot = new (mountTarget: HTMLElement, config: Record<string, unknown>) => WidgetRoot & {
  onConfigChanged?(config: Record<string, unknown>, changed: string[]): void;
};

function defineElement(tag: string, entry: WidgetEntry<Nutin.WidgetAttributes>): void {
  // Either kind of entry: a bare component class has no attributes.
  // An if, not a helper or a ternary: the smallest output (measured).
  let component = entry as unknown as AnyRoot;
  let attributes: Nutin.WidgetAttributes = {};
  if (typeof entry !== 'function') {
    component = entry.component as unknown as AnyRoot;
    attributes = entry.attributes;
  }
  const keys = Object.keys(attributes);
  const keyOf = new Map(keys.map((key) => [toAttributeName(key), key]));

  customElements.define(tag, class extends HTMLElement {
    static observedAttributes = [...keyOf.keys()];
    #root: InstanceType<AnyRoot> | null = null;
    #changed = new Set<string>();
    #destroying = false;
    // Set by mount(): the config then comes from script, and the attributes are ignored.
    #scriptConfig: Record<string, unknown> | null = null;

    #config(): Record<string, unknown> {
      if (this.#scriptConfig) return { ...this.#scriptConfig };
      return Object.fromEntries(keys.map((key) => [key, parseAttribute(attributes[key]!, this.getAttribute(toAttributeName(key)))]));
    }

    // Merged into the script config: the keys whose value changes go to onConfigChanged().
    [SET_CONFIG](config: Record<string, unknown>): void {
      const previous = this.#scriptConfig ?? {};
      this.#scriptConfig = { ...previous, ...config };
      for (const key of Object.keys(config)) {
        if (!Object.is(previous[key], config[key])) this.#queueChange(key);
      }
    }

    connectedCallback(): void {
      this.#destroying = false;
      // Moved by a remove and an insert (appendChild elsewhere): the same instance carries on.
      if (this.#root) return;
      // The root's element takes this placeholder's place, inside the custom element (or its shadow
      // root, kept from a previous connection).
      const placeholder = document.createElement('div');
      const container: ParentNode = globalThis.__NUTIN_WIDGET_SHADOW__ ? (this.shadowRoot ?? attachShadowWithStyles(this)) : this;
      container.append(placeholder);
      // Mounted from script: the first events wait a microtask, for the listeners the host adds
      // to the returned element once mount() returns.
      const settle = (dispatch: () => void): void => (this.#scriptConfig ? queueMicrotask(dispatch) : dispatch());
      try {
        this.#root = new component(placeholder, this.#config());
        this.#root.render();
        settle(() => this.dispatchEvent(new CustomEvent('ready')));
      } catch (error) {
        settle(() => report(this, error));
      }
    }

    // An atomic move (moveBefore()): the element isn't disconnected, so nothing to do.
    connectedMoveCallback(): void {}

    // Destroyed at the next microtask, unless it's back in the document by then (a move).
    disconnectedCallback(): void {
      this.#destroying = true;
      queueMicrotask(() => {
        if (!this.#destroying || this.isConnected) return;
        this.#root?.destroy();
        this.#root = null;
      });
    }

    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
      if (oldValue === newValue || this.#scriptConfig) return;
      this.#queueChange(keyOf.get(name)!);
    }

    // Before the first render, the whole config is read then.
    #queueChange(key: string): void {
      if (!this.#root) return;
      if (this.#changed.size === 0) queueMicrotask(() => this.#applyChanges());
      this.#changed.add(key);
    }

    #applyChanges(): void {
      const changed = [...this.#changed];
      this.#changed.clear();
      if (!this.#root?.onConfigChanged) return;
      try {
        this.#root.onConfigChanged(this.#config(), changed);
      } catch (error) {
        report(this, error);
      }
    }
  });
}

// The config mount() takes for a tag: its attributes' config, or nothing for a tag without any.
type MountConfig<E> = E extends { attributes: infer A extends Nutin.WidgetAttributes } ? Nutin.WidgetConfig<A> : never;

/** What mount() returns: the element it inserted, and the way to change or remove it. */
export interface WidgetHandle<C> {
  element: HTMLElement;
  /** Merged into the config: the keys that change go to the root's onConfigChanged(), once per microtask. */
  update(config: C): void;
  /** Removes the element: its components are destroyed, as on any removal. */
  unmount(): void;
}

/** The global a host page mounts from script with (nutin.config.js "widget.globalName"). */
export interface WidgetGlobal<M> {
  mount<Tag extends keyof M & string>(
    tag: Tag,
    parent: Element,
    ...config: [MountConfig<M[Tag]>] extends [never] ? [] : [config?: MountConfig<M[Tag]>]
  ): WidgetHandle<MountConfig<M[Tag]>>;
}

/**
 * Defines `window[name]`, for host pages that mount from script: `mount(tag, parent, config)` appends
 * a `<tag>` inside `parent`, given the config object as it is (no attributes). Leaves a global that
 * already exists alone: a second copy of the script, or another script's, keeps the first one.
 */
export function exposeWidgets<M extends Record<string, WidgetEntry<any>>>(name: string, map: M): void {
  if (name in window) return;
  const api: WidgetGlobal<M> = {
    mount(tag, parent, ...[config]) {
      // Own keys only: `in` would take 'toString' for a tag.
      if (!Object.prototype.hasOwnProperty.call(map, tag)) throw new Error(`${name}.mount(): no element "${tag}" (this widget defines ${Object.keys(map).join(', ')}).`);
      const element = document.createElement(tag) as ScriptConfigurable;
      element[SET_CONFIG]({ ...config });
      parent.append(element);
      return {
        element,
        update: (changes) => element[SET_CONFIG]({ ...changes }),
        unmount: () => element.remove(),
      };
    },
  };
  (window as unknown as Record<string, unknown>)[name] = api;
}

/**
 * Defines the map's elements, and installs the widget's styles. Does nothing when one of its tags
 * is already defined: the script was loaded twice (two script tags, two versions), the first one wins.
 * Returns whether it defined them: when it didn't, the elements are the other copy's.
 * In shadow roots, `css` goes into each element's root, and `documentCss` (the rules a shadow root
 * ignores: @property, @font-face) into the page, once.
 */
export function registerWidgets(map: Record<string, WidgetEntry<any>>, css = '', documentCss = ''): boolean {
  const tags = Object.keys(map);
  if (tags.some((tag) => customElements.get(tag))) return false;
  if (globalThis.__NUTIN_WIDGET_SHADOW__) {
    shadowStyles = withAbsoluteUrls(css);
    if (documentCss) installStyles(`${tags[0]}-document-styles`, documentCss);
  } else if (css) {
    installStyles(`${tags[0]}-styles`, css);
  }
  definedTags.push(...tags);
  setErrorHook(reportComponentError);
  for (const tag of tags) defineElement(tag, map[tag]!);
  return true;
}
