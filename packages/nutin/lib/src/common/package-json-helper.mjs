import { promiseExec } from '../utils/promise-exec-alias.mjs';
import { print } from '../utils/print.mjs';
import { UserError } from '../utils/errors.mjs';
import * as fsExtra from 'fs-extra';
import * as path from 'path';
import { typeScripts } from './project-types.mjs';

const fs = fsExtra.default;

export const PACKAGE_MANAGERS = ['npm', 'yarn', 'pnpm', 'bun'];

// How to run a package.json script with flags: npm needs "--" before them.
// yarn, pnpm and bun pass them on as they are.
export function runScriptCommand(packageManager, script, flags = '') {
  if (!flags) return `${packageManager} run ${script}`;
  return packageManager === 'npm' ? `npm run ${script} -- ${flags}` : `${packageManager} run ${script} ${flags}`;
}

// bun 1.x switched its default lockfile from the binary bun.lockb to a text-based bun.lock:
// either can be there, depending on the bun version that created the project.
const LOCK_FILES = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['package-lock.json', 'npm'],
];

async function lockFileManager(dir) {
  for (const [file, manager] of LOCK_FILES) {
    if (await fs.pathExists(path.join(dir, file))) return manager;
  }
  return null;
}

// The nearest folder above the project that is a workspace root (package.json "workspaces",
// or pnpm-workspace.yaml), or null. Same rule as the generated tools/utils/ensure-deps.js.
export async function findWorkspaceRoot(projectPath) {
  for (let dir = path.dirname(path.resolve(projectPath)); ; dir = path.dirname(dir)) {
    if (await fs.pathExists(path.join(dir, 'pnpm-workspace.yaml'))) return dir;
    const packageJson = await fs.readJSON(path.join(dir, 'package.json')).catch(() => null);
    if (packageJson?.workspaces) return dir;
    if (path.dirname(dir) === dir) return null;
  }
}

// From the project's lock file, else its workspace root's; npm by default.
// Lock files in other parent folders are ignored.
export async function detectPackageManager(projectPath) {
  const own = await lockFileManager(projectPath);
  if (own) return own;
  const workspaceRoot = await findWorkspaceRoot(projectPath);
  return (workspaceRoot && (await lockFileManager(workspaceRoot))) ?? 'npm';
}

export async function installDependencies(projectPath, packageManager) {
  print.section(`📦 Installing dependencies with ${packageManager}...`);

  const installCommand = getInstallCommand(packageManager);
  try {
    await promiseExec(installCommand, { cwd: projectPath, maxBuffer: 1024 * 1024 * 10 });
  } catch (err) {
    const output = `${err.stdout ?? ''}\n${err.stderr ?? ''}`;

    // pnpm >=10 refuses to run devDependency postinstall/build scripts by default.
    // It exits non-zero even though every package installed successfully.
    // Recover by approving them here (writes pnpm-workspace.yaml,
    // also stops every later `pnpm run <script>` from re-triggering the same check).
    if (packageManager === 'pnpm' && /ERR_PNPM_IGNORED_BUILDS/.test(output)) {
      print.warn('⚠️ pnpm flagged some build scripts as needing approval — approving automatically...');
      try {
        await promiseExec('pnpm approve-builds --all', { cwd: projectPath, maxBuffer: 1024 * 1024 * 10 });
        return;
      } catch (approveErr) {
        print.error(`pnpm approve-builds --all also failed: ${approveErr.message}`);
      }
    }

    if (err.stdout) print.gray(err.stdout);
    if (err.stderr) print.error(err.stderr);
    const folder = path.basename(projectPath);
    throw new UserError(`"${installCommand}" failed: see the output above for the cause.`, {
      hint: `The project was created in "${folder}": once the cause is fixed, run "cd ${folder}" then "${installCommand}".`,
    });
  }
}

