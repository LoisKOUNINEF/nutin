import { EXTENSION_SURFACES } from './extension.mjs';

// The project types, `nutin-new --type <type>`. Everything that varies by type lives here.
// - capabilities: derived into the template context (never stored in the project meta).
//   Templates branch on them ({{#if router}}), not on the type's name.
// - excludes: generated paths (folders end with '/') this type doesn't get, from the shared layers.
// - incompatibleFeatures: features nutin-add refuses for this type, with the reason.
// - offered: listed by --type (widget isn't, yet).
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
    capabilities: { router: false, i18n: false, seo: false, dev: true },
    excludes: [],
    incompatibleFeatures: {
      markdown: 'its pages need the router, which a widget doesn\'t have',
    },
    offered: false,
  },
};

export const DEFAULT_TYPE = 'webapp';
export const OFFERED_TYPES = Object.keys(PROJECT_TYPES).filter((type) => PROJECT_TYPES[type].offered);

// The type a project meta (or the create-app preferences) describes.
export function typeOf({ type, extension } = {}) {
  if (type) return type;
  /* DEPRECATED: Will be removed in the next major version. */
  // Metas written before `type` existed only have `extension` (false, or the surface).
  return extension ? 'extension' : DEFAULT_TYPE;
}

// The type's part of the template context: `type`, the capability flags, and `extension`
// (the surface, or false), which templates before the type map read.
export function buildTypeContext(source = {}) {
  const type = typeOf(source);
  const definition = PROJECT_TYPES[type];
  if (!definition) throw new Error(`Unknown project type: ${type}`);
  return {
    type,
    extension: type === 'extension' ? (source.extension || EXTENSION_SURFACES[0]) : false,
    ...definition.capabilities,
  };
}

// Why a feature can't be added to this type, or null.
export function incompatibilityOf(type, featureKey) {
  return PROJECT_TYPES[type]?.incompatibleFeatures[featureKey] ?? null;
}

const TYPE_NAMES = { webapp: 'web app', extension: 'browser extension', widget: 'widget' };

export function typeName(type) {
  return TYPE_NAMES[type] ?? type;
}
