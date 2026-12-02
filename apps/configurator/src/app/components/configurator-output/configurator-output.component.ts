import { Component, html, nutinIf } from '../../../core/index.js';
import { buildCommands } from '../../model/build-commands.js';
import { buildConfigSnippet } from '../../model/config-snippet.js';
import { problemsOf } from '../../model/configurator-state.js';
import type { ConfiguratorState } from '../../model/configurator-state.js';

export interface ConfiguratorOutputConfig {
  state: ConfiguratorState;
  uid: string;
}

const isReady = (state: ConfiguratorState) => Object.keys(problemsOf(state)).length === 0;

const templateFn = (config: ConfiguratorOutputConfig) => html`__TEMPLATE_PLACEHOLDER__`;

// The commands and the nutin.config.js changes for a state, re-rendered on each change.
export class ConfiguratorOutputComponent extends Component<HTMLElement, ConfiguratorOutputConfig> {
  constructor(mountTarget: HTMLElement, config: ConfiguratorOutputConfig) {
    super({ templateFn, mountTarget, config });
  }

  public show(state: ConfiguratorState): void {
    this.config = { ...this.config, state };
    this.render();
  }

  protected async _copy(what: string): Promise<void> {
    const { state } = this.config;
    // The config block (and its button) only shows when there is a snippet.
    const text = what === 'config' ? buildConfigSnippet(state)! : buildCommands(state).join('\n');
    let message = what === 'config' ? 'Copied the nutin.config.js changes.' : 'Copied the commands.';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      message = 'Couldn\'t copy: select the text and copy it.';
    }
    this.element.querySelector('[data-status]')!.textContent = message;
  }
}