export function getCiCommand(packageManager) {
  switch (packageManager) {
    case 'yarn':
      return 'yarn install --frozen-lockfile';
    case 'pnpm':
      return 'pnpm install --frozen-lockfile';
    case 'bun':
      return 'bun install --frozen-lockfile'
    default:
      return 'npm ci';
  }
}

export function getInstallCommand(packageManager) {
  switch (packageManager) {
    case 'yarn':
      return 'yarn install';
    case 'pnpm':
      return 'pnpm install';
    case 'bun':
      return 'bun install'
    default:
      return 'npm install';
  }
}

export function getDockerScripts() {
  const dockerScriptsDir = 'node tools/docker/scripts'
  return {
    "docker:build": `${dockerScriptsDir}/docker-build.js`,
    "docker:run": `${dockerScriptsDir}/docker-run.js`
  };
}

export function getMarkdownScripts() {
  return {
    "markdown:check": "node tools/builder/core/markdown/generate-markdown-pages.js --check"
  };
}

// The package.json sections a package can be listed in. nutin-add never lists a feature's package in a
// second one (a11y-elements kept in devDependencies stays there), and nutin-update's drift check finds it there.
export const PACKAGE_SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];

// The packages each feature needs, by package.json section. nutin-add writes them, and buildPackageJson()
// lists them so nutin-update compares them like the base devDependencies.
// markdown's are build tools: its build step's ensureDeps() installs them if they're missing, with the
// ranges written in generate-markdown-pages.js.hbs (literal: nutin-update renders old templates as the
// merge base, so they can't read this table). package-json-helper.test.mjs checks they match.
// a11y's is the app's runtime library: tsc and the bundle need it, so it's in "dependencies".
export const FEATURE_DEPENDENCIES = {
  markdown: { devDependencies: { "marked": "^18.3.0", "gray-matter": "^4.0.3" } },
  a11y: { dependencies: { "a11y-elements": "^1.5.0" } },
};

// { dependencies, devDependencies } of the features the context has on.
export function getFeatureDependencies(context) {
  const result = { dependencies: {}, devDependencies: {} };
  for (const [feature, sections] of Object.entries(FEATURE_DEPENDENCIES)) {
    if (!context[feature]) continue;
    for (const [section, deps] of Object.entries(sections)) Object.assign(result[section], deps);
  }
  return result;
}

export function getAllScripts(context) {
  const { docker, markdown, lang, type, dev } = context;
  const build = 'node tools/builder/builder.js';

  const baseScripts = {
    "build": `${build}`,
    "build:prod": `${build} --prod`,
    ...(lang === 'js' ? {} : { "typecheck": `${build} --typecheck` }),
    "serve": `${build} && node tools/dev/serve.js`,
    "serve:only": "node tools/dev/serve.js",
    "serve:prod": `${build} --prod && node tools/dev/serve.js`,
    "dev": "node tools/dev/dev-serve.js",
    "generate": "node tools/generator/generator.js",
    "testin-nutin": `${build} && node tools/testin-nutin/runner.js`,
    "testin-nutin:only": "node tools/testin-nutin/runner.js",
    "testin-nutin:watch": `${build} && node tools/testin-nutin/watch-tests.js`,
    "testin-nutin:coverage": `${build} && node tools/testin-nutin/runner.js --coverage`,
    "testin-nutin:verbose": `${build} && node tools/testin-nutin/runner.js --verbose`
  };

  let scripts = { ...baseScripts };

  // Types without dev mode (an extension page needs the browser's extension APIs, chrome.*):
  // no dev server. Build, then reload the extension in the browser.
  if (!dev) {
    ['serve', 'serve:only', 'serve:prod', 'dev'].forEach((name) => delete scripts[name]);
  }
  scripts = { ...scripts, ...typeScripts(type) };

  if (docker) scripts = { ...scripts, ...getDockerScripts() };
  if (markdown) scripts = { ...scripts, ...getMarkdownScripts() };

  return scripts;
}
