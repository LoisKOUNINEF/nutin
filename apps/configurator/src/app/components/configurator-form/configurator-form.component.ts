import { Component, html, nutinFor } from '../../../core/index.js';
import {
  DEFAULT_PROJECT_NAME, EXTENSION_BROWSERS, EXTENSION_SURFACES, FEATURES, INCOMPATIBLE_FEATURES, PACKAGE_MANAGERS, PROJECT_TYPES,
} from '../../model/cli-options.js';
import type { Feature, ProjectType } from '../../model/cli-options.js';
import { isCompatible, parseLanguages, problemsOf, withType } from '../../model/configurator-state.js';
import type { ConfiguratorState, StateField } from '../../model/configurator-state.js';
import {
  BROWSER_LABELS, DOCS, FEATURE_LABELS, PACKAGE_MANAGER_LABELS, SURFACE_LABELS, TYPE_LABELS,
} from '../../model/labels.js';
import { widgetTagOf } from '../../model/widget-tag.js';
import { sectionChoices, sectionHasProblem } from '../../model/summaries.js';
import type { Section } from '../../model/summaries.js';

export interface ConfiguratorFormConfig {
  state: ConfiguratorState;
  // Prefixes the ids and radio names: several configurators can share a page.
  uid: string;
  docsUrl: string;
  onChange: (state: ConfiguratorState) => void;
}

const templateFn = (config: ConfiguratorFormConfig) => html`__TEMPLATE_PLACEHOLDER__`;

const PROBLEM_FIELDS: StateField[] = ['name', 'i18n', 'globalName', 'browsers'];
const SECTIONS: Section[] = ['project', 'features', 'build'];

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
    this.config = { ...this.config, state };
    this.#apply(state);
    this.config.onChange(state);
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

  // A new type changes other values (features it refuses, trustedTypes' default): the controls follow.
  #writeBack(state: ConfiguratorState): void {
    this.#inputs('features').forEach((input) => { input.checked = state.features.includes(input.value as Feature); });
    this.#inputs('trustedTypes').forEach((input) => { input.checked = state.trustedTypes; });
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
    typeDoc.textContent = `How to create a ${TYPE_LABELS[state.type].label.toLowerCase()}`;
  }
}
