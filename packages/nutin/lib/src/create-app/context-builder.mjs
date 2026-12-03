import { getCiCommand } from '../common/package-json-helper.mjs';
import { PACKAGE_VERSION } from '../common/package-data.mjs';
import { buildTypeContext } from '../common/project-types.mjs';

export const defaults = {
  projectName: 'my-nutin-app',
  packageManager: 'npm',
};

export class ContextBuilder {
	buildContext(preferences) { 
    const version = PACKAGE_VERSION;
    const ciCommand = getCiCommand(preferences.packageManager);

    return {
      projectName: preferences.projectName,
      packageManager: preferences.packageManager,
      lang: preferences.lang,
      ...buildTypeContext(preferences, preferences.projectName),
      ciCommand: ciCommand,
      version: version
    };
  }
}
