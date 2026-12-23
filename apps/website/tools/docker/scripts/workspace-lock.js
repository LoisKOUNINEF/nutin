import path from 'path';
import { lockFileManager, findWorkspaceRoot } from '../../utils/index.js';

/**
 * The generated Dockerfile installs from the lock file in the build context (the project's folder).
 * A project in a workspace has none: the workspace keeps it at its root.
 * Returns why the image can't be built that way, or null.
 */
export function workspaceLockProblem(context) {
  if (lockFileManager(context)) return null;
  const root = findWorkspaceRoot(context);
  if (!root) return null;
  return `This project is part of a workspace (${path.relative(context, root) || '.'}), whose lock file is at its root, not in the project's folder.\n` +
    'tools/docker/Dockerfile copies the project\'s folder only, so it can\'t install the dependencies.\n' +
    'Build the image from the workspace root instead: a Dockerfile that copies the root\'s package.json, its lock file and this project, with the root as the build context.';
}
