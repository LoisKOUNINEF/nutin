import { Component, html, nutinFor } from '../../../core/index.js';
import {
  DEFAULT_PROJECT_NAME, ENCAPSULATIONS, EXTENSION_BROWSERS, EXTENSION_SURFACES, LANGUAGES, FEATURES, INCOMPATIBLE_FEATURES, PACKAGE_MANAGERS, PROJECT_TYPES,
} from '../../model/cli-options.js';
import type { Feature, ProjectType } from '../../model/cli-options.js';
import { isCompatible, parseLanguages, problemsOf, resetSection, withType } from '../../model/configurator-state.js';
import type { ConfiguratorState, StateField } from '../../model/configurator-state.js';
import {
  BROWSER_LABELS, DOCS, ENCAPSULATION_LABELS, FEATURE_LABELS, LANGUAGE_LABELS, PACKAGE_MANAGER_LABELS, SURFACE_LABELS, TYPE_LABELS,
} from '../../model/labels.js';
import { widgetTagOf } from '../../model/widget-tag.js';
import { sectionChoices, sectionHasProblem } from '../../model/summaries.js';
import type { Section } from '../../model/summaries.js';

export interface ConfiguratorFormConfig {
  state: ConfiguratorState;
  // What the Reset buttons go back to: the starting state.
  defaults: ConfiguratorState;
  // Prefixes the ids and radio names: several configurators can share a page.
  uid: string;
  docsUrl: string;
  onChange: (state: ConfiguratorState) => void;
}

const templateFn = (config: ConfiguratorFormConfig) => html`__TEMPLATE_PLACEHOLDER__`;

const PROBLEM_FIELDS: StateField[] = ['name', 'i18n', 'globalName', 'browsers'];
const SECTIONS: Section[] = ['project', 'features', 'build'];
const RESET_MESSAGES: Record<Section | 'all', string> = {
  project: 'Project reset to defaults.',
  features: 'Features reset to defaults.',
  build: 'Build options reset to defaults.',
  all: 'All choices reset to defaults.',
};

// The form is rendered once, from the state: typing never re-renders it (focus and caret stay).
// Each input reads the whole form back into a state, then patches what depends on it in place.
export class ConfiguratorFormComponent extends Component<HTMLElement, ConfiguratorFormConfig> {
  constructor(mountTarget: HTMLElement, config: ConfiguratorFormConfig) {
    super({ templateFn, mountTarget, config });
  }

  protected override onAfterRender(): void {
    super.onAfterRender();
    this.#apply(this.config.state);
  }

  protected _update(): void {
    let state = this.#read();
    if (state.type !== this.config.state.type) {
      state = withType(state, state.type);
      this.#writeBack(state);
    }
    this.#setStatus('');
    this.#commit(state);
  }

  // A section's Reset (or Reset all): the controls show the reset state, focus stays on the button.
  protected _reset(section: Section | 'all'): void {
    const { defaults, state } = this.config;
    const reset = section === 'all' ? { ...defaults, features: [...defaults.features], i18n: [...defaults.i18n], browsers: [...defaults.browsers] } : resetSection(state, section, defaults);
    this.#writeBack(reset);
    this.#setStatus(RESET_MESSAGES[section]);
    this.#commit(reset);
  }

