import { registerWidgets, exposeWidgets, WidgetComponent, defineWidgets, assetUrl } from '#root/dist/src/core/widget/widget.js';
import { Component, html, AppEventBus } from '#root/dist/src/core/index.js';
import { preserve, restore } from '#root/dist/src/core/base-classes/base-component/helpers/preservation.helper.js';

const flush = () => new Promise((resolve) => setTimeout(resolve));
// Each onConfigChanged call's changed keys, across Greeting instances.
const configChanges = [];

class Greeting extends WidgetComponent {
  constructor(mountTarget, config) {
    super({ mountTarget, config, templateFn: (c) => html`<p>${c.name ?? '-'}:${c.count ?? 0}:${c.on ? 'on' : 'off'}:${c.data?.a ?? ''}</p>` });
  }

  onConfigChanged(config, changed) {
    configChanges.push(changed);
    super.onConfigChanged(config, changed);
  }
}

class Badge extends Component {
  constructor(mountTarget) {
    super({ mountTarget, templateFn: () => html`<b>badge</b>` });
  }
}

class Broken extends WidgetComponent {
  constructor(mountTarget, config) {
    super({ mountTarget, config, templateFn: () => html`<i>broken</i>` });
  }

  onConfigChanged() {
    throw new Error('cannot change');
  }
}

// Throws from its handlers and its re-renders, on demand. Each instance, in creation order.
const throwers = [];
class Thrower extends Component {
  failRender = false;

  constructor(mountTarget) {
    super({
      mountTarget,
      templateFn: () => {
        if (this.failRender) throw new Error('render failed');
        return html`<button data-event="click:_boom">boom</button><a data-event="click:_later">later</a>`;
      },
    });
    this.listenToRenderEvents(['test:rerender']);
    throwers.push(this);
  }

  _boom() {
    throw new Error('handler failed');
  }

  async _later() {
    await null;
    throw new Error('async failed');
  }
}

function mount(tag, attributes = {}) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  document.body.append(element);
  return element;
}

describe('widget shell', () => {
  // In the test's own window: custom elements are per window, and the import ran before it.
  beforeAll(() => {
    registerWidgets(defineWidgets({
      'test-greeting': { component: Greeting, attributes: { name: 'string', count: 'number', on: 'boolean', data: 'json', accountId: 'string' } },
      'test-badge': Badge,
      'test-broken': { component: Broken, attributes: { mode: 'string' } },
    }));
  });

  afterEach(() => {
    document.querySelectorAll('test-greeting, test-badge, test-broken').forEach((element) => element.remove());
  });

  it('renders the root inside the element, from its typed attributes', () => {
    const element = mount('test-greeting', { name: 'a', count: '2', on: '', data: '{"a":"x"}' });
    expect(element.children.length).toBe(1);
    expect(element.querySelector('p').textContent).toBe('a:2:on:x');
  });

  it('observes the kebab-case attribute of a camelCase key', () => {
    expect(customElements.get('test-greeting').observedAttributes).toEqual(['name', 'count', 'on', 'data', 'account-id']);
  });

  it('parses invalid numbers and JSON as missing, and "false" as false', () => {
    const element = mount('test-greeting', { count: 'x', data: '{', on: 'false' });
    expect(element.querySelector('p').textContent).toBe('-:0:off:');
  });

  it('batches attribute changes into one onConfigChanged call per microtask', async () => {
    const element = mount('test-greeting', { name: 'a' });
    configChanges.length = 0;
    element.setAttribute('name', 'b');
    element.setAttribute('count', '3');
    element.setAttribute('count', '3');
    await flush();
    expect(configChanges).toEqual([['name', 'count']]);
    expect(element.querySelector('p').textContent).toBe('b:3:off:');
  });

  it('dispatches ready after the first render', () => {
    const element = document.createElement('test-badge');
    let ready = 0;
    element.addEventListener('ready', () => ready++);
    document.body.append(element);
    expect(ready).toBe(1);
    expect(element.querySelector('b').textContent).toBe('badge');
  });

  it('keeps the instance through a move, and destroys it once removed', async () => {
    const element = mount('test-greeting', { name: 'kept' });
    const rendered = element.firstElementChild;
    const parent = document.createElement('section');
    document.body.append(parent);
    parent.append(element);
    await flush();
    expect(element.firstElementChild).toBe(rendered);
    element.remove();
    await flush();
    expect(element.children.length).toBe(0);
    document.body.append(element);
    expect(element.firstElementChild).not.toBe(rendered);
    parent.remove();
  });

  it('reports an error as an error event on the element, not an exception', async () => {
    const errors = [];
    const error = spyOn(console, 'error').andCallFake(() => {});
    try {
      const element = mount('test-broken', { mode: 'a' });
      element.addEventListener('error', (event) => errors.push(event.detail.error.message));
      element.setAttribute('mode', 'b');
      await flush();
    } finally {
      error.restore();
    }
    expect(errors).toEqual(['cannot change']);
  });

  it('defines nothing when one of its tags already is (the script loaded twice)', () => {
    class Other extends Component {
      constructor(mountTarget) {
        super({ mountTarget, templateFn: () => html`<i>other</i>` });
      }
    }
    expect(registerWidgets({ 'test-badge': Other, 'test-other': Other })).toBe(false);
    expect(customElements.get('test-other')).toBe(undefined);
  });

  it('returns true once it defined the elements', () => {
    expect(registerWidgets({ 'test-defined-once': Badge })).toBe(true);
    expect(customElements.get('test-defined-once')).not.toBe(undefined);
  });

  it('resolves asset URLs from the script\'s folder', () => {
    expect(assetUrl('assets/logo.svg')).toBe(new URL('assets/logo.svg', location.href).href);
  });
});

