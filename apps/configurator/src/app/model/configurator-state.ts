import {
  CONFIG_DEFAULTS, DEFAULT_PACKAGE_MANAGER, DEFAULT_PROJECT_NAME, DEFAULT_TYPE, EXTENSION_SURFACES, FEATURES, GLOBAL_NAME_PATTERN, INCOMPATIBLE_FEATURES,
  LANGUAGE_CODE_PATTERN, projectNameProblem,
} from './cli-options.js';
import type {
  Encapsulation, ExtensionBrowser, ExtensionSurface, Feature, Language, PackageManager, ProjectType,
} from './cli-options.js';

// Everything the visitor picks. Options a type doesn't get are kept (switching back restores them)
// and ignored by the outputs; only the features it refuses and trustedTypes change with the type (withType()).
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

// The fields that can have a problem (problemsOf()).
export type ProblemField = 'name' | 'i18n' | 'globalName' | 'browsers';
export type Problems = Partial<Record<ProblemField, string>>;

// The form's three foldable sections.
export type Section = 'project' | 'features' | 'build';
export const SECTIONS: Section[] = ['project', 'features', 'build'];

// The build options, as the form's controls name them (data-field).
export type BuildOption = 'tailwind' | 'i18n' | 'generateSEOFiles' | 'trustedTypes' | 'globalName' | 'encapsulation' | 'browsers';

export function defaultState(name = DEFAULT_PROJECT_NAME): ConfiguratorState {
  return {
    name,
    packageManager: DEFAULT_PACKAGE_MANAGER,
    lang: 'ts',
    type: DEFAULT_TYPE,
    surface: EXTENSION_SURFACES[0],
    features: [],
    tailwind: CONFIG_DEFAULTS[DEFAULT_TYPE].tailwind,
    i18n: [],
    generateSEOFiles: false,
    trustedTypes: defaultTrustedTypes(DEFAULT_TYPE),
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

// The picked features the state's type takes: the only ones the outputs use.
export function activeFeatures(state: ConfiguratorState): Feature[] {
  return state.features.filter((feature) => isCompatible(state.type, feature));
}

// trustedTypes' generated value (true for a widget), false for a type that isn't offered it.
export function defaultTrustedTypes(type: ProjectType): boolean {
  return CONFIG_DEFAULTS[type].trustedTypes ?? false;
}

// The build options a type offers: the nutin.config.js keys its generated file has (CONFIG_DEFAULTS).
export function buildOptionsOf(type: ProjectType): BuildOption[] {
  const defaults = CONFIG_DEFAULTS[type];
  const options: BuildOption[] = ['tailwind'];
  if (defaults.i18n) options.push('i18n');
  if (defaults.generateSEOFiles !== undefined) options.push('generateSEOFiles');
  if (defaults.trustedTypes !== undefined) options.push('trustedTypes');
  if (defaults.widget) options.push('globalName', 'encapsulation');
  if (defaults.extension) options.push('browsers');
  return options;
}

// A new type: features it refuses are dropped, and trustedTypes takes its default (true for a widget).
export function withType(state: ConfiguratorState, type: ProjectType): ConfiguratorState {
  return {
    ...state,
    type,
    features: state.features.filter((feature) => isCompatible(type, feature)),
    trustedTypes: defaultTrustedTypes(type),
  };
}

// "en, fr" or "en fr" → ['en', 'fr'], without empties and duplicates.
// Duplicates are kept: problemsOf() reports them, as the build refuses them (tools/utils/languages.js).
export function parseLanguages(text: string): string[] {
  return text.split(/[\s,]+/).filter(Boolean);
}

// What stops the outputs, per field: only the options the type offers (buildOptionsOf()).
export function problemsOf(state: ConfiguratorState): Problems {
  const problems: Problems = {};
  const options = buildOptionsOf(state.type);
  const name = projectNameProblem(state.name);
  if (name) problems.name = name;
  if (options.includes('i18n')) {
    const bad = state.i18n.filter((code) => !LANGUAGE_CODE_PATTERN.test(code));
    // Exact matches, as the build compares them: "fr" and "FR" are two codes.
    const repeated = [...new Set(state.i18n.filter((code, index) => state.i18n.indexOf(code) !== index))];
    if (bad.length) problems.i18n = `Not a language code: ${bad.join(', ')}.`;
    else if (repeated.length) problems.i18n = `Listed more than once: ${repeated.join(', ')}.`;
  }
  if (options.includes('globalName') && state.globalName !== false && !GLOBAL_NAME_PATTERN.test(state.globalName)) {
    problems.globalName = 'Use a JavaScript identifier, like "NutinConfigurator".';
  }
  if (options.includes('browsers') && state.browsers.length === 0) {
    problems.browsers = 'Pick at least one browser.';
  }
  return problems;
}

export function hasProblems(problems: Problems): boolean {
  return Object.keys(problems).length > 0;
}

// One section's choices back to the defaults (the starting state); the others stay. `all`: the
// defaults themselves, as a copy (the arrays aren't shared).
// - project: name, type (with what a new type changes), surface, language, package manager;
// - features: none;
// - build: the options' defaults, for the current type (trustedTypes: true for a widget).
export function resetSection(state: ConfiguratorState, section: Section | 'all', defaults: ConfiguratorState): ConfiguratorState {
  if (section === 'all') return { ...defaults, features: [...defaults.features], i18n: [...defaults.i18n], browsers: [...defaults.browsers] };
  if (section === 'project') {
    const { name, packageManager, lang, type, surface } = defaults;
    const reset = { ...state, name, packageManager, lang, surface };
    return type === state.type ? reset : withType(reset, type);
  }
  if (section === 'features') return { ...state, features: [] };
  const { tailwind, i18n, generateSEOFiles, globalName, encapsulation, browsers } = defaults;
  return {
    ...state, tailwind, i18n: [...i18n], generateSEOFiles, globalName, encapsulation, browsers: [...browsers],
    trustedTypes: defaultTrustedTypes(state.type),
  };
}

// The fields of a section the form shows for the state's type (a hidden option doesn't count).
function shownFields(state: ConfiguratorState, section: 'project' | 'build'): (keyof ConfiguratorState)[] {
  if (section === 'project') return ['name', 'type', ...(state.type === 'extension' ? ['surface' as const] : []), 'lang', 'packageManager'];
  return buildOptionsOf(state.type);
}

// Whether a section shows its defaults already: its Reset would change nothing shown. `all`: every section.
export function isSectionDefault(state: ConfiguratorState, section: Section | 'all', defaults: ConfiguratorState): boolean {
  if (section === 'all') return SECTIONS.every((each) => isSectionDefault(state, each, defaults));
  if (section === 'features') return activeFeatures(state).length === 0;
  const reset = resetSection(state, section, defaults);
  return shownFields(state, section).every((field) => sameValue(state[field], reset[field]));
}

// Values of the state: strings, booleans and arrays of strings, all JSON.
function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// Whether two states hold the same choices, whatever their keys' order.
export function sameState(a: ConfiguratorState, b: ConfiguratorState): boolean {
  return (Object.keys(a) as (keyof ConfiguratorState)[]).every((key) => sameValue(a[key], b[key]));
}
