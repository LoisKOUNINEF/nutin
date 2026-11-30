import path from 'path';
import { realWriter } from '../common/project-writer.mjs';

const MAIN_FILES = ['src/app/main.ts', 'src/app/main.js'];

// Projects of a type without the router (extensions) got the router, views, i18n and SEO code until
// 3.2.0, and their main.ts awaited initI18n(). nutin-update leaves the files it no longer generates in
// place, and never edits src/app: what's left to do by hand, for the update report. [] for a type with
// the router, or when nothing is left.
// noLongerGenerated: the differ's [{ relPath }], files still on disk.
export async function findRouterlessSteps(projectPath, newContext, noLongerGenerated, writer = realWriter) {
  if (newContext.router) return [];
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
