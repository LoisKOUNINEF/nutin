import { EXTENSION_BROWSERS } from './cli-options.js';
import { activeFeatures, buildOptionsOf, defaultTrustedTypes } from './configurator-state.js';
import type { ConfiguratorState, ProblemField, Problems, Section } from './configurator-state.js';
import {
  BROWSER_LABELS, FEATURE_LABELS, LANGUAGE_LABELS, PACKAGE_MANAGER_LABELS, SURFACE_LABELS, TYPE_LABELS,
} from './labels.js';

// The fields whose problems belong to each of the form's sections.
const SECTION_FIELDS: Record<Section, ProblemField[]> = {
  project: ['name'],
  features: [],
  build: ['i18n', 'globalName', 'browsers'],
};

// What a section's choices are, for the line under its title (shown folded or not).
export function sectionChoices(state: ConfiguratorState, section: Section): string[] {
  if (section === 'project') {
    return [
      state.name,
      TYPE_LABELS[state.type].label,
      ...(state.type === 'extension' ? [SURFACE_LABELS[state.surface]] : []),
      LANGUAGE_LABELS[state.lang],
      PACKAGE_MANAGER_LABELS[state.packageManager],
    ];
  }
  if (section === 'features') {
    const picked = activeFeatures(state);
    return picked.length ? picked.map((feature) => FEATURE_LABELS[feature].label) : ['None'];
  }
  // The build options the type offers that differ from its generated nutin.config.js.
  const offered = buildOptionsOf(state.type);
  const choices: string[] = [];
  if (state.tailwind) choices.push('Tailwind CSS');
  if (offered.includes('generateSEOFiles') && state.generateSEOFiles) choices.push('SEO files');
  if (offered.includes('trustedTypes') && state.trustedTypes !== defaultTrustedTypes(state.type)) {
    choices.push(state.trustedTypes ? 'Trusted Types' : 'Trusted Types off');
  }
  if (offered.includes('i18n') && state.i18n.length) choices.push(`i18n: ${state.i18n.join(', ')}`);
  if (offered.includes('encapsulation') && state.encapsulation === 'shadow') choices.push('Shadow DOM');
  if (offered.includes('encapsulation') && state.encapsulation === 'both') choices.push('Light + Shadow DOM');
  if (offered.includes('globalName') && state.globalName) choices.push(`Global: ${state.globalName}`);
  if (offered.includes('browsers') && state.browsers.length !== EXTENSION_BROWSERS.length) {
    choices.push(state.browsers.length ? `${state.browsers.map((browser) => BROWSER_LABELS[browser]).join(', ')} only` : 'No browser');
  }
  return choices.length ? choices : ['Defaults'];
}

// Whether one of the section's fields has a problem: flagged in its summary, which may be folded.
export function sectionHasProblem(problems: Problems, section: Section): boolean {
  return SECTION_FIELDS[section].some((field) => problems[field]);
}
