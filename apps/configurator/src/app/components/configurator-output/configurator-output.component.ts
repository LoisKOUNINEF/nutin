import { Component, html, nutinIf } from '../../../core/index.js';
import { projectOutputOf } from '../../model/build-commands.js';
import type { ProjectCommands, ProjectOutput } from '../../model/build-commands.js';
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

type BlockKey = keyof ProjectCommands | 'config';

// What each block's Copy button says it copied.
const COPIED: Record<BlockKey, string> = {
  create: 'Copied the create command.',
  features: 'Copied the feature commands.',
  config: 'Copied the nutin.config.js changes.',
  run: 'Copied the run commands.',
};

// One titled code block with its Copy button.
const block = (uid: string, key: BlockKey, title: string, lines: string[], language = 'bash') => html`<div class="nutin-configurator__block">
    <div class="nutin-configurator__block-header">
      <h3 class="nutin-configurator__block-title" id="${uid}-${key}">${title}</h3>
      <button class="nutin-configurator__button" type="button" data-event="click:_copy:${key}">Copy</button>
    </div>
    <pre class="nutin-configurator__pre" tabindex="0" aria-labelledby="${uid}-${key}"><code data-language="${language}">${lines.join('\n')}</code></pre>
  </div>`;

const templateFn = (config: OutputTemplateConfig) => html`__TEMPLATE_PLACEHOLDER__`;

// A state's steps, like the website's "First steps", re-rendered on each change: create the project,
// add its features, apply the nutin.config.js changes, run it (the features and config blocks only
// when there are some). Each <code> names its language (data-language: bash, javascript), for a host
// page that highlights them.
export class ConfiguratorOutputComponent extends Component<HTMLElement, OutputTemplateConfig> {
  constructor(mountTarget: HTMLElement, { state, uid }: ConfiguratorOutputConfig) {
    super({ templateFn, mountTarget, config: { uid, output: projectOutputOf(state) } });
  }

  public show(state: ConfiguratorState): void {
    this.config = { ...this.config, output: projectOutputOf(state) };
    this.render();
  }

  protected async _copy(what: BlockKey): Promise<void> {
    // The Copy buttons only show with an output, and each one only with its block.
    const output = this.config.output!;
    const text = what === 'config' ? output.configSnippet! : output.commands[what].join('\n');
    let message = COPIED[what];
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      message = 'Couldn\'t copy: select the text and copy it.';
    }
    this.element.querySelector('[data-status]')!.textContent = message;
  }
}
