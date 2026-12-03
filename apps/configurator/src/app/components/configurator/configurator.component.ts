import { WidgetComponent, assetUrl, html } from '../../../core/index.js';
import { defaultState } from '../../model/configurator-state.js';
import type { ConfiguratorState } from '../../model/configurator-state.js';

// The choices the host page hears about (projectchange): what its "how to build" snippets depend on.
const PROJECT_CHOICES = ['type', 'lang', 'packageManager'] as const;
import { ConfiguratorFormComponent } from '../configurator-form/configurator-form.component.js';
import { ConfiguratorOutputComponent } from '../configurator-output/configurator-output.component.js';
import { SizeReportComponent } from '../size-report/size-report.component.js';

// <nutin-configurator name="my-app" docs-url="https://www.nutin.dev">
// - name: the starting project name (the CLI's default, my-nutin-app).
// - docs-url: where the docs links point, without a trailing slash. "" links to the host's own /docs/....
// Events (besides the shell's ready and error): projectchange when the project type, language or package
// manager changes, detail { choices: { type, lang, packageManager }, changed: the keys that moved }.
export const configuratorAttributes = { name: 'string', docsUrl: 'string' } as const;
type ConfiguratorConfig = Nutin.WidgetConfig<typeof configuratorAttributes>;

const DEFAULT_DOCS_URL = 'https://www.nutin.dev';

const templateFn = () => html`__TEMPLATE_PLACEHOLDER__`;

let instances = 0;

// The root of each <nutin-configurator>: holds the visitor's choices, so a re-render (a changed
// attribute) rebuilds the form from them instead of resetting it.
export class ConfiguratorComponent extends WidgetComponent<ConfiguratorConfig> {
  #uid = `nutin-configurator-${++instances}`;
  #state: ConfiguratorState;
  #output: ConfiguratorOutputComponent | undefined;

  constructor(mountTarget: HTMLElement, config: ConfiguratorConfig) {
    super({ templateFn, mountTarget, config });
    this.#state = this.#defaults();
  }

  public override registerChildren(): Nutin.ComponentConfig[] {
    return [{
      selector: 'form',
      factory: (element) => new ConfiguratorFormComponent(element, {
        state: this.#state,
        defaults: this.#defaults(),
        uid: this.#uid,
        docsUrl: this.#docsUrl(),
        onChange: (state) => this.#onChange(state),
      }),
    }, {
      selector: 'output',
      factory: (element) => (this.#output = new ConfiguratorOutputComponent(element, { state: this.#state, uid: this.#uid })),
    }, {
      selector: 'sizes',
      factory: (element) => new SizeReportComponent(element, { docsUrl: this.#docsUrl(), origin: new URL(assetUrl('widget.js')).origin }),
    }];
  }

  // A new name attribute replaces the typed one; other choices stay.
  public override onConfigChanged(config: ConfiguratorConfig, changed: string[]): void {
    if (changed.includes('name') && config.name) this.#state = { ...this.#state, name: config.name };
    super.onConfigChanged(config, changed);
  }

  // The starting state: from the name attribute, else the CLI's default name.
  #defaults(): ConfiguratorState {
    return defaultState(this.config.name || undefined);
  }

  #docsUrl(): string {
    return (this.config.docsUrl ?? DEFAULT_DOCS_URL).replace(/\/+$/, '');
  }

  // A new project type, language or package manager is a projectchange event for the host page, from a
  // pick or a reset: one event, whatever moved (detail.changed). Other choices don't fire it.
  #onChange(state: ConfiguratorState): void {
    const changed = PROJECT_CHOICES.filter((key) => state[key] !== this.#state[key]);
    this.#state = state;
    this.#output?.show(state);
    if (!changed.length) return;
    const choices = { type: state.type, lang: state.lang, packageManager: state.packageManager };
    this.element.dispatchEvent(new CustomEvent('projectchange', { bubbles: true, composed: true, detail: { choices, changed } }));
  }
}
