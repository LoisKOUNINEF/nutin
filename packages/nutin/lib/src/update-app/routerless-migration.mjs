import path from 'path';
import { realWriter } from '../common/project-writer.mjs';
import { compareVersions } from '../common/version-compare.mjs';

const MAIN_FILES = ['src/app/main.ts', 'src/app/main.js'];

// The version router-less types stopped getting the router, views, i18n and SEO code.
const ROUTERLESS_SINCE = '3.2.0';

// Projects of a type without the router (extensions) got the router, views, i18n and SEO code until
// 3.2.0, and their main.ts awaited initI18n(). nutin-update leaves the files it no longer generates in
// place, and never edits src/app: what's left to do by hand, for the update report. [] for a type with
// the router, for an update from 3.2.0 or later (what it no longer generates then is something else),
// or when nothing is left.
// fromVersion: the project's version before this update (meta.version).
// noLongerGenerated: the differ's [{ relPath }], files still on disk.
export async function findRouterlessSteps(projectPath, newContext, fromVersion, noLongerGenerated, writer = realWriter) {
  if (newContext.router || compareVersions(fromVersion, ROUTERLESS_SINCE) >= 0) return [];
  const steps = [];

  const stale = noLongerGenerated
    .map(({ relPath }) => relPath.split(path.sep).join('/'))
    .filter((relPath) => /\.(ts|js)$/.test(relPath));
  if (stale.length > 0) {
    // One line per file: the report nests them under the step.
    steps.push(
      `Delete the ${stale.length} file(s) nutin no longer generates for this project. ` +
      'Some import what core no longer has (the router, views, i18n): left in place, they fail the type check and the tests.' +
      stale.map((relPath) => `\n  - \`${relPath}\``).join(''),
    );
  }

  for (const relPath of MAIN_FILES) {
    const file = path.join(projectPath, relPath);
    if (!(await writer.pathExists(file))) continue;
    if (/\binitI18n\b/.test(await writer.readFile(file, 'utf8'))) {
      steps.push(`In \`${relPath}\`, remove \`initI18n\`: its import, and \`await initI18n();\` (the \`DOMContentLoaded\` listener no longer needs to be \`async\`). Core no longer has it.`);
    }
  }

  return steps;
}
