import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { print } from './print.js';
import { errorExit } from './error-exit.js';
import { runCommand } from './run-command.js';
import { promptBoolean } from './prompt-boolean.js';

const LOCK_FILES = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['package-lock.json', 'npm'],
];

function readPackageJson(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf-8'));
  } catch {
    return null;
  }
}

/**
 * The folder a package is loaded from, looked up the way Node does: the project's node_modules,
 * then each parent folder's (where a workspace hoists it). null if it isn't found.
 */
export function packageDir(depName, root = process.cwd()) {
  try {
    return path.dirname(createRequire(path.join(root, 'package.json')).resolve(`${depName}/package.json`));
  } catch {
    // A package whose "exports" leave out ./package.json: looked for folder by folder.
    for (let dir = path.resolve(root); ; dir = path.dirname(dir)) {
      const candidate = path.join(dir, 'node_modules', depName);
      if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
      if (path.dirname(dir) === dir) return null;
    }
  }
}

// The package.json fields a project's own install always installs (peerDependencies aren't, everywhere).
const INSTALLED_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'];

/**
 * Installed: listed in the project's package.json (INSTALLED_FIELDS, whatever its version range) and
 * found where Node looks (see packageDir). A copy that's only in some parent folder's node_modules
 * doesn't count: the project's own install (Docker, CI) wouldn't have it.
 */
export function isInstalled(depName, root = process.cwd()) {
  const pkg = readPackageJson(root);
  const listed = INSTALLED_FIELDS.some((field) => pkg?.[field]?.[depName] !== undefined);
  return listed && packageDir(depName, root) !== null;
}

// The package manager whose lock file is in dir, or null.
export function lockFileManager(dir) {
  return LOCK_FILES.find(([file]) => fs.existsSync(path.join(dir, file)))?.[1] ?? null;
}

/**
 * The nearest folder above the project that is a workspace root (package.json "workspaces",
 * or pnpm-workspace.yaml), or null. Its lock file is the project's.
 */
export function findWorkspaceRoot(root = process.cwd()) {
  for (let dir = path.dirname(path.resolve(root)); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'pnpm-workspace.yaml')) || readPackageJson(dir)?.workspaces) return dir;
    if (path.dirname(dir) === dir) return null;
  }
}

// From the project's lock file, else its workspace root's; npm by default.
// Lock files in other parent folders are ignored.
export function detectPackageManager(root = process.cwd()) {
  const own = lockFileManager(root);
  if (own) return own;
  const workspaceRoot = findWorkspaceRoot(root);
  return (workspaceRoot && lockFileManager(workspaceRoot)) ?? 'npm';
}

export function getDevInstallArgs(packageManager, deps) {
  const pkgList = deps.map((dep) => `${dep.name}@${dep.version}`);
  return packageManager === 'npm'
    ? ['npm', ['install', '-D', ...pkgList]]
    : [packageManager, ['add', '-D', ...pkgList]];
}

// npm reads flags given without "--" as its own: "npm run build -- -y", but "pnpm run build -y".
export function buildWithYes(packageManager) {
  return packageManager === 'npm' ? 'npm run build -- -y' : `${packageManager} run build -y`;
}

// builder.js forwards -y/--yes through the env, since runScript doesn't forward argv.
function assumeYes() {
  return process.env.NUTIN_ASSUME_YES === '1' || process.argv.includes('-y') || process.argv.includes('--yes');
}

/**
 * Whether missing opt-in deps are installed: 'install', 'prompt' (ask first) or 'refuse'.
 * A production build only installs from an interactive terminal, so -y doesn't apply there.
 * A dev build also installs with -y/--yes outside a terminal.
 */
export function installDecision({ isProd, tty, yes }) {
  if (!tty && (isProd || !yes)) return 'refuse';
  return yes ? 'install' : 'prompt';
}

// The install's environment: without NODE_ENV, which a prod build sets (builder.config.js).
// Under NODE_ENV=production, npm, pnpm and yarn skip devDependencies:
// "install -D" would then remove the project's devDependencies instead of adding the missing ones.
export function installEnv(env) {
  const { NODE_ENV: _nodeEnv, ...rest } = env;
  return rest;
}

/**
 * Makes sure an opt-in feature's devDependencies are installed before its build step imports them.
 * See installDecision for when it installs.
 */
export async function ensureDeps({ feature, deps, isProd, origin }) {
  const missing = deps.filter((dep) => !isInstalled(dep.name));
  if (!missing.length) return;

  const packageManager = detectPackageManager();
  const [command, args] = getDevInstallArgs(packageManager, missing);
  const installCommand = [command, ...args].join(' ');
  const decision = installDecision({ isProd, tty: Boolean(process.stdin.isTTY), yes: assumeYes() });

  if (isProd && decision === 'refuse') {
    errorExit(`${feature} is enabled but its dependencies are missing.\nRun "${installCommand}" before rebuilding (a production build outside an interactive terminal doesn't install packages).`, origin);
  }

  print.warn(`${feature} is enabled but its dependencies are missing.`);
  print.gray('Required packages:');
  missing.forEach((dep) => print.gray(`  - ${dep.name}@${dep.version}`));

  let shouldInstall;
  if (decision === 'install') {
    print.gray(`-y/--yes passed. Installing automatically: ${installCommand}`);
    shouldInstall = true;
  } else if (decision === 'prompt') {
    shouldInstall = await promptBoolean('Install them now?');
  } else {
    // The dev watcher (NUTIN_WATCH) runs its builds without a terminal, and no flag reaches them.
    const retry = process.env.NUTIN_WATCH === '1'
      ? 'then restart the dev server'
      : `or build with "${buildWithYes(packageManager)}" to install them automatically`;
    errorExit(`They can't be installed from a non-interactive shell. Run "${installCommand}", ${retry}.`, origin);
  }

  if (!shouldInstall) {
    print.boldError(`Aborting. Install them with "${installCommand}".`);
    process.exit(1);
  }

  try {
    await runCommand(command, args, { env: installEnv(process.env) });
  } catch (err) {
    errorExit(err, `${origin}-install`);
  }
}
