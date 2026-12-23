import { A11yDemoComponentsComponent } from '#root/dist/src/app/components/a11y-elements/a11y-demo-components/a11y-demo-components.component.js';
import { I18nService, Navigation } from '#root/dist/src/core/index.js';

const t = (key) => I18nService.translate(`a11y-demo-components.${key}`);

const ELEMENTS = [
  'a11y-anchor', 'a11y-avatar', 'a11y-button', 'a11y-card-link', 'a11y-checkbox', 'a11y-checkbox-group', 'a11y-file-input', 'a11y-focusable',
  'a11y-input', 'a11y-label', 'a11y-live-region', 'a11y-picture', 'a11y-progress', 'a11y-radio-group', 'a11y-reorder',
  'a11y-select', 'a11y-skeleton', 'a11y-spinner', 'a11y-switch', 'a11y-tabs', 'a11y-textarea', 'a11y-toolbar', 'a11y-tree',
  'a11y-visually-hidden',
];

function mount() {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const component = new A11yDemoComponentsComponent(target);
  component.render();
  return component;
}

describe('A11yDemoComponentsComponent', () => {
  beforeAll(() => {
    setupJsdom();
  });

  it('showcases every accessibility component', () => {
    const component = mount();
    for (const tag of ELEMENTS) {
      expect(component.element.querySelector(tag)).toBeTruthy();
    }
    // One section per element, plus the getValue()/setValue() one.
    expect(component.element.querySelectorAll('.a11y-demo__section').length).toBe(ELEMENTS.length + 1);
    component.destroy();
  });

  // <a11y-button> isn't upgraded under jsdom: these check the attributes it reads.
  it('makes the order button available once the terms are accepted, and unavailable again after', () => {
    const component = mount();
    const order = component.element.querySelector('#a11y-demo-order');
    const terms = component.element.querySelector('#a11y-demo-order-terms');
    const heard = component.element.querySelector('#a11y-demo-order-heard');
    expect(order.getAttribute('disabled-reason')).toBe(t('button-reason'));
    expect(heard.textContent).toBe(t('button-heard-unavailable'));

    terms.click();
    expect(order.hasAttribute('disabled-reason')).toBe(false);
    expect(heard.textContent).toBe(t('button-heard-available'));

    terms.click();
    expect(order.getAttribute('disabled-reason')).toBe(t('button-reason'));
    expect(heard.textContent).toBe(t('button-heard-unavailable'));
    component.destroy();
  });

  it('keeps the order button busy until the order is placed', () => {
    useFakeTimers();
    try {
      const component = mount();
      const order = component.element.querySelector('#a11y-demo-order');
      const status = component.element.querySelector('#a11y-demo-order-status');
      component.element.querySelector('#a11y-demo-order-terms').click();
      order.querySelector('button').click();
      expect(order.hasAttribute('busy')).toBe(true);
      expect(component.element.querySelector('#a11y-demo-order-heard').textContent).toBe(t('button-busy'));

      advanceTimersByTime(2500);
      expect(order.hasAttribute('busy')).toBe(false);
      expect(status.textContent).toBe(t('button-ordered'));

      component.element.querySelector('#a11y-demo-order-terms').click();
      expect(status.textContent).toBe('');
      component.destroy();
    } finally {
      useRealTimers();
    }
  });

  it('drops a pending order on destroy', () => {
    useFakeTimers();
    try {
      const component = mount();
      const order = component.element.querySelector('#a11y-demo-order');
      const status = component.element.querySelector('#a11y-demo-order-status');
      component.element.querySelector('#a11y-demo-order-terms').click();
      order.querySelector('button').click();
      component.destroy();
      advanceTimersByTime(2500);
      expect(status.textContent).toBe('');
      expect(order.hasAttribute('busy')).toBe(true);
    } finally {
      useRealTimers();
    }
  });

  it('steps the progress value by 20 and wraps back to 0 after 100', () => {
    const component = mount();
    const progress = component.element.querySelector('#a11y-demo-progress');
    const button = component.element.querySelector('[data-event="click:stepProgress"]');

    button.click();
    expect(progress.getAttribute('value')).toBe('60');
    button.click();
    button.click();
    expect(progress.getAttribute('value')).toBe('100');
    button.click();
    expect(progress.getAttribute('value')).toBe('0');
    component.destroy();
  });

  it('counts focusable activations', () => {
    const component = mount();
    component.element.querySelector('a11y-focusable').click();
    component.element.querySelector('a11y-focusable').click();
    expect(component.element.querySelector('#a11y-demo-focusable-count').textContent).toBe('2');
    component.destroy();
  });

  it('routes the card links through the SPA router and counts the in-card button separately', () => {
    const navigateSpy = spyOn(Navigation, 'navigateTo').andCallFake(() => {});
    const component = mount();
    try {
      const links = component.element.querySelectorAll('a11y-card-link a[href]');
      expect([...links].map((link) => link.getAttribute('href'))).toEqual(['/a11y-elements/demo/overlays', '/guides/a11y-elements']);
      links[1].click();
      expect(navigateSpy.lastCall[0]).toBe('/guides/a11y-elements');

      component.element.querySelector('[data-event="click:countCardLinkButton"]').click();
      expect(component.element.querySelector('#a11y-demo-card-link-count').textContent).toBe('1');
      expect(navigateSpy.callCount).toBe(1);
    } finally {
      navigateSpy.restore();
    }
    component.destroy();
  });

  it('keeps a valid demo form submit in the page, resets it and reports it', () => {
    const component = mount();
    const form = component.element.querySelector('form');
    const email = form.querySelector('input[type="email"]');
    email.value = 'jane@example.com';
    form.querySelector('input[name="a11y-demo-username"]').value = 'jane';

    const event = new window.Event('submit', { cancelable: true });
    form.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(email.value).toBe('');
    expect(component.element.querySelector('#a11y-demo-form-status').textContent).not.toBe('');
    component.destroy();
  });

  // minlength never applies to an empty value, so without required an empty
  // username would be valid and submit. jsdom can't check tooShort (it only
  // fires on user edits), so this guards the markup instead.
  it('makes the username required on top of its minlength', () => {
    const component = mount();
    const host = component.element.querySelector('#a11y-demo-username');
    const input = host.querySelector('input');
    expect(input.required).toBe(true);
    expect(input.minLength).toBe(3);
    expect(host.getAttribute('value-missing-message')).toBeTruthy();
    component.destroy();
  });

  it('gives the username field a validator rejecting spaces', () => {
    const component = mount();
    const [noSpaces] = component.element.querySelector('#a11y-demo-username').validators;
    expect(noSpaces('jane doe')).toBeTruthy();
    expect(noSpaces('jane')).toBe(null);
    component.destroy();
  });

  it('routes its back link through the SPA router', () => {
    const navigateSpy = spyOn(Navigation, 'navigateTo').andCallFake(() => {});
    const component = mount();
    try {
      component.element.querySelector('.a11y-demo__back').click();
    } finally {
      navigateSpy.restore();
    }
    expect(navigateSpy.lastCall[0]).toBe('/a11y-elements');
    component.destroy();
  });

  it('rejects usernames containing whitespace', () => {
    const component = mount();
    const [validator] = component.element.querySelector('#a11y-demo-username').validators;
    expect(validator('lois')).toBe(null);
    expect(typeof validator('lois k')).toBe('string');
    component.destroy();
  });

  it('reports user tab changes through the tabs onChange', () => {
    const component = mount();
    const tabs = component.element.querySelector('#a11y-demo-tabs');
    expect(typeof tabs.onChange).toBe('function');
    tabs.onChange('shortcuts');
    expect(component.element.querySelector('#a11y-demo-tabs-status').textContent).toContain('shortcuts');
    component.destroy();
  });

  it('links the first tab panel to an element in a hidden panel', () => {
    const component = mount();
    const link = component.element.querySelector('[data-panel="overview"] a[href^="#"]');
    const target = component.element.querySelector(link.getAttribute('href'));
    expect(target.closest('[data-panel]').getAttribute('data-panel')).toBe('shortcuts');
    component.destroy();
  });

  // The elements aren't upgraded under jsdom: stub the ValueElement methods.
  it('reads every value element, and resets them silently to their initial values', () => {
    const component = mount();
    const ids = ['a11y-demo-toppings', 'a11y-demo-plan', 'a11y-demo-framework', 'a11y-demo-notifications'];
    const set = {};
    for (const id of ids) {
      const element = component.element.querySelector(`#${id}`);
      element.getValue = () => (id in set ? set[id] : `${id}-value`);
      element.setValue = (value) => { set[id] = value; };
    }

    component.element.querySelector('[data-event="click:readValues"]').click();
    const output = component.element.querySelector('#a11y-demo-values-output');
    expect(output.textContent).toContain('a11y-checkbox-group: "a11y-demo-toppings-value"');
    expect(output.textContent.split('\n').length).toBe(4);

    component.element.querySelector('[data-event="click:resetValues"]').click();
    expect(set).toEqual({
      'a11y-demo-toppings': [], 'a11y-demo-plan': 'basic', 'a11y-demo-framework': 'nutin', 'a11y-demo-notifications': true,
    });
    expect(output.textContent).toContain('a11y-switch: true');
    expect(component.element.querySelector('#a11y-demo-values-change').textContent).toBe('');
    component.destroy();
  });

  it('shows the last onChange of any value element', () => {
    const component = mount();
    component.element.querySelector('#a11y-demo-plan').onChange('pro');
    expect(component.element.querySelector('#a11y-demo-values-change').textContent).toBe('a11y-radio-group: "pro"');
    component.destroy();
  });

  it('starts the reset values in sync with the template', () => {
    const component = mount();
    const root = component.element;
    expect(root.querySelector('#a11y-demo-plan input:checked').value).toBe('basic');
    expect(root.querySelector('#a11y-demo-framework select').value).toBe('nutin');
    expect(root.querySelector('#a11y-demo-notifications input').checked).toBe(true);
    expect(root.querySelectorAll('#a11y-demo-toppings input:checked').length).toBe(0);
    component.destroy();
  });
  // The elements aren't upgraded under jsdom: dispatch the events <a11y-reorder> would fire.
  it('renders each order <a11y-reorder> reports, and shows the one to keep', () => {
    const component = mount();
    const reorder = component.element.querySelector('#a11y-demo-reorder');
    const keys = () => [...reorder.querySelectorAll('[data-reorder-item]')].map((item) => item.getAttribute('data-reorder-item'));
    const fire = (type, order) => reorder.dispatchEvent(new window.CustomEvent(`a11y-reorder-${type}`, { detail: { order } }));
    const saved = component.element.querySelector('#a11y-demo-reorder-order');
    const initial = saved.textContent;
    expect(initial).toBe(keys().join(', '));

    fire('move', ['mushrooms', 'cheese', 'olives', 'anchovies']);
    expect(keys()).toEqual(['mushrooms', 'cheese', 'olives', 'anchovies']);
    expect(saved.textContent).toBe(initial);

    fire('cancel', ['cheese', 'mushrooms', 'olives', 'anchovies']);
    expect(keys()).toEqual(['cheese', 'mushrooms', 'olives', 'anchovies']);

    fire('change', ['anchovies', 'cheese', 'mushrooms', 'olives']);
    expect(keys()).toEqual(['anchovies', 'cheese', 'mushrooms', 'olives']);
    expect(saved.textContent).toBe('anchovies, cheese, mushrooms, olives');
    component.destroy();
  });

  it('renders the lazy folder of the files tree when it first opens, once', () => {
    const component = mount();
    const tree = component.element.querySelector('#a11y-demo-tree-files');
    const assets = tree.querySelector('[data-tree-item="src/assets"]');
    expect(assets.querySelector('[data-tree-group]')).toBe(null);

    tree.onToggle(assets, false);
    expect(assets.querySelector('[data-tree-group]')).toBe(null);
    tree.onToggle(assets, true);
    tree.onToggle(assets, true);
    expect(assets.querySelectorAll(':scope > [data-tree-group]').length).toBe(1);
    const children = [...assets.querySelectorAll('[data-tree-item]')];
    expect(children.map((item) => item.getAttribute('data-tree-item'))).toEqual(['src/assets/images', 'src/assets/images/favicon.ico']);
    expect(children.map((item) => item.querySelector('[data-tree-label]').textContent)).toEqual(['images/', 'favicon.ico']);
    // images/ is a folder: a toggle, and its own group holding favicon.ico.
    const images = children[0];
    expect(images.querySelector(':scope > [data-tree-label] > [data-tree-toggle]')).toBeTruthy();
    expect(images.querySelector(':scope > [data-tree-group] > [data-tree-item="src/assets/images/favicon.ico"]')).toBeTruthy();

    tree.onToggle(tree.querySelector('[data-tree-item="src/app"]'), true);
    expect(tree.querySelector('[data-tree-item="src/app"]').querySelectorAll('[data-tree-group]').length).toBe(1);
    component.destroy();
  });

  it('reports tree activations and multiple selections', () => {
    const component = mount();
    const files = component.element.querySelector('#a11y-demo-tree-files');
    files.onActivate(files.querySelector('[data-tree-item="src/app/main.ts"]'));
    expect(component.element.querySelector('#a11y-demo-tree-files-status').textContent).toContain('src/app/main.ts');

    const toppings = component.element.querySelector('#a11y-demo-tree-toppings');
    expect(toppings.getAttribute('selection')).toBe('multiple');
    toppings.onChange('olives', ['mozzarella', 'olives']);
    expect(component.element.querySelector('#a11y-demo-tree-toppings-status').textContent).toBe('mozzarella, olives');
    component.destroy();
  });

  it('expands and collapses the files tree through its methods', () => {
    const component = mount();
    const tree = component.element.querySelector('#a11y-demo-tree-files');
    const calls = [];
    tree.expandAll = () => calls.push('expand');
    tree.collapseAll = () => calls.push('collapse');
    component.element.querySelector('[data-event="click:expandFiles"]').click();
    component.element.querySelector('[data-event="click:collapseFiles"]').click();
    expect(calls).toEqual(['expand', 'collapse']);
    component.destroy();
  });

  it('announces the cart count through the live region, again on repeat', () => {
    const component = mount();
    const region = component.element.querySelector('#a11y-demo-live-region');
    expect(region.textContent).toBe('');
    const announced = [];
    region.announce = (text) => announced.push(text);
    component.element.querySelector('[data-event="click:addToCart"]').click();
    component.element.querySelector('[data-event="click:addToCart"]').click();
    component.element.querySelector('[data-event="click:repeatCart"]').click();
    expect(announced.length).toBe(3);
    expect(announced[2]).toBe(announced[1]);
    component.destroy();
  });

  it('toggles the toolbar formats as pressed buttons on the note', () => {
    const component = mount();
    const note = component.element.querySelector('#a11y-demo-toolbar-note');
    const bold = component.element.querySelector('[data-event="click:toggleFormat:bold,@target"]');
    const italic = component.element.querySelector('[data-event="click:toggleFormat:italic,@target"]');

    bold.click();
    expect(bold.getAttribute('aria-pressed')).toBe('true');
    expect(italic.getAttribute('aria-pressed')).toBe('false');
    expect(note.classList.contains('a11y-demo__toolbar-note--bold')).toBe(true);
    expect(note.classList.contains('a11y-demo__toolbar-note--italic')).toBe(false);

    bold.click();
    expect(bold.getAttribute('aria-pressed')).toBe('false');
    expect(note.classList.contains('a11y-demo__toolbar-note--bold')).toBe(false);
    component.destroy();
  });

  it('switches the toolbar orientation through its attribute', () => {
    const component = mount();
    const toolbar = component.element.querySelector('#a11y-demo-toolbar');
    const button = component.element.querySelector('[data-event="click:toggleToolbarOrientation:@target"]');
    expect(toolbar.hasAttribute('orientation')).toBe(false);

    button.click();
    expect(toolbar.getAttribute('orientation')).toBe('vertical');
    expect(button.getAttribute('aria-pressed')).toBe('true');

    button.click();
    expect(toolbar.hasAttribute('orientation')).toBe(false);
    expect(button.getAttribute('aria-pressed')).toBe('false');
    component.destroy();
  });

  it('checks the picked size in the toolbar menu and resizes the note', () => {
    const component = mount();
    const menu = document.getElementById('a11y-demo-toolbar-size-menu');
    const note = component.element.querySelector('#a11y-demo-toolbar-note');
    const [normal, large] = menu.querySelectorAll('[role="menuitemradio"]');

    large.click();
    expect(large.getAttribute('aria-checked')).toBe('true');
    expect(normal.getAttribute('aria-checked')).toBe('false');
    expect(note.classList.contains('a11y-demo__toolbar-note--large')).toBe(true);

    normal.click();
    expect(normal.getAttribute('aria-checked')).toBe('true');
    expect(large.getAttribute('aria-checked')).toBe('false');
    expect(note.classList.contains('a11y-demo__toolbar-note--large')).toBe(false);
    component.destroy();
  });

  it('removes the toolbar size menu on destroy, even once portaled to <body>', () => {
    const component = mount();
    // What the dropdown does once its chunk defines it.
    document.body.appendChild(document.getElementById('a11y-demo-toolbar-size-menu'));
    component.destroy();
    expect(document.getElementById('a11y-demo-toolbar-size-menu')).toBe(null);
  });
});
