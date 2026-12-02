import { CONFIG_DEFAULTS, EXTENSION_BROWSERS } from './cli-options.js';
import { isCompatible, problemsOf } from './configurator-state.js';
import type { ConfiguratorState, StateField } from './configurator-state.js';
import { BROWSER_LABELS, FEATURE_LABELS, PACKAGE_MANAGER_LABELS, SURFACE_LABELS, TYPE_LABELS } from './labels.js';

// The form's three foldable sections, and the fields whose problems belong to each.
export type Section = 'project' | 'features' | 'build';

const SECTION_FIELDS: Record<Section, StateField[]> = {
  project: ['name'],
  features: [],
  build: ['i18n', 'globalName', 'browsers'],
};

// What a section's choices are, for the line under its title (shown folded or not).
export function sectionChoices(state: ConfiguratorState, section: Section): string[] {
  if (section === 'project') {
    return [
      state.name || 'no name',
      TYPE_LABELS[state.type].label,
      ...(state.type === 'extension' ? [SURFACE_LABELS[state.surface]] : []),
      state.lang === 'ts' ? 'TypeScript' : 'JavaScript',
      PACKAGE_MANAGER_LABELS[state.packageManager],
    ];
  }
  if (section === 'features') {
    const picked = state.features.filter((feature) => isCompatible(state.type, feature));
    return picked.length ? picked.map((feature) => FEATURE_LABELS[feature].label) : ['None'];
  }
  const defaults = CONFIG_DEFAULTS[state.type];
  const choices: string[] = [];
  if (state.tailwind) choices.push('Tailwind CSS');
  if (state.type === 'webapp') {
    if (state.i18n.length) choices.push(`Languages: ${state.i18n.join(', ')}`);
    if (state.generateSEOFiles) choices.push('SEO files');
  }
  if (state.type !== 'widget' && state.trustedTypes !== defaults.trustedTypes) choices.push('Trusted Types');
  if (state.type === 'widget') {
    if (state.encapsulation === 'shadow') choices.push('Shadow DOM');
    if (state.globalName) choices.push(`Global: ${state.globalName}`);
  }
  if (state.type === 'extension' && state.browsers.length !== EXTENSION_BROWSERS.length) {
    choices.push(state.browsers.length ? `${state.browsers.map((browser) => BROWSER_LABELS[browser]).join(', ')} only` : 'No browser');
  }
  return choices.length ? choices : ['Defaults'];
}

// Whether one of the section's fields has a problem: flagged in its summary, which may be folded.
export function sectionHasProblem(state: ConfiguratorState, section: Section): boolean {
  const problems = problemsOf(state);
  return SECTION_FIELDS[section].some((field) => problems[field]);
}
