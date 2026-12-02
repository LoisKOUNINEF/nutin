import { HomeConfiguratorComponent, LOAD_TIMEOUT } from '#root/dist/src/app/components/home-configurator/home-configurator.component.js';
import { CONFIGURATOR_URL } from '#root/dist/src/app/helpers/configurator/load-configurator.helper.js';
import { markdownLanguage } from '#root/dist/src/app/markdown/markdown-i18n.js';
import { PrismHighlighter } from '#root/dist/src/app/helpers/prism/prism-highlighter.js';

function mount() {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const component = new HomeConfiguratorComponent(target);
  component.render();
  const find = (name) => component.element.querySelector(`[data-${name}]`);
  const toggle = () => find('toggle').click();
  return { component, find, toggle };
}

const scripts = () => [...document.head.querySelectorAll('script')].filter((script) => script.src === CONFIGURATOR_URL);
const widget = () => document.querySelector('nutin-configurator');

// A real load would run widget.js, which defines the element and fires ready as it connects.
async function settle() {
  await Promise.resolve();
  await Promise.resolve();
}

describe('HomeConfiguratorComponent', () => {
  let applySpy;

  beforeAll(() => {
    setupJsdom();
  });

  beforeEach(() => {
    applySpy = spyOn(PrismHighlighter, 'apply').andCallFake(() => {});
    useFakeTimers();
  });

  afterEach(() => {
    useRealTimers();
    applySpy.restore();
    document.body.innerHTML = '';
    scripts().forEach((script) => script.remove());
  });

  it('starts on the default commands, with nothing loaded', () => {
    const { component, find } = mount();
    expect(find('defaults').hidden).toBe(false);
    expect(find('region').hidden).toBe(true);
    expect(component.element.querySelectorAll('pre code').length).toBe(2);
    expect(component.element.textContent).toContain('npx @nutin/cli my-nutin-app');
    expect(component.element.textContent).toContain('cd my-nutin-app');
    expect(find('toggle').getAttribute('aria-expanded')).toBe('false');
    expect(find('toggle').getAttribute('aria-controls')).toBe(find('region').id);
    expect(scripts().length).toBe(0);
    expect(widget()).toBe(null);
  });

  it('a failed script load goes back to the defaults with a note; the button tries again', async () => {
    const { find, toggle } = mount();
    toggle();
    expect(find('defaults').hidden).toBe(true);
    expect(find('loading').hidden).toBe(false);
    expect(find('slot').hidden).toBe(true);
    expect(find('toggle').getAttribute('aria-expanded')).toBe('true');
    expect(scripts().length).toBe(1);
    expect(widget().getAttribute('docs-url')).toBe(markdownLanguage() ? `/${markdownLanguage()}` : '');

    scripts()[0].dispatchEvent(new Event('error'));
    await settle();
    expect(find('defaults').hidden).toBe(false);
    expect(find('region').hidden).toBe(true);
    expect(find('note').textContent).not.toBe('');
    expect(find('toggle').getAttribute('aria-expanded')).toBe('false');
    expect(scripts().length).toBe(0);
    expect(widget()).toBe(null);

    toggle();
    expect(find('note').textContent).toBe('');
    expect(scripts().length).toBe(1);
    expect(widget()).not.toBe(null);
    scripts()[0].dispatchEvent(new Event('error'));
    await settle();
  });

  it('no ready in time: the defaults come back with the note', async () => {
    const { find, toggle } = mount();
    toggle();
    advanceTimersByTime(LOAD_TIMEOUT - 1);
    expect(find('loading').hidden).toBe(false);
    advanceTimersByTime(1);
    expect(find('defaults').hidden).toBe(false);
    expect(find('note').textContent).not.toBe('');
    expect(widget()).toBe(null);
    scripts()[0].dispatchEvent(new Event('error'));
    await settle();
  });

  it('an error from the widget before ready fails the load; one after ready is the widget\'s own', async () => {
    const { find, toggle } = mount();
    toggle();
    widget().dispatchEvent(new Event('error'));
    expect(find('defaults').hidden).toBe(false);
    expect(find('note').textContent).not.toBe('');
    scripts()[0].dispatchEvent(new Event('error'));
    await settle();

    toggle();
    widget().dispatchEvent(new Event('ready'));
    widget().dispatchEvent(new Event('error'));
    expect(find('slot').hidden).toBe(false);
    expect(find('note').textContent).toBe('');
    scripts()[0].dispatchEvent(new Event('error'));
    await settle();
  });

  it('ready shows the widget; back and reopen keep it, and load nothing again', async () => {
    const { find, toggle } = mount();
    toggle();
    widget().dispatchEvent(new Event('ready'));
    expect(find('loading').hidden).toBe(true);
    expect(find('slot').hidden).toBe(false);
    expect(find('slot').contains(widget())).toBe(true);

    advanceTimersByTime(LOAD_TIMEOUT);
    expect(find('slot').hidden).toBe(false);

    toggle();
    expect(find('defaults').hidden).toBe(false);
    expect(find('region').hidden).toBe(true);
    expect(find('toggle').getAttribute('aria-expanded')).toBe('false');
    const kept = widget();

    toggle();
    expect(find('slot').hidden).toBe(false);
    expect(widget()).toBe(kept);
    expect(scripts().length).toBe(1);
    expect(document.querySelectorAll('nutin-configurator').length).toBe(1);
    scripts()[0].dispatchEvent(new Event('error'));
    await settle();
  });

  it('a ready while folded back keeps the defaults shown', async () => {
    const { find, toggle } = mount();
    toggle();
    toggle();
    widget().dispatchEvent(new Event('ready'));
    expect(find('defaults').hidden).toBe(false);
    expect(find('region').hidden).toBe(true);
    toggle();
    expect(find('slot').hidden).toBe(false);
    scripts()[0].dispatchEvent(new Event('error'));
    await settle();
  });

  it('destroyed while loading: the timeout does nothing', async () => {
    const { component, toggle } = mount();
    toggle();
    component.destroy();
    expect(() => advanceTimersByTime(LOAD_TIMEOUT)).not.toThrow();
    expect(getTimerCount()).toBe(0);
    scripts()[0].dispatchEvent(new Event('error'));
    await settle();
  });
});
