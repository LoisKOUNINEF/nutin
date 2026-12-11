import { BaseComponent, AppEventBus, AppPipeRegistry, html, nutinIf, nutinFor } from '#root/dist/src/core/index.js';
import * as DomHelper from '#root/dist/src/core/base-classes/base-component/helpers/dom.helper.js';

class TestComponent extends BaseComponent {
  constructor(options = {}, hooks = {}) {
    super(options);
    this.hooks = hooks;
    this.calls = [];
  }
  generateTemplate() {
    this.calls.push('generateTemplate');
    return this.hooks.template ?? '';
  }
  onBeforeRender() {
    this.calls.push('onBeforeRender');
    this.hooks.onBeforeRender?.(this);
  }
  onAfterRender() {
    this.calls.push('onAfterRender');
  }
  onBeforeDestroy() {
    this.calls.push('onBeforeDestroy');
  }
  onAfterDestroy() {
    this.calls.push('onAfterDestroy');
  }
  compose() {
    this.calls.push('compose');
    super.compose();
  }
  hydrate() {
    this.calls.push('hydrate');
    super.hydrate();
  }
  autoBindEvents() {
    this.calls.push('autoBindEvents');
    super.autoBindEvents();
  }
}

class InputChild extends BaseComponent {
  constructor(options) {
    super(options);
    this.renders = 0;
    this.keptCount = 0;
  }
  generateTemplate() { return '<input>'; }
  onBeforeRender() { this.renders++; }
  onKept() { this.keptCount++; }
}

class KeepingParent extends BaseComponent {
  constructor(options = {}, childTemplate = '<div data-component="child"></div>') {
    super(options);
    this.childTemplate = childTemplate;
    this.keep = 'a';
    this.created = [];
  }
  generateTemplate() { return `<h1>parent</h1>${this.childTemplate}`; }
  registerChildren() {
    return [{
      selector: 'child',
      keep: this.keep,
      factory: (el) => {
        const child = new InputChild({ mountTarget: el });
        this.created.push(child);
        return child;
      },
    }];
  }
}

class LoggingChild extends BaseComponent {
  constructor(options, log, name, hooks = {}) {
    super(options);
    this.log = log;
    this.name = name;
    this.hooks = hooks;
    this.keptCount = 0;
  }
  generateTemplate() { return this.hooks.template ?? `<input class="${this.name}">`; }
  registerChildren() { return this.hooks.children?.(this) ?? []; }
  onBeforeRender() { this.log.push(`${this.name}:render`); }
  onKept() {
    this.keptCount++;
    this.log.push(`${this.name}:kept`);
    this.hooks.onKept?.(this);
  }
}

class LoggingParent extends BaseComponent {
  constructor(log, hooks = {}) {
    super({});
    this.log = log;
    this.hooks = hooks;
    this.children = [];
  }
  generateTemplate() { return this.hooks.template ?? '<div data-component="a"></div><div data-component="b"></div>'; }
  registerChildren() {
    return this.hooks.children?.(this) ?? ['a', 'b'].map(name => ({
      selector: name,
      keep: name,
      factory: (el) => {
        const child = new LoggingChild({ mountTarget: el }, this.log, name, this.hooks.childHooks?.[name]);
        this.children.push(child);
        return child;
      },
    }));
  }
  compose() {
    this.log.push('parent:compose');
    if (this.hooks.compose) this.hooks.compose(this);
    else super.compose();
  }
  hydrate() {
    this.log.push('parent:hydrate');
    super.hydrate();
  }
  onAfterRender() { this.log.push('parent:afterRender'); }
}

