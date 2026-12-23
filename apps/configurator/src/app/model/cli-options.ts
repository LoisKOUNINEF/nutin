// What `npx @nutin/cli` accepts, mirrored from packages/nutin/lib (cli-options.test.js fails when they drift):
// - creation flags: lib/index.mjs, lib/src/create-app/new-app-prompt.mjs
// - types, features and next steps: lib/src/common/project-types.mjs
// - nutin.config.js defaults: templates/base/branches/nutin.config.js.hbs

export const PACKAGE_MANAGERS = ['npm', 'yarn', 'pnpm', 'bun'] as const;
export type PackageManager = typeof PACKAGE_MANAGERS[number];

export const PROJECT_TYPES = ['webapp', 'extension', 'widget'] as const;
export type ProjectType = typeof PROJECT_TYPES[number];
export const DEFAULT_TYPE: ProjectType = 'webapp';

// `--surface`, with `--type extension` only. The first is the default.
export const EXTENSION_SURFACES = ['side-panel', 'popup'] as const;
export type ExtensionSurface = typeof EXTENSION_SURFACES[number];

// `npx @nutin/cli add <feature>`: never at creation.
export const FEATURES = ['docker', 'markdown', 'a11y'] as const;
export type Feature = typeof FEATURES[number];

// Why `nutin add` refuses a feature for a type, in the CLI's words.
export const INCOMPATIBLE_FEATURES: Record<ProjectType, Partial<Record<Feature, string>>> = {
  webapp: {},
  extension: {
    docker: 'an extension has no server to containerize',
    markdown: 'its pages need the router, which an extension doesn\'t have',
  },
  widget: {
    markdown: 'its pages need the router, which a widget doesn\'t have',
  },
};

// The features whose `npx @nutin/cli add` lists packages in package.json, for the package manager to install
// (the keys of FEATURE_DEPENDENCIES in lib/src/common/package-json-helper.mjs).
export const FEATURE_INSTALLS: readonly Feature[] = ['markdown', 'a11y'];

// The package manager's install command (getInstallCommand() in lib/src/common/package-json-helper.mjs).
export function installCommand(packageManager: PackageManager): string {
  return `${packageManager} install`;
}

// The packages a project's first build installs (it asks first, or `build -y` installs them without asking; npm needs `build -- -y`).
// From the ensureDeps() call in templates/base/branches/tools/builder/core/styles/tailwind.js.hbs.
export const OPT_IN_PACKAGES = {
  tailwind: ['tailwindcss', '@tailwindcss/cli'],
} as const;

// A line nutin-new prints once the project is ready: a command to run, or an explanation.
export type NextStep = { command: string } | { note: string };

// What nutin-new prints once the project is ready, line by line.
export const NEXT_STEPS: Record<ProjectType, (packageManager: PackageManager) => NextStep[]> = {
  webapp: (packageManager) => [{ command: `${packageManager} run serve # http://localhost:9090` }],
  extension: (packageManager) => [
    { command: `${packageManager} run build` },
    { note: 'Load dist/chrome unpacked in Developer mode chrome://extensions, or dist/firefox/manifest.json in about:debugging.' },
  ],
  widget: (packageManager) => [
    { command: `${packageManager} run serve # http://localhost:9090` },
  ],
};

// What nutin-new's prompts default to (lib/src/create-app/context-builder.mjs "defaults").
export const DEFAULT_PROJECT_NAME = 'my-nutin-app';
export const DEFAULT_PACKAGE_MANAGER: PackageManager = 'npm';

// The project name: the CLI's rule and messages (validateProjectName()).
export const PROJECT_NAME_PATTERN = /^[a-z0-9-_]+$/;

export function projectNameProblem(name: string): string | null {
  if (!name.trim()) return 'A project name is required.';
  if (!PROJECT_NAME_PATTERN.test(name)) return 'Use only lowercase letters, numbers, hyphens and underscores.';
  return null;
}

export const EXTENSION_BROWSERS = ['chrome', 'firefox'] as const;
export type ExtensionBrowser = typeof EXTENSION_BROWSERS[number];

// --js-only or not.
export const LANGUAGES = ['ts', 'js'] as const;
export type Language = typeof LANGUAGES[number];

// widget.encapsulation, as the configurator offers it: 'both' is ['light', 'shadow'] (widget.js and widget.shadow.js).
export const ENCAPSULATIONS = ['light', 'shadow', 'both'] as const;
export type Encapsulation = typeof ENCAPSULATIONS[number];

// widget.encapsulation's value in nutin.config.js.
export function encapsulationValue(encapsulation: Encapsulation): string | string[] {
  return encapsulation === 'both' ? ['light', 'shadow'] : encapsulation;
}

// The nutin.config.js keys the configurator offers, with their generated value per type.
// A key a type doesn't get is absent. An extension's nutin.config.js does have `trustedTypes: false`,
// but it isn't offered: no CSP in its manifest requires Trusted Types.
export interface ConfigDefaults {
  tailwind: boolean;
  i18n?: string[];
  generateSEOFiles?: boolean;
  trustedTypes?: boolean;
  widget?: { globalName: string | false; encapsulation: Encapsulation };
  extension?: { browsers: ExtensionBrowser[] };
}

export const CONFIG_DEFAULTS: Record<ProjectType, ConfigDefaults> = {
  webapp: { tailwind: false, i18n: [], generateSEOFiles: false, trustedTypes: false },
  extension: { tailwind: false, extension: { browsers: ['chrome', 'firefox'] } },
  widget: { tailwind: false, trustedTypes: true, widget: { globalName: false, encapsulation: 'light' } },
};

// i18n language codes, as nutin-update reads them (lib/src/update-app/i18n-migration.mjs).
export const LANGUAGE_CODE_PATTERN = /^[A-Za-z0-9-]+$/;

// widget.globalName: a JavaScript identifier (types/widget/tools/builder/core/widget/widget-config.js).
export const GLOBAL_NAME_PATTERN = /^[A-Za-z_$][\w$]*$/;