  #commit(state: ConfiguratorState): void {
    this.config = { ...this.config, state };
    this.#apply(state);
    this.config.onChange(state);
  }

  #setStatus(message: string): void {
    this.element.querySelector('[data-reset-status]')!.textContent = message;
  }

  #inputs(field: string): HTMLInputElement[] {
    return [...this.element.querySelectorAll<HTMLInputElement>(`[data-field="${field}"]`)];
  }

  #value(field: string): string {
    return this.#inputs(field)[0]!.value;
  }

  #checked(field: string): string[] {
    return this.#inputs(field).filter((input) => input.checked).map((input) => input.value);
  }

  #isChecked(field: string): boolean {
    return this.#inputs(field)[0]!.checked;
  }

  // A radio group's value: one is always checked (rendered from the state, and a radio can't be unchecked).
  #choice<T extends string>(field: string): T {
    return this.#checked(field)[0] as T;
  }

  #read(): ConfiguratorState {
    const globalName = this.#value('globalName').trim();
    return {
      // Empty: the CLI's default name, shown as the placeholder.
      name: this.#value('name').trim() || DEFAULT_PROJECT_NAME,
      packageManager: this.#choice('packageManager'),
      lang: this.#choice('lang'),
      type: this.#choice<ProjectType>('type'),
      surface: this.#choice('surface'),
      features: this.#checked('features') as Feature[],
      tailwind: this.#isChecked('tailwind'),
      i18n: parseLanguages(this.#value('i18n')),
      generateSEOFiles: this.#isChecked('generateSEOFiles'),
      trustedTypes: this.#isChecked('trustedTypes'),
      globalName: globalName || false,
      encapsulation: this.#choice('encapsulation'),
      browsers: this.#checked('browsers') as ConfiguratorState['browsers'],
    };
  }

  // The controls show a state that didn't come from them: a new type (features it refuses,
  // trustedTypes' default) or a reset. Every control, the way the template renders it.
  #writeBack(state: ConfiguratorState): void {
    const text: Record<string, string> = {
      name: state.name === DEFAULT_PROJECT_NAME ? '' : state.name,
      i18n: state.i18n.join(', '),
      globalName: state.globalName || '',
    };
    const chosen: Record<string, string[]> = {
      packageManager: [state.packageManager], lang: [state.lang], type: [state.type], surface: [state.surface],
      encapsulation: [state.encapsulation], features: state.features, browsers: state.browsers,
    };
    const flags: Record<string, boolean> = { tailwind: state.tailwind, generateSEOFiles: state.generateSEOFiles, trustedTypes: state.trustedTypes };
    this.element.querySelectorAll<HTMLInputElement>('[data-field]').forEach((input) => {
      const field = input.dataset.field!;
      if (field in text) input.value = text[field]!;
      else if (field in chosen) input.checked = chosen[field]!.includes(input.value);
      else input.checked = flags[field]!;
    });
  }

  #apply(state: ConfiguratorState): void {
    const root = this.element;
    root.querySelectorAll<HTMLElement>('[data-types]').forEach((element) => {
      element.hidden = !(element.dataset.types ?? '').split(' ').includes(state.type);
    });

    this.#inputs('features').forEach((input) => {
      const feature = input.value as Feature;
      const reason = INCOMPATIBLE_FEATURES[state.type][feature];
      input.disabled = !isCompatible(state.type, feature);
      root.querySelector(`[data-feature-note="${feature}"]`)!.textContent = reason ? `Not for a ${TYPE_LABELS[state.type].label.toLowerCase()}: ${reason}.` : FEATURE_LABELS[feature].hint;
    });

    const problems = problemsOf(state);
    PROBLEM_FIELDS.forEach((field) => {
      root.querySelector(`[data-problem="${field}"]`)!.textContent = problems[field] ?? '';
      this.#inputs(field).filter((input) => input.type === 'text').forEach((input) => {
        if (problems[field]) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      });
    });

    root.querySelector('[data-tag]')!.textContent = problems.name ? '-' : `<${widgetTagOf(state.name)}>`;

    // Each section's choices under its title, and a flag when one of its fields needs a fix.
    SECTIONS.forEach((section) => {
      const summary = root.querySelector(`[data-summary="${section}"]`)!;
      const problem = sectionHasProblem(state, section);
      summary.textContent = `${sectionChoices(state, section).join(' · ')}${problem ? ' · needs a fix' : ''}`;
      summary.classList.toggle('nutin-configurator__section-choices--problem', problem);
    });

    const typeDoc = root.querySelector<HTMLAnchorElement>('[data-type-doc]')!;
    typeDoc.href = `${this.config.docsUrl}${TYPE_LABELS[state.type].doc}`;
    typeDoc.textContent = `How do I create a ${TYPE_LABELS[state.type].label.toLowerCase()}?`;
  }
}
