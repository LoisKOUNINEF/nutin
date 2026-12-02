import {
  CONFIG_DEFAULTS, DEFAULT_PACKAGE_MANAGER, DEFAULT_PROJECT_NAME, DEFAULT_TYPE, EXTENSION_SURFACES, FEATURES, GLOBAL_NAME_PATTERN, INCOMPATIBLE_FEATURES,
  LANGUAGE_CODE_PATTERN, projectNameProblem,
} from './cli-options.js';
import type {
  Encapsulation, ExtensionBrowser, ExtensionSurface, Feature, Language, PackageManager, ProjectType,
} from './cli-options.js';

// Everything the visitor picks. Options a type doesn't get are kept (switching back restores them)
// and ignored by the outputs.
export interface ConfiguratorState {
  name: string;
  packageManager: PackageManager;
  lang: Language;
  type: ProjectType;
  surface: ExtensionSurface;
  features: Feature[];
  tailwind: boolean;
  i18n: string[];
  generateSEOFiles: boolean;
  trustedTypes: boolean;
  globalName: string | false;
  encapsulation: Encapsulation;
  browsers: ExtensionBrowser[];
}

export type StateField = 'name' | 'i18n' | 'globalName' | 'browsers';

export function defaultState(name = DEFAULT_PROJECT_NAME): ConfiguratorState {
  const webapp = CONFIG_DEFAULTS.webapp;
  return {
    name,
    packageManager: DEFAULT_PACKAGE_MANAGER,
    lang: 'ts',
    type: DEFAULT_TYPE,
    surface: EXTENSION_SURFACES[0],
    features: [],
    tailwind: webapp.tailwind,
    i18n: [],
    generateSEOFiles: false,
    trustedTypes: webapp.trustedTypes,
    globalName: false,
    encapsulation: 'light',
    browsers: ['chrome', 'firefox'],
  };
}

export function isCompatible(type: ProjectType, feature: Feature): boolean {
  return !INCOMPATIBLE_FEATURES[type][feature];
}

export function compatibleFeatures(type: ProjectType): Feature[] {
  return FEATURES.filter((feature) => isCompatible(type, feature));
}

// A new type: features it refuses are dropped, and trustedTypes takes its default (true for a widget).
export function withType(state: ConfiguratorState, type: ProjectType): ConfiguratorState {
  return {
    ...state,
    type,
    features: state.features.filter((feature) => isCompatible(type, feature)),
    trustedTypes: CONFIG_DEFAULTS[type].trustedTypes,
  };
}

// "en, fr" or "en fr" → ['en', 'fr'], without empties and duplicates.
export function parseLanguages(text: string): string[] {
  return [...new Set(text.split(/[\s,]+/).filter(Boolean))];
}

// What stops the outputs, per field: only the fields the type uses.
export function problemsOf(state: ConfiguratorState): Partial<Record<StateField, string>> {
  const problems: Partial<Record<StateField, string>> = {};
  const name = projectNameProblem(state.name);
  if (name) problems.name = name;
  if (state.type === 'webapp') {
    const bad = state.i18n.filter((code) => !LANGUAGE_CODE_PATTERN.test(code));
    if (bad.length) problems.i18n = `Not a language code: ${bad.join(', ')}.`;
  }
  if (state.type === 'widget' && state.globalName !== false && !GLOBAL_NAME_PATTERN.test(state.globalName)) {
    problems.globalName = 'Use a JavaScript identifier, like "NutinConfigurator".';
  }
  if (state.type === 'extension' && state.browsers.length === 0) {
    problems.browsers = 'Pick at least one browser.';
  }
  return problems;
}

// One section's choices back to the defaults (the starting state); the others stay.
// - project: name, type (with what a new type changes), surface, language, package manager;
// - features: none;
// - build: the options' defaults, for the current type (trustedTypes: true for a widget).
export function resetSection(state: ConfiguratorState, section: 'project' | 'features' | 'build', defaults: ConfiguratorState): ConfiguratorState {
  if (section === 'project') {
    const { name, packageManager, lang, type, surface } = defaults;
    const reset = { ...state, name, packageManager, lang, surface };
    return type === state.type ? reset : withType(reset, type);
  }
  if (section === 'features') return { ...state, features: [] };
  const { tailwind, i18n, generateSEOFiles, globalName, encapsulation, browsers } = defaults;
  return {
    ...state, tailwind, i18n: [...i18n], generateSEOFiles, globalName, encapsulation, browsers: [...browsers],
    trustedTypes: CONFIG_DEFAULTS[state.type].trustedTypes,
  };
}
