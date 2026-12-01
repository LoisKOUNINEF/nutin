import path from 'path';
import * as fsExtra from 'fs-extra';
import inquirer from 'inquirer';
import { print } from '../utils/print.mjs';
import { FEATURES } from './feature-registry.mjs';
import { detectPackageManager } from './package-json-helper.mjs';
import { writeProjectMeta } from './project-meta.mjs';
import { META_FILE_NAME, PACKAGE_VERSION } from './package-data.mjs';
import { DEFAULT_TYPE, projectTypeOf, typeName, incompatibilityOf } from './project-types.mjs';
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

// defineWidgets({ 'shop-cart': ... }) in src/app/widgets.(ts|js): its first tag (a quoted key, after
// any comments), the one the project was created with. null when there's none to read.
const FIRST_WIDGET_TAG_RE = /defineWidgets\s*\(\s*\{\s*(?:(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)\s*)*(['"])([^'"\n]+)\1/;

export async function detectWidgetTag(projectPath) {
  for (const file of ['widgets.ts', 'widgets.js']) {
    const widgetsPath = path.join(projectPath, 'src', 'app', file);
    if (!(await fs.pathExists(widgetsPath))) continue;
    const match = FIRST_WIDGET_TAG_RE.exec(await fs.readFile(widgetsPath, 'utf-8'));
    if (match) return match[2];
  }
  return null;
}

// The meta, with a widget's tag (`widgetTag`) when it was written before nutin recorded it: read from
// src/app/widgets. Left out when it can't be read: the tag then comes from the package's name.
export async function withWidgetTag(projectPath, meta) {
  if (projectTypeOf(meta) !== 'widget' || meta.widgetTag) return meta;
  const widgetTag = await detectWidgetTag(projectPath);
  return widgetTag ? { ...meta, widgetTag } : meta;
}

// { type, extension, widgetTag? }: a browser extension project has src/extension/manifest.json (extension:
// its surface), a widget project the widget shell in src/core/widget/ (widgetTag: see detectWidgetTag()).
export async function detectType(projectPath) {
  if (await fs.pathExists(path.join(projectPath, 'src', 'core', 'widget'))) {
    const widgetTag = await detectWidgetTag(projectPath);
    return { type: 'widget', extension: false, ...(widgetTag ? { widgetTag } : {}) };
  }
  const manifestPath = path.join(projectPath, 'src', 'extension', 'manifest.json');
  if (await fs.pathExists(manifestPath)) {
    const manifest = await fs.readFile(manifestPath, 'utf-8');
    return { type: 'extension', extension: manifest.includes('default_popup') ? 'popup' : 'side-panel' };
  }
  return { type: DEFAULT_TYPE, extension: false };
}

// What the bootstrap detected, in words: "a TypeScript project", "a JavaScript browser extension (popup)".
export function describeProject(lang, type, extension) {
  const language = lang === 'js' ? 'a JavaScript' : 'a TypeScript';
  if (type === DEFAULT_TYPE) return `${language} project`;
  if (extension) return `${language} ${typeName(type)} (${extension})`;
  return `${language} ${typeName(type)}`;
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

  const { type, extension, widgetTag } = await detectType(projectPath);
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

  print.gray(`Detected ${describeProject(lang, type, extension)} using ${packageManager} — edit ${META_FILE_NAME} if that's wrong.`);
  return writeProjectMeta(projectPath, { version: version.trim(), packageManager, lang, type, extension, widgetTag, ...flags }, writer);
}