// Errors from components' handlers and listeners, which core hands to the shell's error hook.
describe('widget shell, error hook', () => {
  beforeAll(() => {
    registerWidgets({ 'test-thrower': Thrower });
  });

  afterEach(() => {
    document.querySelectorAll('test-thrower').forEach((element) => element.remove());
  });

  // Mounts test-thrower elements, runs act on them with console.error silenced, and returns
  // each element's error messages and the console.error calls.
  async function errorsFrom(count, act) {
    const elements = Array.from({ length: count }, () => mount('test-thrower'));
    const errors = elements.map((element) => {
      const messages = [];
      element.addEventListener('error', (event) => messages.push(event.detail.error.message));
      return messages;
    });
    const logged = [];
    const error = spyOn(console, 'error').andCallFake((...args) => logged.push(args));
    try {
      await act(elements);
      await flush();
    } finally {
      error.restore();
    }
    return { errors, logged };
  }

  it('reports a data-event handler that throws on its element', async () => {
    const { errors } = await errorsFrom(1, ([element]) => element.querySelector('button').click());
    expect(errors).toEqual([['handler failed']]);
  });

  it('reports an async handler whose promise rejects', async () => {
    const { errors } = await errorsFrom(1, ([element]) => element.querySelector('a').click());
    expect(errors).toEqual([['async failed']]);
  });

  it('reports a listenToRenderEvents() re-render that throws', async () => {
    const { errors } = await errorsFrom(1, () => {
      throwers.at(-1).failRender = true;
      AppEventBus.emit('test:rerender');
    });
    expect(errors).toEqual([['render failed']]);
  });

  it('reports on the element whose component threw, not the others', async () => {
    const { errors } = await errorsFrom(2, ([, second]) => second.querySelector('button').click());
    expect(errors).toEqual([[], ['handler failed']]);
  });

  it('leaves a listener with no component (a service\'s) to the bus: logged, no error event', async () => {
    const failing = () => {
      throw new Error('service failed');
    };
    AppEventBus.subscribe('test:service', failing);
    try {
      const { errors, logged } = await errorsFrom(1, () => AppEventBus.emit('test:service'));
      expect(errors).toEqual([[]]);
      expect(logged.length).toBe(1);
      expect(logged[0][1].message).toBe('service failed');
    } finally {
      AppEventBus.off('test:service', failing);
    }
  });
});

