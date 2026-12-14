import * as DomHelper from './helpers/dom.helper.js';
import * as EventHelper from './helpers/event.helper.js';
import * as PipeHelper from './helpers/pipe.helper.js';
import * as ChildrenHelper from './helpers/children.helper.js';
import type { ChildRegistry } from './helpers/children.helper.js';
import * as PreservationHelper from './helpers/preservation.helper.js';
import * as CatalogHelper from './helpers/catalog.helper.js';
import { AppEventBus } from '../../services/event-bus/event-bus.js';
import * as SecurityHelper from './helpers/security.helper.js';

export * as SecurityHelper from './helpers/security.helper.js';
export * as TokenHelper from './helpers/token.helper.js';
export { html, raw, trustedRaw, nutinIf, nutinFor, SafeHtml } from './helpers/html.helper.js';
export { getCatalogComponents } from './helpers/catalog.helper.js';
export { getChildComponents } from './helpers/children.helper.js';

export abstract class BaseComponent<T extends HTMLElement = HTMLElement> {
  #children: ChildRegistry = ChildrenHelper.createRegistry();
  #isRendering = false;
  #destroyed = false;
  protected element: T;
  protected eventListeners: Array<[EventTarget, string, EventListener]> = [];
  #busSubscriptions: Array<[Nutin.EventKey, (data: any) => void]> = [];
  protected trustLevel: Nutin.TrustLevel | undefined;

  constructor({
    mountTarget = '#app',
    tagName = 'div',
    trustLevel
  }: Nutin.BaseComponentOptions) {
    this.trustLevel = trustLevel;
    this.element = DomHelper.createElement<T>(tagName, '', trustLevel);
    DomHelper.markComponentRoot(this.element, this);
    DomHelper.mountElement(this.element, mountTarget);
  }

  public getElement(): T {
    return this.element;
  }

  // A destroyed component can't render or subscribe again: check it before async work
  public get isDestroyed(): boolean {
    return this.#destroyed;
  }

  public registerChildren(): Nutin.ComponentConfig[] {
    return [];
  }

  public render(): HTMLElement {
    // A late render (after an await, a timer...) would compose children nothing ever destroys.
    if (this.#destroyed) {
      console.warn(`render() called on a destroyed ${this.constructor.name} - ignored. Check isDestroyed after async work.`);
      return this.element;
    }
    if (this.#isRendering) return this.element;
    this.#isRendering = true;

    try {
      this.onBeforeRender();
      const preserved = PreservationHelper.preserve(ChildrenHelper.getKeepableElements(this.#children));
      try {
        this.element.replaceChildren(
          SecurityHelper.sanitizeToFragment(this.#templateOrReport(), this.trustLevel)
        );
        this.compose();
      } finally {
        PreservationHelper.restore(preserved);
      }
      this.#children.kept.splice(0).forEach(child => child.onKept());
      this.hydrate();
      this.autoBindEvents()
      this.onAfterRender();
      return this.element;
    } finally {
      this.#isRendering = false;
    }
  }

  public destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    // A hook that throws still gets its error reported, but the component is released either
    // way: destroyed can't be undone, so a second destroy() would never clean up.
    try {
      this.onBeforeDestroy();
    } finally {
      this.#release();
    }
    this.onAfterDestroy();
  }

  #release(): void {
    EventHelper.destroyEvents(this.eventListeners);
    this.#busSubscriptions.forEach(([event, callback]) => {
      AppEventBus.off(event, callback);
    });
    this.#busSubscriptions = [];
    try {
      ChildrenHelper.destroyChildren(this.#children);
    } finally {
      this.element.remove();
    }
  }

  // Lifecycle hooks — override in subclasses as needed
  protected onBeforeRender(): void {}
  protected onAfterRender(): void {}
  protected onBeforeDestroy(): void {}
  protected onAfterDestroy(): void {}
  // Called instead of a render when a parent re-render keeps this child as-is
  protected onKept(): void {}

  protected generateTemplate(): Nutin.Template {
    return '';
  }

  #templateOrReport(): Nutin.Template {
    // The report is a console call, which prod bundles drop: there, only the error remains.
    if (globalThis.__NUTIN_PROD__) return this.generateTemplate();
    try {
      return this.generateTemplate();
    } catch (error) {
      console.error(`${this.constructor.name}.generateTemplate() threw - its render was aborted.`, error);
      throw error;
    }
  }

  protected hydrate(): void {
    this.parseDataAttributes();
    DomHelper.cleanupOptionalContent(this.element);
  }

  protected compose(): void {
    this.addChildren();
  }

  protected parseDataAttributes(): void {
    PipeHelper.runPipes(this.element);
  }

  protected autoBindEvents(): void {
    EventHelper.destroyEvents(this.eventListeners);
    EventHelper.bindEvents(this, this.element, this.eventListeners);
  }

  protected addChildren(): void {
    ChildrenHelper.addChildren(this, this.element, this.#children);
  }

  protected createCatalogComponents(config: Nutin.CatalogConfig): Nutin.ComponentConfig[] {
    return CatalogHelper.generateCatalog(config, this.element);
  }

  protected listen<K extends Nutin.EventKey>(
    event: K,
    callback: (data: Nutin.EventMap[K]) => void
  ): void {
    if (this.#destroyed) {
      console.warn(`listen("${event}") called on a destroyed ${this.constructor.name} - ignored.`);
      return;
    }
    // What the callback throws is reported for this component (on its widget element).
    const listener = (data: Nutin.EventMap[K]): void => EventHelper.callReportingErrors(this, callback, [data]);
    AppEventBus.subscribe(event, listener);
    this.#busSubscriptions.push([event, listener]);
  }

  protected listenToRenderEvents(events: Nutin.EventKey[]): void {
    events.forEach((event: Nutin.EventKey) => {
      this.listen(event, () => this.render());
    });
  }
}
