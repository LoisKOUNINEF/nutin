import { EXTENSION_SURFACES } from './extension.mjs';
import { UserError } from '../utils/errors.mjs';
import { META_FILE_NAME } from './package-data.mjs';

// The project types, `nutin-new --type <type>`. Everything that varies by type lives here.
// - label: the type in messages ("a browser extension project").
// - capabilities: derived into the template context (never stored in the project meta).
//   Templates branch on them ({{#if router}}), not on the type's name.
// - context(source, projectName): the type's own template context keys, from the meta or the
//   create-app preferences (see buildTypeContext()).
// - metaKeys: what the type records in the project meta besides `type` (see typeMetaOf()).
// - appEntry: the app's entry file in src/app/, without its extension (how --js-only is detected).
// - scripts: the type's own package.json scripts.
// - nextSteps(packageManager): what nutin-new prints once the project is ready, one line each.
// - excludes: generated paths (folders end with '/') this type doesn't get, from the shared layers.
// - contextExcludes(context): more excludes, from the template context (an extension's surface).
// - incompatibleFeatures: features nutin-add refuses for this type, with the reason.
// - offered: listed by --type's choices (a type in progress can stay unlisted).
// tools/utils' release-archive helpers, with their tests: a web app ships no archive.
const RELEASE_ARCHIVE_FILES = ['zip.js', 'zip.test.js', 'build-timestamp.js', 'build-timestamp.test.js', 'package-name.js', 'package-name.test.js'].map((file) => `tools/utils/${file}`);

export const PROJECT_TYPES = {
  webapp: {
    label: 'web app',
    capabilities: { router: true, i18n: true, seo: true, dev: true },
    metaKeys: [],
    appEntry: 'main',
    scripts: {},
    nextSteps: (packageManager) => [`${packageManager} run serve # http://localhost:9090`],
    // Release archives are for the other types (package:widget; package:extension's timestamps).
    excludes: RELEASE_ARCHIVE_FILES,
    incompatibleFeatures: {},
    offered: true,
  },
  extension: {
    label: 'browser extension',
    // Its page only ever shows index.html, which no route matches, and needs the browser's extension APIs:
    // no router, no URL-based i18n or SEO, no dev server, no compressed files. Its text is translated
    // through public/_locales/ and chrome.i18n instead (check:locales).
    capabilities: { router: false, i18n: false, seo: false, dev: false },
    // `extension`: the surface (the meta's, else the default).
    context: (source) => ({ extension: source.extension || EXTENSION_SURFACES[0] }),
    metaKeys: [],
    appEntry: 'main',
    // Names the ../workflows extension CI calls: package:extension:<browser>, lint:extension.
    scripts: {
      "package:extension": 'node tools/builder/builder.js --prod && node tools/extension/package-extension.js',
      "package:extension:chrome": 'node tools/builder/builder.js --prod && node tools/extension/package-extension.js --browser chrome',
      "package:extension:firefox": 'node tools/builder/builder.js --prod && node tools/extension/package-extension.js --browser firefox',
      "validate:extension": 'node tools/extension/validate-extension.js',
      "check:locales": 'node tools/extension/check-locales.js',
      "lint:extension": 'web-ext lint --source-dir dist/firefox',
    },
    nextSteps: (packageManager) => [
      `${packageManager} run build`,
      'Load dist/chrome unpacked in Developer mode chrome://extensions, or dist/firefox/manifest.json in about:debugging.',
    ],
    // No favicon: a side panel or popup never shows one (the manifest's icons are the extension's).
    excludes: ['tools/dev/', 'tools/builder/core/prod-bundle/compress-files.js', 'public/favicon.ico'],
    // A popup has no background script: it opens from the toolbar button on its own.
    contextExcludes: (context) => (context.extension === 'popup' ? ['src/extension/background.ts'] : []),
    incompatibleFeatures: {
      docker: 'an extension has no server to containerize',
      markdown: 'its pages need the router, which an extension doesn\'t have',
    },
    offered: true,
  },
  widget: {
    label: 'widget',
    // Custom elements on someone else's page, from one script: no router, i18n or SEO.
    // Dev mode serves the demo page (src/index.html).
    capabilities: { router: false, i18n: false, seo: false, dev: true },
    // `widgetTag`: the starter tag, the meta's (source.widgetTag). The Trusted Types policy, the theme
    // variables and the generator's class prefix are named after it, so it never changes with the
    // package's name. From the package's name when nothing recorded it (a new project).
    // `reservedElementNames`: for the build's tag check (widget-tags.js).
    context: (source, projectName) => ({
      widgetTag: checkedWidgetTag(source.widgetTag) ?? widgetTagOf(projectName),
      reservedElementNames: RESERVED_ELEMENT_NAMES,
    }),
    metaKeys: ['widgetTag'],
    appEntry: 'widgets',
    // The release check, and the release archive customers get (a prod build first).
    scripts: {
      "validate:widget": 'node tools/widget/validate-widget.js',
      "package:widget": 'node tools/builder/builder.js --prod && node tools/widget/package-widget.js',
    },
    nextSteps: (packageManager) => [`${packageManager} run serve # http://localhost:9090`],
    // widget.js keeps its name (host pages link to it): nothing to content-hash.
    // No favicon: host pages have their own, and the demo page asks for none.
    excludes: ['tools/builder/core/prod-bundle/hash-files.js', 'tools/builder/core/prod-bundle/content-hash.js', 'public/favicon.ico'],
    incompatibleFeatures: {
      markdown: 'its pages need the router, which a widget doesn\'t have',
    },
    offered: true,
  },
};