class Failing extends Component {
  constructor(mountTarget) {
    super({ mountTarget, templateFn: () => {
      throw new Error('first render failed');
    } });
  }
}

// mount(): elements inserted from script, given their config as it is.
describe('widget shell, mount()', () => {
  const mountMap = defineWidgets({
    'test-mounted': { component: Greeting, attributes: { name: 'string', count: 'number' } },
    'test-plain': Badge,
    'test-failing': Failing,
  });

  beforeAll(() => {
    registerWidgets(mountMap);
    exposeWidgets('TestWidgets', mountMap);
  });

  afterAll(() => {
    delete window.TestWidgets;
  });

  afterEach(() => {
    document.querySelectorAll('test-mounted, test-plain, test-failing').forEach((element) => element.remove());
  });

  it('appends the tag inside the parent, rendered from the config object', () => {
    const parent = document.createElement('section');
    document.body.append(parent);
    const handle = window.TestWidgets.mount('test-mounted', parent, { name: 'Ada', count: 2 });
    expect(handle.element.parentElement).toBe(parent);
    expect(handle.element.localName).toBe('test-mounted');
    expect(handle.element.querySelector('p').textContent).toBe('Ada:2:off:');
    expect(handle.element.hasAttribute('name')).toBe(false);
    parent.remove();
  });

  it('mounts a tag without attributes with no config, and dispatches ready once mount() returned', async () => {
    const handle = window.TestWidgets.mount('test-plain', document.body);
    expect(handle.element.querySelector('b').textContent).toBe('badge');
    let ready = 0;
    handle.element.addEventListener('ready', () => ready++);
    await flush();
    expect(ready).toBe(1);
  });

  it('reports a first-render error on the returned element, once mount() returned', async () => {
    const errors = [];
    const error = spyOn(console, 'error').andCallFake(() => {});
    try {
      const handle = window.TestWidgets.mount('test-failing', document.body);
      handle.element.addEventListener('error', (event) => errors.push(event.detail.error.message));
      await flush();
    } finally {
      error.restore();
    }
    expect(errors).toEqual(['first render failed']);
  });

  it('update() merges the config and batches the changed keys into one onConfigChanged call', async () => {
    const handle = window.TestWidgets.mount('test-mounted', document.body, { name: 'a', count: 1 });
    configChanges.length = 0;
    handle.update({ name: 'b' });
    handle.update({ count: 1 });
    handle.update({ count: 3 });
    await flush();
    expect(configChanges).toEqual([['name', 'count']]);
    expect(handle.element.querySelector('p').textContent).toBe('b:3:off:');
    handle.update({ name: 'b' });
    await flush();
    expect(configChanges.length).toBe(1);
  });

  it('ignores attributes on a mounted element', async () => {
    const handle = window.TestWidgets.mount('test-mounted', document.body, { name: 'script' });
    handle.element.setAttribute('name', 'attribute');
    await flush();
    expect(handle.element.querySelector('p').textContent).toBe('script:0:off:');
  });

  it('unmount() removes the element, and its components are destroyed', async () => {
    const handle = window.TestWidgets.mount('test-mounted', document.body, { name: 'gone' });
    handle.unmount();
    await flush();
    expect(handle.element.isConnected).toBe(false);
    expect(handle.element.children.length).toBe(0);
  });

  it('throws on a tag the widget does not define', () => {
    expect(() => window.TestWidgets.mount('test-unknown', document.body)).toThrow('TestWidgets.mount(): no element "test-unknown"');
  });

  it('throws on an inherited key, not a tag (toString)', () => {
    expect(() => window.TestWidgets.mount('toString', document.body)).toThrow('TestWidgets.mount(): no element "toString"');
  });

  it('leaves an existing global alone (the script loaded twice)', () => {
    const first = window.TestWidgets;
    exposeWidgets('TestWidgets', { 'test-other': Badge });
    expect(window.TestWidgets).toBe(first);
  });
});

