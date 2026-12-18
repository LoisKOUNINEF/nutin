import inquirer from 'inquirer';
import { print } from '../utils/print.mjs';
import { FEATURES } from './feature-registry.mjs';
import { detectPackageManager } from './package-json-helper.mjs';
import { buildProjectMeta } from './project-meta.mjs';
import { META_FILE_NAME, PACKAGE_VERSION } from './package-data.mjs';
import { DEFAULT_TYPE, typeName, incompatibilityOf } from './project-types.mjs';
import { detectType, detectLang } from './project-detection.mjs';
import { UserError } from '../utils/errors.mjs';

// What the bootstrap detected, in words: "a TypeScript project", "a JavaScript browser extension (popup)".
export function describeProject(lang, type, extension) {
  const language = lang === 'js' ? 'a JavaScript' : 'a TypeScript';
  if (type === DEFAULT_TYPE) return `${language} project`;
  if (extension) return `${language} ${typeName(type)} (${extension})`;
  return `${language} ${typeName(type)}`;
}

// The hint's "features" example: every feature, off, so a new one is never missing from it.
function exampleFeatures() {
  return `{ ${FEATURES.map((feature) => `"${feature.key}": false`).join(', ')} }`;
}

// The .nutin-meta.json rebuilt from the user's answers and the project's files, not written: the caller
// saves it (saveProjectMeta) once it's going ahead. nutin-add checks its version first.
export async function bootstrapProjectMeta(projectPath) {
  // inquirer can't prompt without a TTY: it throws on a closed stdin and waits forever on an open pipe.
  if (!process.stdin.isTTY) {
    throw new UserError(
      `No ${META_FILE_NAME} found for this project, and this shell is non-interactive, so it can't be reconstructed.`,
      {
        hint: `Run this command again in a terminal to answer a couple of questions, or create ${META_FILE_NAME} yourself, e.g. ` +
          `{ "version": "${PACKAGE_VERSION}", "packageManager": "npm", "lang": "ts", "type": "webapp", "extension": false, "features": ${exampleFeatures()} } ` +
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
  const lang = await detectLang(projectPath, type);
  const flags = Object.fromEntries(FEATURES.map((f) => [f.key, features.includes(f.key)]));

  print.gray(`Detected ${describeProject(lang, type, extension)} using ${packageManager} — edit ${META_FILE_NAME} if that's wrong.`);
  return buildProjectMeta({ version: version.trim(), packageManager, lang, type, extension, widgetTag, ...flags });
}
