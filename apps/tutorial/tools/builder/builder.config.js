import process from 'process';
import nutinConfig from '../../nutin.config.js';
import { errorExit, UserError } from '../utils/index.js';
import { NATIVE_CLASS_FEATURES } from './core/prod-bundle/bundle-options.js';
// Validates "i18n" on load (an invalid value stops the build there).
import { I18N_ENABLED, LANGUAGES, DEFAULT_LANGUAGE, I18N_LISTS_NO_LANGUAGE } from '../utils/languages.js';

function validateConfig(config) {
  if (!config || typeof config !== 'object') {
    errorExit(new UserError('nutin.config.js must export a default object.'), 'builder.config');
  }
  if (!config.builder || typeof config.builder !== 'object') {
    errorExit(new UserError('nutin.config.js is missing the required "builder" object.'), 'builder.config');
  }
  if (!Array.isArray(config.builder.sass?.paths)) {
    errorExit(new UserError('nutin.config.js is missing "builder.sass.paths" (expected an array).'), 'builder.config');
  }
  if (!config.builder.esbuild || typeof config.builder.esbuild !== 'object') {
    errorExit(new UserError('nutin.config.js is missing the required "builder.esbuild" object.'), 'builder.config');
  }
  validateLowerClassFeatures(config.builder.esbuild.lowerClassFeatures);
  if (config.trustedTypes !== undefined && typeof config.trustedTypes !== 'boolean') {
    errorExit(new UserError(`nutin.config.js "trustedTypes" must be true or false (got ${JSON.stringify(config.trustedTypes)}).`), 'builder.config');
  }
}

// Optional, not in the generated nutin.config.js: the class features to lower for the target
// (see NATIVE_CLASS_FEATURES).
function validateLowerClassFeatures(lowered) {
  if (lowered === undefined) return;
  const valid = `expected an array of: ${NATIVE_CLASS_FEATURES.join(', ')}`;
  if (!Array.isArray(lowered)) {
    errorExit(new UserError(`nutin.config.js "builder.esbuild.lowerClassFeatures" must be an array (${valid}).`), 'builder.config');
  }
  const unknown = lowered.find((feature) => !NATIVE_CLASS_FEATURES.includes(feature));
  if (unknown !== undefined) {
    errorExit(new UserError(`nutin.config.js "builder.esbuild.lowerClassFeatures" has an unknown feature ${JSON.stringify(unknown)} (${valid}).`), 'builder.config');
  }
}

validateConfig(nutinConfig);

// `build:prod` passes --prod rather than a NODE_ENV=production prefix, which Windows shells don't understand. 
// Every build step is a separate process that only inherits the env , so the flag is turned into NODE_ENV here.
if (process.argv.includes('--prod')) process.env.NODE_ENV = 'production';
// `typecheck` (builder.js --typecheck): the same handoff, for compile-ts.js.
if (process.argv.includes('--typecheck')) process.env.NUTIN_TYPECHECK = '1';

const wellKnownNonSEORoutes = [
  '/400',
  '/401',
  '/403',
  '/404',
  '/500',
  '/502',
  '/503',
  '/504',
]

// lowerClassFeatures is Nutin's, not an esbuild option: esbuild would reject it in every build
// that spreads builderConfig.esbuild (client, SSR, extension worker).
const { lowerClassFeatures = [], ...esbuildOptions } = nutinConfig.builder.esbuild;

export const builderConfig = {
  ...nutinConfig.builder,
  esbuild: esbuildOptions,
  lowerClassFeatures,
  isProd: process.env.NODE_ENV === 'production',
  typecheckOnly: process.env.NUTIN_TYPECHECK === '1',
  // "i18n" resolved (see utils/languages.js): `i18n: []` is off, though an empty array is truthy.
  i18n: I18N_ENABLED,
  languages: LANGUAGES,
  defaultLanguage: DEFAULT_LANGUAGE,
  i18nListsNoLanguage: I18N_LISTS_NO_LANGUAGE,
  markdownSources: nutinConfig.markdownSources,
  tailwind: nutinConfig.tailwind,
  trustedTypes: nutinConfig.trustedTypes === true,
  generateSEO: nutinConfig.generateSEOFiles,
  WELL_KNOWN_NON_SEO_ROUTES: wellKnownNonSEORoutes,
};
