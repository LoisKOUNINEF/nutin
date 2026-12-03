import { HomeConfiguratorComponent, LOAD_TIMEOUT } from '#root/dist/src/app/components/home-configurator/home-configurator.component.js';
import { CONFIGURATOR_URL } from '#root/dist/src/app/helpers/configurator/load-configurator.helper.js';
import { markdownLanguage } from '#root/dist/src/app/markdown/markdown-i18n.js';
import { PrismHighlighter } from '#root/dist/src/app/helpers/prism/prism-highlighter.js';
import { AppEventBus } from '#root/dist/src/core/index.js';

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

  it('back while loading stops the timeout: the element stays, and reopening waits for it again', async () => {
    const { find, toggle } = mount();
    toggle();
    const loading = widget();
    toggle();
    advanceTimersByTime(LOAD_TIMEOUT);
    expect(widget()).toBe(loading);
    expect(find('note').textContent).toBe('');

    toggle();
    expect(find('loading').hidden).toBe(false);
    expect(widget()).toBe(loading);
    expect(scripts().length).toBe(1);
    widget().dispatchEvent(new Event('ready'));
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

  it('sends the widget\'s project to "Start building" while open, the defaults otherwise', async () => {
    const projects = [];
    const record = (project) => projects.push(project);
    AppEventBus.subscribe('home:project', record);
    const DEFAULTS = { type: 'webapp', lang: 'ts', packageManager: 'npm' };
    const projectchange = (choices, target = widget()) => target.dispatchEvent(new CustomEvent('projectchange', { bubbles: true, detail: { choices, changed: [] } }));
    const { component, toggle } = mount();
    try {
      toggle();
      widget().dispatchEvent(new Event('ready'));
      expect(projects).toEqual([]);
      projectchange({ type: 'extension', lang: 'ts', packageManager: 'npm' });
      projectchange({ type: 'nope', lang: 'ts', packageManager: 'npm' });
      projectchange({ type: 'widget', lang: 'rust', packageManager: 'npm' });
      projectchange({ type: 'widget', lang: 'ts', packageManager: 'cargo' });
      projectchange(undefined);
      expect(projects).toEqual([{ type: 'extension', lang: 'ts', packageManager: 'npm' }]);
      projectchange({ type: 'extension', lang: 'js', packageManager: 'pnpm' });
      expect(projects[1]).toEqual({ type: 'extension', lang: 'js', packageManager: 'pnpm' });
      // Back: the default commands, so the default project; reopening brings the widget's back.
      toggle();
      expect(projects[2]).toEqual(DEFAULTS);
      projectchange({ type: 'widget', lang: 'js', packageManager: 'bun' });
      expect(projects.length).toBe(3);
      toggle();
      expect(projects[3]).toEqual({ type: 'widget', lang: 'js', packageManager: 'bun' });
      // The same project again is not sent again.
      projectchange({ type: 'widget', lang: 'js', packageManager: 'bun' });
      expect(projects.length).toBe(4);
      const kept = widget();
      component.destroy();
      projectchange(DEFAULTS, kept);
      expect(projects.length).toBe(4);
    } finally {
      AppEventBus.off('home:project', record);
      scripts()[0].dispatchEvent(new Event('error'));
      await settle();
    }
  });

  it('highlights the widget\'s code blocks with the site\'s Prism, each new block once, by its language', async () => {
    const languages = [];
    window.Prism = {
      languages: { bash: {}, javascript: {} },
      tokenize: (text, grammar) => {
        languages.push(grammar === window.Prism.languages.javascript ? 'javascript' : 'bash');
        return [{ type: 'word', content: text }];
      },
    };
    const { component, toggle } = mount();
    try {
      toggle();
      widget().innerHTML = '<pre><code data-language="bash">npx @nutin/cli my-nutin-app -p npm</code></pre><pre><code data-language="javascript">export default {}</code></pre><pre><code data-language="python">print()</code></pre>';
      await settle();
      const [commands, config, unknown] = widget().querySelectorAll('code');
      // Only the two grammars the site loads: anything else is shell.
      expect([commands.dataset.prismLanguage, config.dataset.prismLanguage, unknown.dataset.prismLanguage]).toEqual(['bash', 'javascript', 'bash']);
      expect(commands.querySelector('.token.word').textContent).toBe('npx @nutin/cli my-nutin-app -p npm');
      expect(languages).toEqual(['bash', 'javascript', 'bash']);

      // A re-render: only the new block.
      widget().querySelector('pre').replaceWith(Object.assign(document.createElement('pre'), { innerHTML: '<code>cd shop</code>' }));
      await settle();
      expect(languages).toEqual(['bash', 'javascript', 'bash', 'bash']);
      expect(widget().querySelector('code').dataset.prismLanguage).toBe('bash');

      const kept = widget();
      component.destroy();
      kept.querySelector('pre').replaceWith(Object.assign(document.createElement('pre'), { innerHTML: '<code>cd blog</code>' }));
      await settle();
      expect(languages.length).toBe(4);
    } finally {
      delete window.Prism;
      scripts()[0]?.dispatchEvent(new Event('error'));
      await settle();
    }
  });
});
