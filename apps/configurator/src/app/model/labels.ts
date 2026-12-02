import type {
  Encapsulation, ExtensionBrowser, ExtensionSurface, Feature, Language, PackageManager, ProjectType,
} from './cli-options.js';

// The configurator's words. Doc paths are relative to the docs-url attribute (https://www.nutin.dev by default).

export const TYPE_LABELS: Record<ProjectType, { label: string; hint: string; doc: string }> = {
  webapp: { label: 'Web app', hint: 'Router, views, i18n and SEO pages.', doc: '/docs/cli/create-a-web-app' },
  extension: { label: 'Browser extension', hint: 'A side panel or popup for Chrome and Firefox.', doc: '/docs/cli/create-a-browser-extension' },
  widget: { label: 'Widget', hint: 'Custom elements other sites embed with one script.', doc: '/docs/cli/create-a-widget' },
};

export const SURFACE_LABELS: Record<ExtensionSurface, string> = {
  'side-panel': 'Side panel',
  popup: 'Popup',
};

export const LANGUAGE_LABELS: Record<Language, string> = {
  ts: 'TypeScript',
  js: 'JavaScript',
};

export const ENCAPSULATION_LABELS: Record<Encapsulation, { label: string; hint: string }> = {
  light: { label: 'Light DOM', hint: 'Styles scoped under the tag.' },
  shadow: { label: 'Shadow DOM', hint: 'The host page\'s styles can\'t reach in.' },
};

export const PACKAGE_MANAGER_LABELS: Record<PackageManager, string> = {
  npm: 'npm',
  yarn: 'Yarn',
  pnpm: 'pnpm',
  bun: 'Bun',
};

export const FEATURE_LABELS: Record<Feature, { label: string; hint: string; doc: string }> = {
  docker: { label: 'Docker', hint: 'An nginx image with security headers.', doc: '/docs/options-and-features/use-docker-feature' },
  markdown: { label: 'Markdown pages', hint: 'Pages compiled from Markdown folders at build time.', doc: '/docs/options-and-features/use-markdown-feature' },
};

export const BROWSER_LABELS: Record<ExtensionBrowser, string> = {
  chrome: 'Chrome',
  firefox: 'Firefox',
};

export const DOCS = {
  features: '/docs/cli/add-a-feature',
  options: '/docs/options-and-features/configure-nutin',
  tailwind: '/docs/options-and-features/use-tailwind-css',
  i18n: '/docs/options-and-features/use-i18n',
  seo: '/docs/options-and-features/use-seo-file-generation',
};
