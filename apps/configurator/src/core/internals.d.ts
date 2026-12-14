// Nutin's public types, all inside the global `Nutin` namespace so they can't collide with other packages' globals.
// No import needed: the app extends it in src/app/globals.d.ts.
// This file must stay free of top-level import/export, so runtime classes go through import().
declare namespace Nutin {
  interface LifecycleEventMap {
    'before-render': undefined;
    'after-render': undefined;
    'before-destroy': undefined;
    'after-destroy': undefined;
  }

  interface FrameworkEventMap extends LifecycleEventMap {}

  interface AppEventMap {}

  interface EventMap extends FrameworkEventMap, AppEventMap {}

  type EventKey = keyof EventMap;

  type Subscription<K extends EventKey = EventKey> = {
    event: K;
    callback: (data: EventMap[K]) => void;
    once?: boolean;
  };

  // Components

  type Template = string | import('./index.js').SafeHtml;

  type TrustLevel = 'strict' | 'normal' | 'trusted';

  interface ComponentConfig {
    selector: string;
    factory: (element: HTMLElement) => import('./index.js').Component;
    // Same keep value on the next render: the child is kept as-is instead of recreated
    keep?: string | number;
  }

  interface BaseComponentOptions {
    template?: Template;
    mountTarget?: string | HTMLElement;
    tagName?: keyof HTMLElementTagNameMap;
    trustLevel?: TrustLevel;
  }

  interface ComponentProps {
    // Common HTML attributes - extend as needed
    className?: string;
    style?: string;
    textContent?: string;

    // Form field bindings - extend as needed
    name?: string;
    email?: string;

    // Allow for additional data-bind attributes
    [key: string]: any;
  }

  interface ComponentOptions<K = any> extends BaseComponentOptions {
    props?: ComponentProps;
    config?: K;
    defaults?: Partial<K>;
    templateFn?: (config?: K) => Template;
    normalizeKeys?: (keyof K)[];
  }

  interface CatalogConfig extends ComponentOptions {
    // An array: Array.from() a Set, a Map's values or another iterable. null/undefined are empty.
    items?: readonly unknown[] | null;
    elementName: string;
    elementTag?: keyof HTMLElementTagNameMap;
    selector: string;
    component: new (el: HTMLElement, data: any, props?: any) => import('./index.js').Component;
    // Same value on the next render keeps an unchanged item as-is; changed items are recreated
    keepBy?: (item: any, index: number) => string | number;
  }

  interface CatalogItemBase {
    index: number;
  }

  type CatalogItemObject<T extends object> = T & CatalogItemBase;

  interface CatalogItemPrimitive extends CatalogItemBase {
    value: string | number | boolean | null | undefined;
  }

  type CatalogItemConfig<T = any> =
    T extends object ? CatalogItemObject<T> : CatalogItemPrimitive;

  // Instance types of the framework services
  type EventBus = InstanceType<typeof import('./index.js').EventBus>;
  type HttpClient = InstanceType<typeof import('./index.js').HttpClient>;

  // HTTP

  type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

  type QueryValue = string | number | boolean | null | undefined;

  /**
   * headers?: Record<string, string>;
   * queryParams?: Record<string, QueryValue | QueryValue[]>;
   * timeout?: number;
   * signal?: AbortSignal;
   * credentials? / cache? / referrerPolicy? / redirect?: passed to fetch as-is.
   */
  interface RequestConfig {
    headers?: Record<string, string>;
    queryParams?: Record<string, QueryValue | QueryValue[]>;
    timeout?: number;
    signal?: AbortSignal;
    credentials?: RequestCredentials;
    cache?: RequestCache;
    referrerPolicy?: ReferrerPolicy;
    redirect?: RequestRedirect;
  }

  interface HttpClientOptions {
    // URL prefixes (origin + path) whose paths may contain encoded "/" or "\" (%2F, %5C).
    trustedAPIs?: string[];
  }

  // Pipes

  type PipeFunction = (value: any, ...args: any[]) => string;

  // Widgets (src/app/widgets.ts)

  /** How the shell parses an attribute: `'boolean'` is present and not "false"; a bad number or JSON is undefined. */
  type WidgetAttributeType = keyof WidgetAttributeValues;

  /** An element's attributes, by config key: `{ accountId: 'string' }` is the `account-id` attribute. */
  type WidgetAttributes = Record<string, WidgetAttributeType>;

  /** The value each attribute type parses to (`'json'`: whatever the JSON holds). */
  interface WidgetAttributeValues {
    string: string;
    number: number;
    boolean: boolean;
    json: unknown;
  }

  /** The config a root component gets from its element's attributes (a missing one is undefined). */
  type WidgetConfig<A extends WidgetAttributes> = {
    [K in keyof A]?: WidgetAttributeValues[A[K]];
  };
}

// Set by the builder's esbuild `define` for the client bundle only.
// Undefined in tests, tsc output and the SSR bundle, which keep the diagnostics.
declare var __NUTIN_PROD__: boolean | undefined;

// Set by the builder's esbuild `define` for the client bundle only: the Trusted Types policy's name
// with nutin.config.js "trustedTypes", false otherwise. Undefined in tests, tsc output and the SSR bundle.
declare var __NUTIN_TRUSTED_TYPES__: string | false | undefined;

// Set by the builder's esbuild `define` for the client bundle only: nutin.config.js "widget.globalName",
// or false. Undefined in tests and tsc output.
declare var __NUTIN_WIDGET_GLOBAL__: string | false | undefined;

// Set by the builder's esbuild `define` for the client bundle only: the bundle is the shadow-DOM one
// (nutin.config.js "widget.encapsulation"). Undefined (light) in tests and tsc output.
declare var __NUTIN_WIDGET_SHADOW__: boolean | undefined;