// encapsulation: 'shadow' (globalThis.__NUTIN_WIDGET_SHADOW__ in widget builds): each element renders
// in its own shadow root, which adopts the widget's one constructed stylesheet.
class Shadowed extends Component {
  constructor(mountTarget) {
    super({ mountTarget, templateFn: () => html`<p class="x">inside</p><button data-event="click:_boom">boom</button><a data-event="click:_tell">tell</a>` });
  }

  _boom() {
    throw new Error('shadow handler failed');
  }

  _tell() {
    this.element.dispatchEvent(new CustomEvent('tell', { bubbles: true, composed: true }));
  }
}

describe('widget shell, shadow roots', () => {
  // The page's stylesheets before registration: the document rules add one.
  let pageSheets;

  // Read at registration (the styles) and at each connection (the root).
  beforeAll(() => {
    globalThis.__NUTIN_WIDGET_SHADOW__ = true;
    pageSheets = [...document.adoptedStyleSheets];
    registerWidgets({ 'test-shadowed': Shadowed, 'test-shadowed-b': Badge }, '.x{color:red}', '@property --test-x{syntax:"*";inherits:false}');
  });

  afterAll(() => {
    delete globalThis.__NUTIN_WIDGET_SHADOW__;
    document.adoptedStyleSheets = pageSheets;
  });

  afterEach(() => {
    document.querySelectorAll('test-shadowed, test-shadowed-b').forEach((element) => element.remove());
  });

  it('renders the root inside an open shadow root, which adopts the widget\'s one stylesheet', () => {
    const element = mount('test-shadowed');
    const other = mount('test-shadowed-b');
    expect(element.children.length).toBe(0);
    expect(element.shadowRoot.querySelector('p').textContent).toBe('inside');
    expect(other.shadowRoot.querySelector('b').textContent).toBe('badge');
    const [sheet] = element.shadowRoot.adoptedStyleSheets;
    expect(sheet.cssRules[0].selectorText).toBe('.x');
    expect(other.shadowRoot.adoptedStyleSheets).toEqual([sheet]);
  });

  it('adds the rules a shadow root ignores to the page, once, and keeps them out of the roots', () => {
    mount('test-shadowed');
    mount('test-shadowed');
    expect(document.adoptedStyleSheets.length).toBe(pageSheets.length + 1);
    expect(document.querySelector('test-shadowed').shadowRoot.adoptedStyleSheets[0].cssRules.length).toBe(1);
  });

  it('reports a handler error inside the root on the element', async () => {
    const element = mount('test-shadowed');
    const errors = [];
    element.addEventListener('error', (event) => errors.push(event.detail.error.message));
    const error = spyOn(console, 'error').andCallFake(() => {});
    try {
      element.shadowRoot.querySelector('button').click();
      await flush();
    } finally {
      error.restore();
    }
    expect(errors).toEqual(['shadow handler failed']);
  });

  it('lets a composed event out of the root, to the host page', () => {
    const element = mount('test-shadowed');
    const heard = [];
    document.body.addEventListener('tell', (event) => heard.push(event.target), { once: true });
    element.shadowRoot.querySelector('a').click();
    expect(heard).toEqual([element]);
  });

  it('renders afresh in the same root once removed and added back', async () => {
    const element = mount('test-shadowed');
    const root = element.shadowRoot;
    element.remove();
    await flush();
    expect(root.querySelector('p')).toBe(null);
    document.body.append(element);
    expect(element.shadowRoot).toBe(root);
    expect(root.querySelector('p').textContent).toBe('inside');
    expect(root.adoptedStyleSheets.length).toBe(1);
  });

  it('keeps focus and a text field\'s selection inside a shadow root across a detach (no moveBefore)', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<div><input value="hello"></div>';
    const kept = root.querySelector('div');
    const field = root.querySelector('input');
    field.focus();
    field.setSelectionRange(1, 3);
    const moveBefore = Element.prototype.moveBefore;
    delete Element.prototype.moveBefore;
    try {
      const state = preserve([kept]);
      kept.remove();
      document.body.focus();
      root.append(kept);
      restore(state);
    } finally {
      if (moveBefore) Element.prototype.moveBefore = moveBefore;
    }
    expect(root.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([1, 3]);
    host.remove();
  });
});