export const DEFAULT_TYPE = 'webapp';
export const OFFERED_TYPES = Object.keys(PROJECT_TYPES).filter((type) => PROJECT_TYPES[type].offered);

// One of PROJECT_TYPES' own keys (not 'toString' or another Object.prototype name).
export function isProjectType(type) {
  return typeof type === 'string' && Object.hasOwn(PROJECT_TYPES, type);
}

// The type a project meta (or the create-app preferences) describes.
export function projectTypeOf({ type, extension } = {}) {
  if (type) return type;
  /* DEPRECATED: Will be removed in the next major version. */
  // Metas written before `type` existed only have `extension` (false, or the surface).
  return extension ? 'extension' : DEFAULT_TYPE;
}

// The type's part of the project meta, as nutin-update rewrites it: `type` (metas from before it only
// had `extension`), and the type's metaKeys it has a value for (a widget's `widgetTag` once it's known,
// see withWidgetTag()).
export function typeMetaOf(meta) {
  const type = projectTypeOf(meta);
  const recorded = (PROJECT_TYPES[type]?.metaKeys ?? []).filter((key) => meta[key]);
  return { type, ...Object.fromEntries(recorded.map((key) => [key, meta[key]])) };
}

// The type's part of the template context: `type`, the capability flags, `extension`
// (the surface, or false), which templates before the type map read, `widget`, and the type's own keys
// (its definition's context()).
// projectName: the package's name (a widget's tag comes from it when nothing recorded one).
export function buildTypeContext(source = {}, projectName = '') {
  const type = projectTypeOf(source);
  if (!isProjectType(type)) {
    throw new UserError(`Unknown project type "${type}".`, { hint: `Set "type" in ${META_FILE_NAME} to one of: ${Object.keys(PROJECT_TYPES).join(', ')}.` });
  }
  const definition = PROJECT_TYPES[type];
  return {
    type,
    extension: false,
    // For the few branches that are the widget's own, as `extension` is the extension's.
    widget: type === 'widget',
    ...definition.capabilities,
    ...definition.context?.(source, projectName),
  };
}

// A recorded tag goes into generated JS strings, CSS selectors and the CSP as it is: one that isn't a
// widget tag (a hand-edited meta) is refused, not replaced, since the names derived from it would change.
function checkedWidgetTag(widgetTag) {
  if (widgetTag === undefined || isWidgetTag(widgetTag)) return widgetTag;
  throw new UserError(`"widgetTag" in ${META_FILE_NAME} isn't a widget tag (got ${JSON.stringify(widgetTag)}).`, {
    hint: `Set it to the first tag of src/app/widgets: ${WIDGET_TAG_RULE}.`,
  });
}

// Names the HTML spec keeps from custom elements, though they have a hyphen.
// The widget build's tag check gets them through the template context (reservedElementNames).
export const RESERVED_ELEMENT_NAMES = ['annotation-xml', 'color-profile', 'font-face', 'font-face-src', 'font-face-uri', 'font-face-format', 'font-face-name', 'missing-glyph'];

// A widget tag, in words. A custom element name, minus the "." HTML allows: the tag is also the
// widgets' CSS selector, where `shop.cart-x` would mean <shop class="cart-x">.
// The same rule as templates/types/widget/tools/builder/core/widget/widget-tags.js.hbs (widgetTagProblems()).
export const WIDGET_TAG_RULE = 'lowercase letters, digits, "_" and "-", starting with a letter, with a hyphen';

export function isWidgetTag(tag) {
  return typeof tag === 'string' && /^[a-z][a-z0-9_-]*$/.test(tag) && tag.includes('-') && !RESERVED_ELEMENT_NAMES.includes(tag);
}

// A widget project's starter tag, from a package name (see WIDGET_TAG_RULE). `foo` → `foo-widget`, `3d` → `x-3d`,
// `@acme/shop` → `shop-widget` (the scope dropped), `My Shop` → `my-shop`, `shop.js` → `shop-js`.
export function widgetTagOf(projectName) {
  let tag = String(projectName).replace(/^@[^/]*\//, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  if (!/^[a-z]/.test(tag)) tag = `x-${tag}`;
  if (!tag.includes('-') || RESERVED_ELEMENT_NAMES.includes(tag)) tag = `${tag}-widget`;
  return tag;
}

// The generated paths this context's type doesn't get: its excludes, and its contextExcludes().
export function excludesOf(context) {
  const definition = PROJECT_TYPES[context.type];
  return [...(definition?.excludes ?? []), ...(definition?.contextExcludes?.(context) ?? [])];
}

// Why a feature can't be added to this type, or null.
export function incompatibilityOf(type, featureKey) {
  return PROJECT_TYPES[type]?.incompatibleFeatures[featureKey] ?? null;
}

// The type in messages: "web app", "browser extension".
export function typeName(type) {
  return PROJECT_TYPES[type]?.label ?? type;
}

// The type's own package.json scripts.
export function typeScripts(type) {
  return PROJECT_TYPES[type]?.scripts ?? {};
}

// What nutin-new prints once the project is ready, one line each.
export function nextStepsOf(type, packageManager) {
  return PROJECT_TYPES[type].nextSteps(packageManager);
}
