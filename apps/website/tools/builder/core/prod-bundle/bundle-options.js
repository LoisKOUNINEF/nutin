import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { UserError } from '../../../utils/index.js';

// nutin.config.js keys only the tooling reads — never worth shipping to the browser.
// markdownSources and "a11y.trustLevel" reach the code that reads them through defines instead
// (see sharedDefine), so they're only bundled where that code is.
const TOOLING_ONLY_KEYS = ['builder', 'testinNutin', 'dockerPorts', 'markdownSources', 'a11y', 'extension', 'trustedTypes'];

// The Trusted Types policy core parses HTML through, with nutin.config.js "trustedTypes".
// A host page's (or nginx's) CSP lists it: `trusted-types nutin`.
export const TRUSTED_TYPES_POLICY = 'nutin';

// A Trusted Types policy name, as CSP's `trusted-types` directive accepts it.
const POLICY_NAME = /^[A-Za-z0-9\-#=_/@.%]+$/;

/**
 * nutin.config.js "trustedTypes" as the names the CSP's `trusted-types` lists: none when it's off;
 * else TRUSTED_TYPES_POLICY, then the array's names (the other policies the page creates, such as an
 * embedded widget's tag). Throws a UserError unless it's true, false or an array of policy names.
 */
export function trustedTypesPolicies(trustedTypes) {
  if (trustedTypes === undefined || trustedTypes === false) return [];
  if (trustedTypes === true) return [TRUSTED_TYPES_POLICY];
  if (!Array.isArray(trustedTypes)) {
    throw new UserError(`nutin.config.js "trustedTypes" must be true, false, or an array of the other policy names the page creates (got ${JSON.stringify(trustedTypes)}).`);
  }
  const names = [TRUSTED_TYPES_POLICY];
  for (const name of trustedTypes) {
    if (typeof name !== 'string' || !POLICY_NAME.test(name)) {
      throw new UserError(`nutin.config.js "trustedTypes" has an invalid policy name ${JSON.stringify(name)}: letters, digits and - # = _ / @ . % only.`);
    }
    if (name === TRUSTED_TYPES_POLICY) {
      throw new UserError(`nutin.config.js "trustedTypes" lists ${JSON.stringify(name)}, this app's own policy: it's always in the CSP, leave it out.`);
    }
    if (names.includes(name)) throw new UserError(`nutin.config.js "trustedTypes" lists ${JSON.stringify(name)} twice.`);
    names.push(name);
  }
  return names;
}

const NUTIN_CONFIG_FILTER = /[\\/]nutin\.config\.js$/;
const SEO_JSON_FILTER = /[\\/]seo\.json$/;
const CORE_CONFIG_IMPORTER = /[\\/]core[\\/]config\.(ts|js)$/;
const SLIM_SEO_NAMESPACE = 'nutin-slim-seo';

// Dev builds: readable output with source maps, and console calls kept.
export const DEV_OVERRIDES = {
  minify: false,
  sourcemap: true,
  drop: [],
};

// Class fields and #private members ship as written, whatever `builder.esbuild.target` says:
// core is written with them (#private names minify, TypeScript `private` ones can't).
// Needs Safari 15, Chrome 84, Firefox 90 or later.
// To support older browsers, list the features to lower for the target in `builder.esbuild.lowerClassFeatures`.
export const NATIVE_CLASS_FEATURES = Object.freeze([
  'class-field',
  'class-static-field',
  'class-private-field',
  'class-private-method',
  'class-private-accessor',
  'class-private-static-field',
  'class-private-static-method',
  'class-private-static-accessor',
  'class-private-brand-check',
]);

// esbuild's `supported` map: every native class feature but the lowered ones, which are left
// out (not set to false) so that the target decides for them.
export function classFeatureSupport(lowered = []) {
  return Object.fromEntries(
    NATIVE_CLASS_FEATURES.filter((feature) => !lowered.includes(feature)).map((feature) => [feature, true])
  );
}

/**
 * esbuild `define`s shared by the client and SSR bundles. `globalThis.__NUTIN_I18N__`
 * lets esbuild fold core's i18n guards to a constant and drop the i18n code when it's off;
 * `globalThis.__NUTIN_SEO__` does the same for the seo.json title lookup (`generateSEOFiles`).
 * `globalThis.__NUTIN_MARKDOWN_SOURCES__` (the markdown feature's source folders) is only
 * emitted where code reads it, so an app without that code ships none of it.
 * `globalThis.__NUTIN_DATA_FILES__`: the runtime JSON files' content-hashed URLs (data-files.js),
 * `{}` in dev builds, read by core's dataFileUrl().
 * `globalThis.__NUTIN_A11Y_TRUST_LEVEL__`: the a11y feature's trust level, for core/a11y-host.ts.
 */
export function sharedDefine(config) {
  const { isProd, i18n, generateSEO, markdownSources, dataFiles = {} } = config;
  return {
    'process.env.NODE_ENV': isProd ? '"production"' : '"development"',
    'globalThis.__NUTIN_I18N__': JSON.stringify(Boolean(i18n)),
    'globalThis.__NUTIN_SEO__': JSON.stringify(Boolean(generateSEO)),
    // A JSON *string* literal: esbuild inlines and folds it (`define ?? fallback`), while
    // an array define is hoisted into a variable and keeps the fallback code around.
    'globalThis.__NUTIN_MARKDOWN_SOURCES__': JSON.stringify(JSON.stringify(markdownSources?.sourceFolders ?? [])),
    'globalThis.__NUTIN_DATA_FILES__': JSON.stringify(JSON.stringify(dataFiles)),
    // "a11y.trustLevel", when it's set (builder.config.js): core/a11y-host.ts uses 'normal' otherwise.
    ...(config.a11yTrustLevel ? { 'globalThis.__NUTIN_A11Y_TRUST_LEVEL__': JSON.stringify(config.a11yTrustLevel) } : {}),
  };
}

/**
 * The browser bundle's `define`s: sharedDefine()'s, plus `globalThis.__NUTIN_PROD__`, which lets
 * esbuild drop core's dev-only diagnostics from prod bundles, and `globalThis.__NUTIN_TRUSTED_TYPES__`
 * (the policy's name with `trustedTypes`, else false: the policy code is then left out).
 * Not shared with the SSR bundle: prerendering keeps the diagnostics, and its DOM has no Trusted Types.
 */
export function clientDefine(config) {
  return {
    ...sharedDefine(config),
    'globalThis.__NUTIN_PROD__': JSON.stringify(Boolean(config.isProd)),
    'globalThis.__NUTIN_TRUSTED_TYPES__': config.trustedTypes ? JSON.stringify(TRUSTED_TYPES_POLICY) : 'false',
  };
}

/**
 * Keeps tooling-only config out of the client bundle:
 * - nutin.config.js loses its TOOLING_ONLY_KEYS;
 * - config/seo.json, as imported by core/config.ts, keeps only each route's path and title.
 */
export function slimConfigPlugin({ generateSEO }) {
  return {
    name: 'nutin-slim-config',
    setup(build) {
      build.onLoad({ filter: NUTIN_CONFIG_FILTER }, async (args) => {
        const { default: config } = await import(pathToFileURL(args.path).href);
        const slim = slimNutinConfig(config);
        // Not plain data (a function, a RegExp, ...): JSON can't carry it, so ship the file as-is.
        if (!slim) return undefined;
        return { contents: `export default ${JSON.stringify(slim)};`, loader: 'js' };
      });

      build.onResolve({ filter: SEO_JSON_FILTER }, (args) => {
        if (!CORE_CONFIG_IMPORTER.test(args.importer)) return undefined;
        return { path: path.resolve(args.resolveDir, args.path), namespace: SLIM_SEO_NAMESPACE };
      });

      build.onLoad({ filter: /.*/, namespace: SLIM_SEO_NAMESPACE }, (args) => {
        const seo = JSON.parse(fs.readFileSync(args.path, 'utf-8'));
        return { contents: JSON.stringify(slimSeoConfig(seo, generateSEO)), loader: 'json' };
      });
    },
  };
}

export function slimNutinConfig(config) {
  const slim = Object.fromEntries(
    Object.entries(config ?? {}).filter(([key]) => !TOOLING_ONLY_KEYS.includes(key))
  );
  return isPlainData(slim) ? slim : null;
}

// The client only reads seo.json to resolve document titles (see NavigationManager.updateDocumentTitle).
export function slimSeoConfig(seo, generateSEO) {
  if (!generateSEO) return {};
  const routes = Array.isArray(seo?.routes) ? seo.routes : [];
  return { routes: routes.map(({ path, title }) => ({ path, title })) };
}

export function isPlainData(value) {
  if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) return true;
  if (Array.isArray(value)) return value.every(isPlainData);
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.values(value).every(isPlainData);
  }
  return false;
}