describe('BaseComponent', () => {
  let app;

  beforeEach(() => {
    // dist/src/index.html already ships a real <main id="app">, so reuse it
    // instead of appending a second element with the same id.
    app = document.getElementById('app');
  });

  afterEach(() => {
    AppEventBus.cleanupEventListeners();
    app.innerHTML = '';
    app = null;
  });

  it('mounts its element into the default "#app" target on construction', () => {
    const component = new TestComponent();
    expect(app.contains(component.getElement())).toBe(true);
  });

  it('registers its root element as mapped to itself', () => {
    const component = new TestComponent();
    expect(DomHelper.getComponentOf(component.getElement())).toBe(component);
  });

  it('creates the element with the given tagName', () => {
    const component = new TestComponent({ tagName: 'section' });
    expect(component.getElement().tagName).toBe('SECTION');
  });

  it('defaults registerChildren() to an empty array', () => {
    const component = new TestComponent();
    expect(component.registerChildren()).toEqual([]);
  });

  it('render() runs the full pipeline in order', () => {
    const component = new TestComponent({}, { template: '<span>hi</span>' });
    component.render();
    expect(component.calls).toEqual([
      'onBeforeRender',
      'generateTemplate',
      'compose',
      'hydrate',
      'autoBindEvents',
      'onAfterRender',
    ]);
    expect(component.getElement().innerHTML).toBe('<span>hi</span>');
  });

  it('render() sanitizes the generated template before inserting it', () => {
    const component = new TestComponent({}, { template: '<p>hi</p><script>bad()</script>' });
    component.render();
    expect(component.getElement().innerHTML).toBe('<p>hi</p>');
  });

  it('render() guards against re-entrant rendering and returns the existing element', () => {
    let innerResult;
    const component = new TestComponent({}, {
      onBeforeRender: (self) => {
        innerResult = self.render();
      },
    });

    const outerResult = component.render();

    expect(innerResult).toBe(outerResult);
    expect(component.calls.filter(c => c === 'compose').length).toBe(1);
    expect(component.calls.filter(c => c === 'onBeforeRender').length).toBe(1);
  });

  it('destroy() runs onBeforeDestroy then onAfterDestroy and removes the element from the DOM', () => {
    const component = new TestComponent();
    component.render();
    const el = component.getElement();
    const callsBeforeDestroy = component.calls.length;

    component.destroy();

    const destroyCalls = component.calls.slice(callsBeforeDestroy);
    expect(destroyCalls).toEqual(['onBeforeDestroy', 'onAfterDestroy']);
    expect(app.contains(el)).toBe(false);
  });

  it('listen() subscribes via AppEventBus and stops receiving events after destroy()', () => {
    const component = new TestComponent();
    let received = null;
    component.listen('user-login', (data) => { received = data; });

    AppEventBus.emit('user-login', { id: 1 });
    expect(received).toEqual({ id: 1 });

    component.destroy();
    received = null;
    AppEventBus.emit('user-login', { id: 2 });
    expect(received).toBe(null);
  });

  it('render() reports the component whose generateTemplate() threw, then rethrows', () => {
    class Broken extends BaseComponent {
      generateTemplate() { throw new RangeError('Invalid time value'); }
    }
    const component = new Broken({});
    const error = spyOn(console, 'error').andCallFake(() => {});
    try {
      expect(() => component.render()).toThrow('Invalid time value');

      expect(error.calls[0][0]).toContain('Broken.generateTemplate() threw');
      expect(error.calls[0][1]).toBeInstanceOf(RangeError);
    } finally {
      error.restore();
    }
  });

  it('render() in prod bundles (globalThis.__NUTIN_PROD__) rethrows without the report', () => {
    class Broken extends BaseComponent {
      generateTemplate() { throw new RangeError('Invalid time value'); }
    }
    const component = new Broken({});
    const error = spyOn(console, 'error').andCallFake(() => {});
    globalThis.__NUTIN_PROD__ = true;
    try {
      expect(() => component.render()).toThrow('Invalid time value');
    } finally {
      delete globalThis.__NUTIN_PROD__;
      error.restore();
    }
    expect(error.callCount).toBe(0);
  });

  it('render() reports only the child whose template threw, not its parents', () => {
    class BrokenChild extends BaseComponent {
      generateTemplate() { throw new Error('bad child'); }
    }
    class Parent extends BaseComponent {
      generateTemplate() { return '<div data-component="child"></div>'; }
      registerChildren() {
        return [{ selector: 'child', factory: (el) => new BrokenChild({ mountTarget: el }) }];
      }
    }
    const parent = new Parent({});
    const error = spyOn(console, 'error').andCallFake(() => {});
    try {
      expect(() => parent.render()).toThrow('bad child');

      expect(error.callCount).toBe(1);
      expect(error.calls[0][0]).toContain('BrokenChild.generateTemplate() threw');
    } finally {
      error.restore();
    }
  });

  it('a child whose render() threw is destroyed with its parent', () => {
    class BrokenChild extends BaseComponent {
      constructor(options) {
        super(options);
        this.listen('user-login', () => { this.received = true; });
      }
      generateTemplate() { throw new Error('bad child'); }
    }
    let child;
    class Parent extends BaseComponent {
      generateTemplate() { return '<div data-component="child"></div>'; }
      registerChildren() {
        return [{ selector: 'child', factory: (el) => { child = new BrokenChild({ mountTarget: el }); return child; } }];
      }
    }
    const parent = new Parent({});
    let error;
    silenceConsole('error', () => {
      try { parent.render(); } catch (err) { error = err; }
    });
    expect(error?.message).toBe('bad child');

    parent.destroy();
    AppEventBus.emit('user-login', {});

    expect(child.isDestroyed).toBe(true);
    expect(child.received).toBe(undefined);
  });

  it('a keepable child whose render() threw is recreated on the next render, not kept', () => {
    const created = [];
    class FlakyChild extends BaseComponent {
      constructor(options, fail) {
        super(options);
        this.fail = fail;
      }
      generateTemplate() {
        if (this.fail) throw new Error('flaky child');
        return '<span>ok</span>';
      }
    }
    class Parent extends BaseComponent {
      generateTemplate() { return '<div data-component="child"></div>'; }
      registerChildren() {
        return [{
          selector: 'child',
          keep: 'same',
          factory: (el) => {
            const child = new FlakyChild({ mountTarget: el }, created.length === 0);
            created.push(child);
            return child;
          },
        }];
      }
    }
    const parent = new Parent({});
    let error;
    silenceConsole('error', () => {
      try { parent.render(); } catch (err) { error = err; }
    });
    expect(error?.message).toBe('flaky child');

    parent.render();

    expect(created.length).toBe(2);
    expect(created[0].isDestroyed).toBe(true);
    expect(parent.getElement().contains(created[1].getElement())).toBe(true);
    parent.destroy();
    expect(created[1].isDestroyed).toBe(true);
  });

  it('isDestroyed is false until destroy() runs', () => {
    const component = new TestComponent();
    expect(component.isDestroyed).toBe(false);

    component.destroy();

    expect(component.isDestroyed).toBe(true);
  });

  it('render() after destroy() is ignored with a warning: no template, children or events', () => {
    const parent = new KeepingParent();
    parent.render();
    parent.destroy();
    const warn = spyOn(console, 'warn').andCallFake(() => {});
    try {
      const result = parent.render();

      expect(result).toBe(parent.getElement());
      expect(parent.created.length).toBe(1);
      expect(warn.calls[0][0]).toContain('destroyed KeepingParent');
    } finally {
      warn.restore();
    }
  });

  it('render() after destroy() binds no data-event listeners', () => {
    let clicks = 0;
    const component = new TestComponent({}, { template: '<button data-event="click:onClick">x</button>' });
    component.onClick = () => { clicks++; };
    component.render();
    component.destroy();

    silenceConsole('warn', () => component.render());
    component.getElement().querySelector('button').click();

    expect(clicks).toBe(0);
    expect(component.eventListeners.length).toBe(0);
    expect(component.calls.filter(c => c === 'onBeforeRender').length).toBe(1);
  });

  it('destroy() twice runs the hooks once', () => {
    const component = new TestComponent();
    component.destroy();
    component.destroy();

    expect(component.calls.filter(c => c === 'onBeforeDestroy').length).toBe(1);
    expect(component.calls.filter(c => c === 'onAfterDestroy').length).toBe(1);
  });

  it('destroy() still releases the component when onBeforeDestroy() throws, then rethrows', () => {
    class Child extends BaseComponent {}
    class Failing extends BaseComponent {
      generateTemplate() { return '<div data-component="child"></div><button data-event="click:_click">b</button>'; }
      registerChildren() { return [{ selector: 'child', factory: (el) => { this.child = new Child({ mountTarget: el }); return this.child; } }]; }
      _click() { this.clicks = (this.clicks ?? 0) + 1; }
      onBeforeDestroy() { throw new Error('hook failed'); }
      onAfterDestroy() { this.afterDestroy = true; }
    }
    const component = new Failing({});
    component.render();
    const button = component.getElement().querySelector('button');
    let received = 0;
    component.listen('user-login', () => { received++; });

    expect(() => component.destroy()).toThrow('hook failed');

    AppEventBus.emit('user-login', {});
    button.click();
    expect(received).toBe(0);
    expect(component.clicks).toBe(undefined);
    expect(component.getElement().isConnected).toBe(false);
    expect(component.child.isDestroyed).toBe(true);
    expect(component.afterDestroy).toBe(undefined);
    expect(component.isDestroyed).toBe(true);
    expect(() => component.destroy()).not.toThrow();
  });

  it('destroy() destroys every child when one child\'s onBeforeDestroy() throws, then rethrows its error', () => {
    class Failing extends BaseComponent {
      onBeforeDestroy() { throw new Error('child hook failed'); }
    }
    class Plain extends BaseComponent {}
    class Parent extends BaseComponent {
      generateTemplate() { return '<div data-component="a"></div><div data-component="b"></div>'; }
      registerChildren() {
        return [
          { selector: 'a', factory: (el) => { this.failing = new Failing({ mountTarget: el }); return this.failing; } },
          { selector: 'b', factory: (el) => { this.plain = new Plain({ mountTarget: el }); return this.plain; } },
        ];
      }
    }
    const parent = new Parent({});
    parent.render();
    let received = 0;
    parent.plain.listen('user-login', () => { received++; });

    expect(() => parent.destroy()).toThrow('child hook failed');

    AppEventBus.emit('user-login', {});
    expect(received).toBe(0);
    expect(parent.failing.isDestroyed).toBe(true);
    expect(parent.plain.isDestroyed).toBe(true);
    expect(parent.getElement().isConnected).toBe(false);
  });

  it('listen() after destroy() is ignored with a warning and does not subscribe', () => {
    const component = new TestComponent();
    component.destroy();
    let received = false;

    silenceConsole('warn', () => component.listen('user-login', () => { received = true; }));
    AppEventBus.emit('user-login', {});

    expect(received).toBe(false);
  });

  it('listenToRenderEvents() triggers render() whenever one of the given events fires', () => {
    const component = new TestComponent();
    component.listenToRenderEvents(['user-login']);

    const before = component.calls.filter(c => c === 'onBeforeRender').length;
    AppEventBus.emit('user-login', {});
    const after = component.calls.filter(c => c === 'onBeforeRender').length;

    expect(after).toBe(before + 1);
    component.destroy();
  });

  it('createCatalogComponents() delegates to CatalogHelper.generateCatalog scoped to the component element', () => {
    const component = new TestComponent();
    component.getElement().innerHTML = '<div data-catalog="list"></div>';

    const configs = component.createCatalogComponents({
      items: [{ id: 1 }],
      selector: 'list',
      elementName: 'item',
      component: class {},
    });

    expect(configs.length).toBe(1);
    component.destroy();
  });

  it('render() keeps a child with a keep value, its typed value and focus across a parent re-render, and calls onKept() on it', () => {
    const parent = new KeepingParent();
    parent.render();
    const [child] = parent.created;
    const input = child.getElement().querySelector('input');
    input.value = 'typed';
    input.focus();

    parent.render();

    expect(parent.created.length).toBe(1);
    expect(child.renders).toBe(1);
    expect(child.keptCount).toBe(1);
    expect(parent.getElement().contains(input)).toBe(true);
    expect(input.value).toBe('typed');
    expect(document.activeElement).toBe(input);
    parent.destroy();
  });

  it('render() recreates a child with a keep value whose key changed and does not call onKept() on the new one', () => {
    const parent = new KeepingParent();
    parent.render();
    parent.keep = 'b';

    parent.render();

    expect(parent.created.length).toBe(2);
    expect(parent.created[0].keptCount).toBe(0);
    expect(parent.created[1].keptCount).toBe(0);
    expect(parent.getElement().contains(parent.created[0].getElement())).toBe(false);
    parent.destroy();
  });

  it('destroy() destroys kept children too', () => {
    const parent = new KeepingParent();
    parent.render();
    parent.render();
    const childEl = parent.created[0].getElement();

    parent.destroy();

    expect(childEl.isConnected).toBe(false);
  });

  it('render() keeps keepBy catalog items that did not change and recreates the ones that did', () => {
    class Item extends BaseComponent {
      constructor(el, data) {
        super({ mountTarget: el });
        this.data = data;
      }
      generateTemplate() { return `<span>${this.data.name}</span>`; }
    }
    class List extends BaseComponent {
      constructor() {
        super({});
        this.items = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }];
      }
      generateTemplate() { return '<ul data-catalog="list"></ul>'; }
      registerChildren() {
        return this.createCatalogComponents({
          items: this.items,
          selector: 'list',
          elementName: 'item',
          elementTag: 'li',
          component: Item,
          keepBy: (item) => item.id,
        });
      }
    }
    const list = new List();
    list.render();
    const [first, second] = Array.from(list.getElement().querySelectorAll('span'));

    list.items = [{ id: 0, name: 'new' }, { id: 1, name: 'a' }, { id: 2, name: 'changed' }];
    list.render();

    const spans = Array.from(list.getElement().querySelectorAll('span'));
    expect(spans.map(span => span.textContent)).toEqual(['new', 'a', 'changed']);
    expect(spans[1]).toBe(first);
    expect(spans[2]).not.toBe(second);
    expect(Array.from(list.getElement().querySelectorAll('li')).map(li => li.dataset.index)).toEqual(['0', '1', '2']);
    list.destroy();
  });

  it('render() does not pipe a kept child\'s content again', () => {
    silenceConsole('warn', () => AppPipeRegistry.register('baseComponentExclaim', (value) => `${value}!`));
    class PipedChild extends BaseComponent {
      generateTemplate() { return '<span data-pipe="baseComponentExclaim">hi</span>'; }
    }
    class Parent extends BaseComponent {
      generateTemplate() { return '<div data-component="child"></div>'; }
      registerChildren() {
        return [{ selector: 'child', keep: 'c', factory: (el) => new PipedChild({ mountTarget: el }) }];
      }
    }
    const parent = new Parent({});

    parent.render();
    parent.render();

    expect(parent.getElement().querySelector('span').textContent).toBe('hi!');
    parent.destroy();
  });

  it('render() parks kept children with moveBefore and leaves no parking element behind', () => {
    const moved = [];
    Element.prototype.moveBefore = function (node, child) {
      moved.push(node);
      this.insertBefore(node, child);
    };

    try {
      const parent = new KeepingParent();
      parent.render();
      const childEl = parent.created[0].getElement();
      const bodyChildren = document.body.children.length;

      parent.render();

      expect(moved).toEqual([childEl, childEl]);
      expect(parent.getElement().contains(childEl)).toBe(true);
      expect(document.body.children.length).toBe(bodyChildren);
      parent.destroy();
    } finally {
      delete Element.prototype.moveBefore;
    }
  });

  it('onKept() runs once per parent re-render, for every kept child', () => {
    const parent = new LoggingParent([]);
    parent.render();
    parent.render();
    parent.render();

    expect(parent.children.length).toBe(2);
    expect(parent.children.map(child => child.keptCount)).toEqual([2, 2]);
    parent.destroy();
  });

  it('onKept() runs after compose() with the child back in place, before the parent hydrates and runs onAfterRender()', () => {
    const log = [];
    let connectedWhenKept;
    const parent = new LoggingParent(log, {
      childHooks: { a: { onKept: (child) => { connectedWhenKept = parent.getElement().contains(child.getElement()) && child.getElement().isConnected; } } },
    });
    parent.render();
    log.length = 0;

    parent.render();

    expect(log).toEqual(['parent:compose', 'a:kept', 'b:kept', 'parent:hydrate', 'parent:afterRender']);
    expect(connectedWhenKept).toBe(true);
    parent.destroy();
  });

  it('onKept() is not called on a child created by the same render, even when a sibling is kept', () => {
    const log = [];
    let bKeep = 'b';
    const parent = new LoggingParent(log, {
      children: (self) => [
        { selector: 'a', keep: 'a', factory: (el) => { const c = new LoggingChild({ mountTarget: el }, log, 'a'); self.children.push(c); return c; } },
        { selector: 'b', keep: bKeep, factory: (el) => { const c = new LoggingChild({ mountTarget: el }, log, 'b'); self.children.push(c); return c; } },
      ],
    });
    parent.render();
    bKeep = 'b2';
    log.length = 0;

    parent.render();

    expect(log.filter(entry => entry.endsWith(':kept'))).toEqual(['a:kept']);
    expect(log.filter(entry => entry.endsWith(':render'))).toEqual(['b:render']);
    parent.destroy();
  });

  it('onKept() is called on unchanged keepBy catalog items only', () => {
    const kept = [];
    class Item extends BaseComponent {
      constructor(el, data) {
        super({ mountTarget: el });
        this.data = data;
      }
      generateTemplate() { return `<span>${this.data.name}</span>`; }
      onKept() { kept.push(this.data.name); }
    }
    class List extends BaseComponent {
      constructor() {
        super({});
        this.items = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }, { id: 3, name: 'c' }];
      }
      generateTemplate() { return '<ul data-catalog="list"></ul>'; }
      registerChildren() {
        return this.createCatalogComponents({
          items: this.items, selector: 'list', elementName: 'item', component: Item, keepBy: (item) => item.id,
        });
      }
    }
    const list = new List();
    list.render();
    list.items = [{ id: 4, name: 'new' }, { id: 1, name: 'a' }, { id: 2, name: 'changed' }];

    list.render();

    expect(kept).toEqual(['a']);
    list.destroy();
  });

  it('onKept() is not called on children of a kept child, which are left untouched', () => {
    const log = [];
    const parent = new LoggingParent(log, {
      template: '<div data-component="a"></div>',
      children: (self) => [{
        selector: 'a',
        keep: 'a',
        factory: (el) => {
          const child = new LoggingChild({ mountTarget: el }, log, 'a', {
            template: '<div data-component="inner"></div>',
            children: () => [{ selector: 'inner', keep: 'inner', factory: (innerEl) => new LoggingChild({ mountTarget: innerEl }, log, 'inner') }],
          });
          self.children.push(child);
          return child;
        },
      }],
    });
    parent.render();
    log.length = 0;

    parent.render();

    expect(log).toEqual(['parent:compose', 'a:kept', 'parent:hydrate', 'parent:afterRender']);
    parent.destroy();
  });

  it('onKept() is not called when compose() is overridden without calling super, and is not replayed later', () => {
    const log = [];
    let skipCompose = false;
    const parent = new LoggingParent(log, {
      compose: (self) => { if (!skipCompose) BaseComponent.prototype.compose.call(self); },
    });
    parent.render();
    parent.render();
    expect(parent.children.map(child => child.keptCount)).toEqual([1, 1]);

    skipCompose = true;
    parent.render();
    expect(parent.children.map(child => child.keptCount)).toEqual([1, 1]);

    // compose() runs again: the still-registered children are kept, not recreated.
    skipCompose = false;
    parent.render();
    expect(parent.children.length).toBe(2);
    expect(parent.children.map(child => child.keptCount)).toEqual([2, 2]);
    parent.destroy();
  });

  it('onKept() is skipped when compose() throws, and the next render keptCount normally', () => {
    const log = [];
    let fail = false;
    const parent = new LoggingParent(log, {
      compose: (self) => {
        BaseComponent.prototype.compose.call(self);
        if (fail) throw new Error('compose failed');
      },
    });
    parent.render();

    fail = true;
    expect(() => parent.render()).toThrow('compose failed');
    expect(parent.children.map(child => child.keptCount)).toEqual([0, 0]);

    fail = false;
    parent.render();
    expect(parent.children.length).toBe(2);
    expect(parent.children.map(child => child.keptCount)).toEqual([1, 1]);
    expect(parent.getElement().contains(parent.children[0].getElement())).toBe(true);
    parent.destroy();
  });

  it('onKept() can re-render the kept child itself, which stays in place', () => {
    const log = [];
    let text = 'first';
    const parent = new LoggingParent(log, {
      template: '<div data-component="a"></div>',
      children: (self) => [{
        selector: 'a',
        keep: 'a',
        factory: (el) => {
          const child = new LoggingChild({ mountTarget: el }, log, 'a', {
            onKept: (c) => c.render(),
          });
          child.generateTemplate = () => `<p>${text}</p>`;
          self.children.push(child);
          return child;
        },
      }],
    });
    parent.render();
    text = 'second';

    parent.render();

    const [child] = parent.children;
    expect(parent.children.length).toBe(1);
    expect(parent.getElement().contains(child.getElement())).toBe(true);
    expect(child.getElement().innerHTML).toBe('<p>second</p>');
    parent.destroy();
  });

  it('onKept() re-rendering the parent is a no-op thanks to the re-entrancy guard', () => {
    const log = [];
    const parent = new LoggingParent(log, {
      template: '<div data-component="a"></div>',
      children: (self) => [{
        selector: 'a',
        keep: 'a',
        factory: (el) => {
          const child = new LoggingChild({ mountTarget: el }, log, 'a', { onKept: () => parent.render() });
          self.children.push(child);
          return child;
        },
      }],
    });
    parent.render();
    log.length = 0;

    parent.render();

    expect(log.filter(entry => entry === 'parent:compose').length).toBe(1);
    expect(parent.children.length).toBe(1);
    parent.destroy();
  });

  it('onKept() sees restored focus on the detach-and-reinsert fallback path', () => {
    let focusedWhenKept;
    const parent = new LoggingParent([], {
      template: '<div data-component="a"></div>',
      children: (self) => [{
        selector: 'a',
        keep: 'a',
        factory: (el) => {
          const child = new LoggingChild({ mountTarget: el }, [], 'a', {
            onKept: (c) => { focusedWhenKept = document.activeElement === c.getElement().querySelector('input'); },
          });
          self.children.push(child);
          return child;
        },
      }],
    });
    parent.render();
    parent.children[0].getElement().querySelector('input').focus();

    parent.render();

    expect(focusedWhenKept).toBe(true);
    parent.destroy();
  });

  it('onKept() runs on the moveBefore path too, with the child already moved in place', () => {
    Element.prototype.moveBefore = function (node, child) {
      this.insertBefore(node, child);
    };

    try {
      let inPlaceWhenKept;
      const parent = new LoggingParent([], {
        childHooks: { a: { onKept: (child) => { inPlaceWhenKept = parent.getElement().contains(child.getElement()); } } },
      });
      parent.render();

      parent.render();

      expect(parent.children.map(child => child.keptCount)).toEqual([1, 1]);
      expect(inPlaceWhenKept).toBe(true);
      parent.destroy();
    } finally {
      delete Element.prototype.moveBefore;
    }
  });

  it('render() never creates the child placeholder of a nutinIf branch that is not taken', () => {
    const log = [];
    const parent = new LoggingParent(log, {
      template: html`${nutinIf(true, () => html`<div data-component="a"></div>`).nutinElse(html`<div data-component="b"></div>`)}`,
    });

    parent.render();

    expect(parent.children.map((child) => child.name)).toEqual(['a']);
    expect(log).toContain('a:render');
    expect(log).not.toContain('b:render');
    parent.destroy();
  });

  it('render() mounts one child per data-component placeholder in nutinFor items, with the same factory', () => {
    const log = [];
    const parent = new LoggingParent(log, {
      template: html`<ul>${nutinFor(['x', 'y', 'z'], (item) => html`<li data-item="${item}"><div data-component="a"></div></li>`)}</ul>`,
    });

    parent.render();

    expect(parent.children.length).toBe(3);
    expect(parent.children.every((child) => child.name === 'a')).toBe(true);
    expect(Array.from(parent.getElement().querySelectorAll('li'), (li) => li.querySelector('input.a') !== null))
      .toEqual([true, true, true]);
    parent.destroy();
  });
});
