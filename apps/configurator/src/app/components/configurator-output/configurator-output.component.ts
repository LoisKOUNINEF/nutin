import { Component, html, nutinIf } from '../../../core/index.js';
import { projectOutputOf } from '../../model/build-commands.js';
import type { ProjectOutput } from '../../model/build-commands.js';
import type { ConfiguratorState } from '../../model/configurator-state.js';

export interface ConfiguratorOutputConfig {
  state: ConfiguratorState;
  uid: string;
}

// What the template reads: the output, computed once per state (null while a field has a problem).
interface OutputTemplateConfig {
  uid: string;
  output: ProjectOutput | null;
}

const templateFn = (config: OutputTemplateConfig) => html`__TEMPLATE_PLACEHOLDER__`;

// The commands and the nutin.config.js changes for a state, re-rendered on each change. Each <code>
// names its language (data-language: bash, javascript), for a host page that highlights them.
export class ConfiguratorOutputComponent extends Component<HTMLElement, OutputTemplateConfig> {
  constructor(mountTarget: HTMLElement, { state, uid }: ConfiguratorOutputConfig) {
    super({ templateFn, mountTarget, config: { uid, output: projectOutputOf(state) } });
  }

  public show(state: ConfiguratorState): void {
    this.config = { ...this.config, output: projectOutputOf(state) };
    this.render();
  }

  protected async _copy(what: string): Promise<void> {
    // The Copy buttons only show with an output, and the config one only with a snippet.
    const output = this.config.output!;
    const text = what === 'config' ? output.configSnippet! : output.commands.join('\n');
    let message = what === 'config' ? 'Copied the nutin.config.js changes.' : 'Copied the commands.';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      message = 'Couldn\'t copy: select the text and copy it.';
    }
    this.element.querySelector('[data-status]')!.textContent = message;
  }
}
