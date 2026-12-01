import { EXTENSION_SURFACES } from './extension.mjs';
import { UserError } from '../utils/errors.mjs';
import { META_FILE_NAME } from './package-data.mjs';

// The project types, `nutin-new --type <type>`. Everything that varies by type lives here.
// - capabilities: derived into the template context (never stored in the project meta).
//   Templates branch on them ({{#if router}}), not on the type's name.
// - excludes: generated paths (folders end with '/') this type doesn't get, from the shared layers.
// - incompatibleFeatures: features nutin-add refuses for this type, with the reason.
// - offered: listed by --type's choices (a type in progress can stay unlisted).
export const PROJECT_TYPES = {
  webapp: {
    capabilities: { router: true, i18n: true, seo: true, dev: true },
    excludes: [],
    incompatibleFeatures: {},
    offered: true,
  },
  extension: {
    // Its page only ever shows index.html, which no route matches, and needs the browser's extension APIs:
    // no router, no i18n or SEO (its build refuses both), no dev server, no compressed files.
    capabilities: { router: false, i18n: false, seo: false, dev: false },
    excludes: ['tools/dev/', 'tools/builder/core/prod-bundle/compress-files.js'],
    incompatibleFeatures: {
      docker: 'an extension has no server to containerize',
      markdown: 'its pages need the router, which extension pages don\'t use',
    },
    offered: true,
  },
  widget: {
    // Custom elements on someone else's page, from one script: no router, i18n or SEO.
    // Dev mode serves the demo page (src/index.html).
    capabilities: { router: false, i18n: false, seo: false, dev: true },
    // widget.js keeps its name (host pages link to it): nothing to content-hash.
    excludes: ['tools/builder/core/prod-bundle/hash-files.js', 'tools/builder/core/prod-bundle/content-hash.js'],
    incompatibleFeatures: {
      markdown: 'its pages need the router, which a widget doesn\'t have',
    },
    offered: true,
  },
};

export const DEFAULT_TYPE = 'webapp';
export const OFFERED_TYPES = Object.keys(PROJECT_TYPES).filter((type) => PROJECT_TYPES[type].offered);

// The type a project meta (or the create-app preferences) describes.
export function projectTypeOf({ type, extension } = {}) {
  if (type) return type;
  /* DEPRECATED: Will be removed in the next major version. */
  // Metas written before `type` existed only have `extension` (false, or the surface).
  return extension ? 'extension' : DEFAULT_TYPE;
}

// The type's part of the project meta, as nutin-update rewrites it: `type` (metas from before it only
// had `extension`), and a widget's `widgetTag` once it's known (see withWidgetTag()).
export function typeMetaOf(meta) {
  const type = projectTypeOf(meta);
  return { type, ...(type === 'widget' && meta.widgetTag ? { widgetTag: meta.widgetTag } : {}) };
}

// The type's part of the template context: `type`, the capability flags, `extension`
// (the surface, or false), which templates before the type map read, `widget`, and a widget's `widgetTag`.
// A widget's starter tag is the meta's (source.widgetTag): the Trusted Types policy, the theme variables
// and the generator's class prefix are named after it, so it never changes with the package's name.
// projectName: the package's name, the tag's origin when nothing recorded it (a new project).
export function buildTypeContext(source = {}, projectName = '') {
  const type = projectTypeOf(source);
  const definition = PROJECT_TYPES[type];
  if (!definition) {
    throw new UserError(`Unknown project type "${type}".`, { hint: `Set "type" in ${META_FILE_NAME} to one of: ${Object.keys(PROJECT_TYPES).join(', ')}.` });
  }
  return {
    type,
    extension: type === 'extension' ? (source.extension || EXTENSION_SURFACES[0]) : false,
    // For the few branches that are the widget's own, as `extension` is the extension's.
    widget: type === 'widget',
    ...definition.capabilities,
    ...(type === 'widget' ? { widgetTag: source.widgetTag ?? widgetTagOf(projectName) } : {}),
  };
}

// Names the HTML spec keeps from custom elements, though they have a hyphen.
// Also in templates/types/widget/tools/builder/core/widget/widget-tags.js.hbs (RESERVED): keep both in sync.
export const RESERVED_ELEMENT_NAMES = ['annotation-xml', 'color-profile', 'font-face', 'font-face-src', 'font-face-uri', 'font-face-format', 'font-face-name', 'missing-glyph'];

// A widget project's starter tag, from a package name: a custom element name (lowercase letters, digits,
// ".", "_" and "-") starts with a letter and has a hyphen. `foo` → `foo-widget`, `3d` → `x-3d`,
// `@acme/shop` → `shop-widget` (the scope dropped), `My Shop` → `my-shop`.
export function widgetTagOf(projectName) {
  let tag = String(projectName).replace(/^@[^/]*\//, '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
  if (!/^[a-z]/.test(tag)) tag = `x-${tag}`;
  if (!tag.includes('-') || RESERVED_ELEMENT_NAMES.includes(tag)) tag = `${tag}-widget`;
  return tag;
}

// Why a feature can't be added to this type, or null.
export function incompatibilityOf(type, featureKey) {
  return PROJECT_TYPES[type]?.incompatibleFeatures[featureKey] ?? null;
}

const TYPE_NAMES = { webapp: 'web app', extension: 'browser extension', widget: 'widget' };

export function typeName(type) {
  return TYPE_NAMES[type] ?? type;
}
