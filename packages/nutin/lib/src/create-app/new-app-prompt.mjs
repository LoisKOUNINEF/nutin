import inquirer from 'inquirer';
import { defaults } from './context-builder.mjs';
import { PACKAGE_MANAGERS } from '../common/package-json-helper.mjs';
import { EXTENSION_SURFACES } from '../common/extension.mjs';
import { DEFAULT_TYPE } from '../common/project-types.mjs';
import { UserError } from '../utils/errors.mjs';
import { print } from '../utils/print.mjs';

export async function newAppPrompt(initialName, cliOptions = {}) {

  let projectName = initialName;
  if (!projectName) {
    const nameInput = await inquirer.prompt([
      {
        type: 'input',
        name: 'projectName',
        message: 'Project name:',
        default: defaults.projectName,
        validate: validateProjectName,
      },
    ]);
    projectName = nameInput.projectName;
  } else {
    const validationResult = validateProjectName(projectName);
    if (validationResult !== true) {
      throw new UserError(`Invalid project name "${projectName}". ${validationResult}`);
    }
  }

  let packageManager = cliOptions.packageManager;
  if (!packageManager) {
    const pmPreference = await inquirer.prompt([
      {
        type: 'select',
        name: 'packageManager',
        message: 'Package manager:',
        choices: PACKAGE_MANAGERS,
        default: defaults.packageManager,
      },
    ]);
    packageManager = pmPreference.packageManager;
  }

  const { type, surface } = resolveType(cliOptions);
  let extension = surface ?? false;
  if (type === 'extension' && !extension) {
    const surfacePreference = await inquirer.prompt([
      {
        type: 'select',
        name: 'extension',
        message: 'Extension surface:',
        choices: [
          { name: 'Side panel (Chrome side panel, Firefox sidebar)', value: 'side-panel' },
          { name: 'Popup (opens from the toolbar button)', value: 'popup' },
        ],
        default: EXTENSION_SURFACES[0],
      },
    ]);
    extension = surfacePreference.extension;
  }

  return {
    projectName,
    packageManager,
    lang: cliOptions.jsOnly ? 'js' : 'ts',
    type,
    extension,
  };
}

// --type, --surface and the deprecated --extension [surface] → { type, surface? }.
// An extension without a surface asks for it.
export function resolveType({ type, surface, extension } = {}) {
  /* DEPRECATED: Will be removed in the next major version. */
  if (extension !== undefined) return resolveLegacyExtension({ type, surface, extension });

  const resolvedType = type ?? DEFAULT_TYPE;
  if (surface && resolvedType !== 'extension') {
    throw new UserError(`--surface only applies to --type extension, not --type ${resolvedType}.`);
  }
  return { type: resolvedType, surface };
}

/* DEPRECATED: Will be removed in the next major version. */
// --extension [surface]: an alias of --type extension [--surface <surface>] (commander gives `true`
// without a surface).
function resolveLegacyExtension({ type, surface, extension }) {
  print.warn('--extension is deprecated: use --type extension (and --surface <surface>).');
  if (type && type !== 'extension') {
    throw new UserError(`--extension can't be combined with --type ${type}.`);
  }
  if (typeof extension !== 'string') return { type: 'extension', surface };
  if (surface && surface !== extension) {
    throw new UserError(`--extension ${extension} and --surface ${surface} don't agree.`, { hint: 'Use --type extension --surface <surface>.' });
  }
  return { type: 'extension', surface: extension };
}

export function validateProjectName(input) {
  if (!input.trim()) return 'A project name is required.';
  if (!/^[a-z0-9-_]+$/.test(input)) {
    return 'Use only lowercase letters, numbers, hyphens and underscores.';
  }
  return true;
}
