import { AppEventBus, Component, I18nService, html } from '../../../core/index.js';
import { DEFAULT_PROJECT } from '../home-build/home-build.component.js';
import type { HomeProject } from '../home-build/home-build.component.js';
import { markdownLanguage } from '../../markdown/markdown-i18n.js';
import { SnippetComponent } from '../snippet/snippet.component.js';
import { loadConfigurator } from '../../helpers/configurator/load-configurator.helper.js';
import { PrismHighlighter } from '../../helpers/prism/prism-highlighter.js';

const t = (key: string) => I18nService.translate(`home-configurator.${key}`);

const templateFn = () => html`__TEMPLATE_PLACEHOLDER__`;

// How long the first open waits for the widget's ready event before going back to the defaults.
export const LOAD_TIMEOUT = 10_000;

type Mode = 'defaults' | 'loading' | 'open';

// The values projectchange may carry: anything else (another widget.js version, a bad event) is ignored.
const CHOICES: { [K in keyof HomeProject]: readonly string[] } = {
  type: ['webapp', 'extension', 'widget'] satisfies HomeProject['type'][],
  lang: ['ts', 'js'] satisfies HomeProject['lang'][],
  packageManager: ['npm', 'yarn', 'pnpm', 'bun'] satisfies HomeProject['packageManager'][],
};

// The widget's choices (projectchange's detail.choices), when every one is a known value.
function projectOf(choices: unknown): HomeProject | null {
  if (!choices || typeof choices !== 'object') return null;
  const { type, lang, packageManager } = choices as Record<string, unknown>;
  const valid = (key: keyof HomeProject, value: unknown) => typeof value === 'string' && CHOICES[key].includes(value);
  if (!valid('type', type) || !valid('lang', lang) || !valid('packageManager', packageManager)) return null;
  return { type, lang, packageManager } as HomeProject;
}

// "Create a project": the default commands, or the project configurator (<nutin-configurator>, a
// widget from another origin) in their place. widget.js loads on the first "Customize this command",
// with a spinner until the element is ready. If it fails (script error, widget error, or no ready in
// LOAD_TIMEOUT), the defaults come back with a note, and the button tries again. "Back to defaults"
// only hides the configurator: reopening keeps the visitor's choices and loads nothing. Back while it
// loads stops the timeout (the element keeps loading, and reopening waits for it again).
// The project the widget reports (projectchange: type, language, package manager) goes to "Start building"
// ('home:project') while it's open; anything else shows DEFAULT_PROJECT, as the default commands do.
export class HomeConfiguratorComponent extends Component {
  #mode: Mode = 'defaults';
  #widget: HTMLElement | undefined;
  #ready = false;
  #project: HomeProject = DEFAULT_PROJECT;
  #published: HomeProject = DEFAULT_PROJECT;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #highlighter: MutationObserver | undefined;
  // The <code> elements already highlighted: highlighting changes their children, which the observer
  // sees too. The widget re-renders its blocks as new elements, so each one is highlighted once.
  #highlighted = new WeakSet<HTMLElement>();

  constructor(mountTarget: HTMLElement) {
    super({ templateFn, mountTarget });
  }

  public override registerChildren(): Nutin.ComponentConfig[] {
    return [{
      selector: 'snippet-create',
      factory: (el) => new SnippetComponent(el, { content: 'npx @nutin/cli my-nutin-app', type: 'bash' }),
    }, {
      selector: 'snippet-run',
      factory: (el) => new SnippetComponent(el, { content: 'cd my-nutin-app\nnpm run serve # http://localhost:9090', type: 'bash' }),
    }];
  }

  protected override onBeforeDestroy(): void {
    clearTimeout(this.#timer);
    this.#highlighter?.disconnect();
  }

  protected _toggle(): void {
    if (this.#mode === 'defaults') {
      this.#open();
      return;
    }
    clearTimeout(this.#timer);
    this.#show('defaults');
  }

  #find<T extends HTMLElement = HTMLElement>(name: string): T {
    return this.element.querySelector<T>(`[data-${name}]`)!;
  }

  #open(): void {
    this.#find('note').textContent = '';
    if (this.#ready) {
      this.#show('open');
      return;
    }
    this.#show('loading');
    if (!this.#widget) this.#createWidget();
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#fail(), LOAD_TIMEOUT);
    loadConfigurator().catch(() => this.#fail());
  }

  // Listening before it's in the page: an element already defined fires ready as it connects.
  #createWidget(): void {
    const widget = document.createElement('nutin-configurator');
    // This site's own docs pages, in the current language (/en/docs/...): the widget's links
    // aren't localized at render like the site's own root-relative hrefs.
    const lang = markdownLanguage();
    widget.setAttribute('docs-url', lang ? `/${lang}` : '');
    widget.addEventListener('ready', () => {
      this.#ready = true;
      clearTimeout(this.#timer);
      if (this.#mode === 'loading') this.#show('open');
    });
    // Before ready, an error means it can't start. After, the widget reports its own errors.
    widget.addEventListener('error', () => {
      if (!this.#ready) this.#fail();
    });
    widget.addEventListener('projectchange', (event) => {
      const project = projectOf((event as CustomEvent<{ choices?: unknown }>).detail?.choices);
      if (!project) return;
      this.#project = project;
      this.#publish();
    });
    this.#widget = widget;
    this.#highlighter = new MutationObserver(() => this.#highlight(widget));
    this.#highlighter.observe(widget, { childList: true, subtree: true });
    this.#find('slot').appendChild(widget);
  }

  #fail(): void {
    clearTimeout(this.#timer);
    if (this.#ready || this.isDestroyed) return;
    // A retry starts from a new element.
    this.#highlighter?.disconnect();
    this.#widget?.remove();
    this.#widget = undefined;
    const wasLoading = this.#mode === 'loading';
    this.#show('defaults');
    if (wasLoading) this.#find('note').textContent = t('failed');
  }

  // The widget's code blocks, highlighted with this site's Prism and colours (it renders in the light
  // DOM, so the page can reach them; the widget itself ships no highlighter). Each <code> names its
  // language (data-language): javascript for the nutin.config.js excerpt, else shell (the commands, and
  // a widget.js from before data-language, still cached by a browser).
  #highlight(widget: HTMLElement): void {
    widget.querySelectorAll<HTMLElement>('pre code').forEach((code) => {
      if (this.#highlighted.has(code)) return;
      this.#highlighted.add(code);
      PrismHighlighter.highlightCode(code, code.dataset.language === 'javascript' ? 'javascript' : 'bash');
    });
  }

  #show(mode: Mode): void {
    this.#mode = mode;
    this.#find('defaults').hidden = mode !== 'defaults';
    this.#find('region').hidden = mode === 'defaults';
    this.#find('loading').hidden = mode !== 'loading';
    this.#find('slot').hidden = mode !== 'open';
    const toggle = this.#find<HTMLButtonElement>('toggle');
    toggle.setAttribute('aria-expanded', String(mode !== 'defaults'));
    toggle.textContent = t(mode === 'defaults' ? 'customize' : 'back');
    this.#publish();
  }

  #publish(): void {
    const project = this.#mode === 'open' ? this.#project : DEFAULT_PROJECT;
    const published = this.#published;
    if (this.isDestroyed) return;
    if (project.type === published.type && project.lang === published.lang && project.packageManager === published.packageManager) return;
    this.#published = project;
    AppEventBus.emit('home:project', project);
  }
}
