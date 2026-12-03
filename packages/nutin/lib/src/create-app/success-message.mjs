import { print } from '../utils/print.mjs';
import { PACKAGE_HOMEPAGE } from '../common/package-data.mjs';
import { nextStepsOf } from '../common/project-types.mjs';

export function displaySuccessMessage(answers) {
  const { projectName, packageManager, type } = answers;
  print.boldSuccess('\n🎉 Your project is ready!\n');

  print.boldInfo('Next steps:');
  print.info(`cd ${projectName}`);
  nextStepsOf(type, packageManager).forEach((step) => print.info(step));
  print.info(`\nDocumentation: https://${PACKAGE_HOMEPAGE}\n`);
}
