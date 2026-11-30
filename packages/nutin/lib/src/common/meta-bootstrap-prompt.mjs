import path from 'path';
import * as fsExtra from 'fs-extra';
import inquirer from 'inquirer';
import { print } from '../utils/print.mjs';
import { FEATURES } from './feature-registry.mjs';
import { detectPackageManager } from './package-json-helper.mjs';
import { writeProjectMeta } from './project-meta.mjs';
import { META_FILE_NAME, PACKAGE_VERSION } from './package-data.mjs';
import { DEFAULT_TYPE, typeName, incompatibilityOf } from './project-types.mjs';
import { UserError } from '../utils/errors.mjs';

const fs = fsExtra.default;

// `--js-only` apps have src/app/main.js (widgets: widgets.js) and no .ts one.
async function detectLang(projectPath) {
  const appDir = path.join(projectPath, 'src', 'app');
  const has = (file) => fs.pathExists(path.join(appDir, file));
  const hasJs = (await has('main.js')) || (await has('widgets.js'));
  const hasTs = (await has('main.ts')) || (await has('widgets.ts'));
  return hasJs && !hasTs ? 'js' : 'ts';
}

// { type, extension }: a browser extension project has src/extension/manifest.json (extension: its surface),
// a widget project the widget shell in src/core/widget/.
export async function detectType(projectPath) {
  if (await fs.pathExists(path.join(projectPath, 'src', 'core', 'widget'))) return { type: 'widget', extension: false };
  const manifestPath = path.join(projectPath, 'src', 'extension', 'manifest.json');
  if (await fs.pathExists(manifestPath)) {
    const manifest = await fs.readFile(manifestPath, 'utf-8');
    return { type: 'extension', extension: manifest.includes('default_popup') ? 'popup' : 'side-panel' };
  }
  return { type: DEFAULT_TYPE, extension: false };
}

// writer: see project-writer.mjs (a dry run asks the same questions, and records the write).
export async function bootstrapProjectMeta(projectPath, writer) {
  // inquirer can't prompt without a TTY: it throws on a closed stdin and waits forever on an open pipe.
  if (!process.stdin.isTTY) {
    throw new UserError(
      `No ${META_FILE_NAME} found for this project, and this shell is non-interactive, so it can't be reconstructed.`,
      {
        hint: `Run this command again in a terminal to answer a couple of questions, or create ${META_FILE_NAME} yourself, e.g. ` +
          `{ "version": "${PACKAGE_VERSION}", "packageManager": "npm", "lang": "ts", "type": "webapp", "extension": false, "features": { "docker": false, "markdown": false } } ` +
          '("lang": "js" for a --js-only project; "type": "extension" with "extension": "popup" or "side-panel" for a browser extension, "type": "widget" for a widget).',
      },
    );
  }

  print.warn(`⚠️  No ${META_FILE_NAME} found for this project.`);
  print.section('Answer a couple of questions so a baseline can be reconstructed:\n');

  const { version } = await inquirer.prompt([
    {
      type: 'input',
      name: 'version',
      message: `Which nutin version was this project last created or updated with (e.g. ${PACKAGE_VERSION})?`,
      validate: (input) => /^\d+\.\d+\.\d+$/.test(input.trim()) || `Enter a version like ${PACKAGE_VERSION}.`,
    },
  ]);

  const { type, extension } = await detectType(projectPath);
  // Features this type can't have: nothing to ask.
  const featureChoices = FEATURES.filter((feature) => !incompatibilityOf(type, feature.key));
  const { features } = featureChoices.length === 0 ? { features: [] } : await inquirer.prompt([
    {
      type: 'checkbox',
      name: 'features',
      message: 'Which optional features does this project have?',
      choices: featureChoices.map((feature) => ({ name: feature.key, value: feature.key })),
    },
  ]);

  const packageManager = await detectPackageManager(projectPath);
  const lang = await detectLang(projectPath);
  const flags = Object.fromEntries(FEATURES.map((f) => [f.key, features.includes(f.key)]));

  const kind = `${lang === 'js' ? 'a JavaScript' : 'a TypeScript'} ${type === DEFAULT_TYPE ? 'project' : typeName(type)}${extension ? ` (${extension})` : ''}`;
  print.gray(`Detected ${kind} using ${packageManager} — edit ${META_FILE_NAME} if that's wrong.`);
  return writeProjectMeta(projectPath, { version: version.trim(), packageManager, lang, type, extension, ...flags }, writer);
}
