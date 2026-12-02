// Parity with the CLI in this monorepo (packages/nutin): fails when the configurator's copy of the
// CLI's options drifts from the real ones. Fix cli-options.ts (or widget-tag.ts) to match.
import { readFileSync } from 'node:fs';
import {
  CONFIG_DEFAULTS, DEFAULT_PACKAGE_MANAGER, DEFAULT_PROJECT_NAME, DEFAULT_TYPE, EXTENSION_SURFACES, FEATURES, INCOMPATIBLE_FEATURES, NEXT_STEPS,
  OPT_IN_PACKAGES, PACKAGE_MANAGERS, PROJECT_TYPES, projectNameProblem,
} from '#root/dist/src/app/model/cli-options.js';
import { widgetTagOf } from '#root/dist/src/app/model/widget-tag.js';
import * as cliTypes from '../../../../../packages/nutin/lib/src/common/project-types.mjs';
import * as cliSurfaces from '../../../../../packages/nutin/lib/src/common/extension.mjs';
import * as cliPackages from '../../../../../packages/nutin/lib/src/common/package-json-helper.mjs';
import * as cliFeatures from '../../../../../packages/nutin/lib/src/common/feature-registry.mjs';
import { validateProjectName } from '../../../../../packages/nutin/lib/src/create-app/new-app-prompt.mjs';
import { defaults as cliDefaults } from '../../../../../packages/nutin/lib/src/create-app/context-builder.mjs';
import { TemplateCompiler } from '../../../../../packages/nutin/lib/src/common/template-compiler.mjs';

const TEMPLATES = new URL('../../../../../packages/nutin/templates/', import.meta.url);
const CONFIG_TEMPLATE = new URL('../../../../../packages/nutin/templates/base/branches/nutin.config.js.hbs', import.meta.url);

// The nutin.config.js a new project of this type gets, evaluated.
async function generatedConfig(type) {
  const context = { ...cliTypes.buildTypeContext({ type }, 'my-app'), projectName: 'my-app', packageManager: 'npm' };
  const source = new TemplateCompiler().compileString(readFileSync(CONFIG_TEMPLATE, 'utf-8'), context);
  return (await import(`data:text/javascript,${encodeURIComponent(source)}`)).default;
}

describe('cli-options parity with packages/nutin', () => {
  it('package managers, offered types, the default type and surfaces', () => {
    expect([...PACKAGE_MANAGERS]).toEqual(cliPackages.PACKAGE_MANAGERS);
    expect([...PROJECT_TYPES]).toEqual(cliTypes.OFFERED_TYPES);
    expect(DEFAULT_TYPE).toBe(cliTypes.DEFAULT_TYPE);
    expect([...EXTENSION_SURFACES]).toEqual(cliSurfaces.EXTENSION_SURFACES);
  });

  it('the prompts\' defaults: project name and package manager', () => {
    expect(DEFAULT_PROJECT_NAME).toBe(cliDefaults.projectName);
    expect(DEFAULT_PACKAGE_MANAGER).toBe(cliDefaults.packageManager);
  });

  it('features and what each type refuses, with the CLI\'s reasons', () => {
    expect([...FEATURES]).toEqual(cliFeatures.FEATURES.map((feature) => feature.cli));
    for (const type of PROJECT_TYPES) {
      expect(INCOMPATIBLE_FEATURES[type]).toEqual(cliTypes.PROJECT_TYPES[type].incompatibleFeatures);
    }
  });

  it('next steps, for every type and package manager', () => {
    for (const type of PROJECT_TYPES) {
      for (const packageManager of PACKAGE_MANAGERS) {
        expect(NEXT_STEPS[type](packageManager)).toEqual(cliTypes.nextStepsOf(type, packageManager));
      }
    }
  });

  it('project names: the same verdict and message as nutin-new', () => {
    for (const name of ['my-app', 'shop_2', '', '  ', 'My App', 'a.b', 'é', '-x', '9']) {
      const cli = validateProjectName(name);
      expect(projectNameProblem(name)).toBe(cli === true ? null : cli);
    }
  });

  it('widget tags: the same as the CLI\'s widgetTagOf', () => {
    for (const name of ['nutin-configurator', 'foo', '3d', 'font-face', 'shop_2', 'a-', '-a', '_x']) {
      expect(widgetTagOf(name)).toBe(cliTypes.widgetTagOf(name));
    }
  });

  it('config defaults: the values a generated nutin.config.js has, and only the keys it has', async () => {
    for (const type of PROJECT_TYPES) {
      const config = await generatedConfig(type);
      const defaults = CONFIG_DEFAULTS[type];
      for (const key of ['tailwind', 'i18n', 'generateSEOFiles', 'trustedTypes']) {
        expect(defaults[key]).toEqual(config[key]);
      }
      expect(defaults.widget === undefined).toBe(config.widget === undefined);
      if (defaults.widget) {
        expect(defaults.widget.globalName).toBe(config.widget.globalName);
        expect(defaults.widget.encapsulation).toBe(config.widget.encapsulation);
      }
      expect(defaults.extension === undefined).toBe(config.extension === undefined);
      if (defaults.extension) expect(defaults.extension.browsers).toEqual(config.extension.browsers);
    }
  });

  it('opt-in packages: the ones the build\'s ensureDeps() installs', () => {
    const depsOf = (file) => {
      const block = readFileSync(new URL(file, TEMPLATES), 'utf-8').match(/ensureDeps\(\{[\s\S]*?deps: \[([\s\S]*?)\]/)[1];
      return [...block.matchAll(/name: '([^']+)'/g)].map((match) => match[1]);
    };
    expect([...OPT_IN_PACKAGES.markdown]).toEqual(depsOf('features/markdown/tools/builder/core/markdown/generate-markdown-pages.js.hbs'));
    expect([...OPT_IN_PACKAGES.tailwind]).toEqual(depsOf('base/branches/tools/builder/core/styles/tailwind.js.hbs'));
  });
});
