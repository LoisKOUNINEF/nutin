import process from 'process';
import nutinConfig from '../../nutin.config.js';
import { errorExit, UserError } from '../utils/index.js';
import { NATIVE_CLASS_FEATURES, trustedTypesPolicies } from './core/prod-bundle/bundle-options.js';
import { resolveWidgetConfig } from './core/widget/widget-config.js';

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
  try {
    trustedTypesPolicies(config.trustedTypes);
  } catch (error) {
    errorExit(error, 'builder.config');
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

// With both modes, builder.js runs the style and bundle steps once per mode, NUTIN_WIDGET_MODE set:
// `encapsulation` is that pass's mode, `modes` all of them.
function widgetConfig(config) {
  try {
    const widget = resolveWidgetConfig(config.widget);
    const mode = process.env.NUTIN_WIDGET_MODE;
    if (mode === undefined) return widget;
    if (!widget.modes.includes(mode)) {
      throw new UserError(`NUTIN_WIDGET_MODE is "${mode}", but nutin.config.js "widget.encapsulation" builds ${widget.modes.join(' and ')} only.`);
    }
    return { ...widget, encapsulation: mode };
  } catch (error) {
    errorExit(error, 'builder.config');
  }
}

validateConfig(nutinConfig);

// `build:prod` passes --prod rather than a NODE_ENV=production prefix, which Windows shells don't understand. 
// Every build step is a separate process that only inherits the env , so the flag is turned into NODE_ENV here.
if (process.argv.includes('--prod')) process.env.NODE_ENV = 'production';
// `typecheck` (builder.js --typecheck): the same handoff, for compile-ts.js.
if (process.argv.includes('--typecheck')) process.env.NUTIN_TYPECHECK = '1';


// lowerClassFeatures is Nutin's, not an esbuild option: esbuild would reject it in every build
// that spreads builderConfig.esbuild (client, SSR, extension worker).
const { lowerClassFeatures = [], ...esbuildOptions } = nutinConfig.builder.esbuild;

export const builderConfig = {
  ...nutinConfig.builder,
  esbuild: esbuildOptions,
  lowerClassFeatures,
  isProd: process.env.NODE_ENV === 'production',
  typecheckOnly: process.env.NUTIN_TYPECHECK === '1',
  markdownSources: nutinConfig.markdownSources,
  tailwind: nutinConfig.tailwind,
  // true, or an array of the page's other policy names: core's policy is on either way.
  trustedTypes: nutinConfig.trustedTypes === true || Array.isArray(nutinConfig.trustedTypes),
  // nutin.config.js "widget", checked, with the defaults for missing keys.
  widget: widgetConfig(nutinConfig),
};
