# What is a component?

A component is a **self-mounting, reusable UI unit**. Every component extends `Component`, which extends `BaseComponent`.

Constructing a component creates and mounts its root element immediately (at `mountTarget`) — but it isn't rendered until `render()` runs, either called by hand or via a parent's `registerChildren()`.

## What a component owns

- **A render pipeline** — `onBeforeRender()` → sanitized nodes from `generateTemplate()` → mount `data-component`/`data-catalog` children → hydrate `data-i18n`/`data-pipe` attributes and drop empty `data-optional` elements → bind `data-event` listeners → `onAfterRender()`. Runs the same way on every render, not just the first. See [What lifecycle hooks are available?](../LIFECYCLE_HOOKS/WHAT_LIFECYCLE_HOOKS_ARE_AVAILABLE.md).
- **Two independent data channels** — `config` feeds `templateFn` (with `defaults`/`normalizeKeys` merging), while `props` + `data-bind` handle form-field binding. See [How do I pass data to a component?](./HOWDOI_PASS_DATA_TO_A_COMPONENT.md).
- **Child composition** — `registerChildren()` mounts nested components (`data-component`) or repeated lists (`data-catalog`), re-run on every render. Children are recreated each time unless given a `keep` value (or a `keepBy` for catalogs), which keeps them and their DOM state across the parent's re-renders. See [How do I register child components?](./HOWDOI_REGISTER_CHILD_COMPONENTS.md).
- **DOM events** — `data-event="click:_handler"` attributes are bound/rebound automatically each render and torn down on `destroy()`. See [How do I handle DOM events?](../EVENTS/HOWDOI_HANDLE_DOM_EVENTS.md).
- **Automatic sanitization** — rendered HTML is sanitized according to `trustLevel` before it reaches the DOM. See [How do I control HTML sanitization?](./HOWDOI_CONTROL_HTML_SANITIZATION.md).
- **Self-cleanup** — `destroy()` unbinds DOM events, unsubscribes every `AppEventBus` subscription made via `this.listen(...)`, recursively destroys all tracked children, then removes the element.

## Component vs. view

`Component` and [`View`](../VIEWS_AND_ROUTING/WHATIS_A_VIEW.md) are siblings — both extend `BaseComponent`.

A component is small, reusable, and embeddable anywhere a parent component or view mounts it; it isn't tied to a route, and application code constructs it directly (`new SomeComponent(el, config)`). Components also work without the router: `main.ts` can mount one into any element of the page (`new SomeComponent(el, config).render()`) and never call `AppRouter`, e.g. for a widget in an existing page or a browser extension popup. 

Nutin favors composing many small, focused components rather than a few large ones, orchestrated by parent components and, ultimately, a view.

## Why aren't components Web Components?

Web Components come with their own model: elements registered globally by tag name, shadow DOM, data passed through attributes and properties, and a lifecycle driven by the browser connecting and disconnecting the element.

A Nutin component is a plain class that renders into an element of the page, in the light DOM. 

Web Components still work inside Nutin templates, but Nutin doesn't force you to adopt them. Your markup stays plain HTML, styled by your stylesheets, and data is passed as constructor arguments.

See [How to use a11y-elements?](https://nutin.dev/guides/a11y-elements) for an usage example of custom elements inside Nutin.

A [widget](../../CLI/HOWDOI_CREATE_A_WIDGET.md) works the other way around: custom elements on a host page, each one a thin shell that mounts a plain Nutin component inside it (no shadow DOM). The custom element is only how a page someone else owns includes it; the components stay Nutin components.
