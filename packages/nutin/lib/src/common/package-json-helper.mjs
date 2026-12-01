import { promiseExec } from '../utils/promise-exec-alias.mjs';
import { print } from '../utils/print.mjs';
import { UserError } from '../utils/errors.mjs';
import * as fsExtra from 'fs-extra';
import * as path from 'path';

const fs = fsExtra.default;

export const PACKAGE_MANAGERS = ['npm', 'yarn', 'pnpm', 'bun'];

// How to run a package.json script with flags: npm needs "--" before them.
// yarn, pnpm and bun pass them on as they are.
export function runScriptCommand(packageManager, script, flags = '') {
  if (!flags) return `${packageManager} run ${script}`;
  return packageManager === 'npm' ? `npm run ${script} -- ${flags}` : `${packageManager} run ${script} ${flags}`;
}

export async function detectPackageManager(projectPath) {
  if (await fs.pathExists(path.join(projectPath, 'pnpm-lock.yaml'))) return 'pnpm';
  if (await fs.pathExists(path.join(projectPath, 'yarn.lock'))) return 'yarn';
  // bun 1.x switched its default lockfile from the binary bun.lockb to a text-based bun.lock.
  // check both since either can be present depending on the bun version that created the project.
  if (await fs.pathExists(path.join(projectPath, 'bun.lock'))) return 'bun';
  if (await fs.pathExists(path.join(projectPath, 'bun.lockb'))) return 'bun';
  return 'npm';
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

// Names the ../workflows extension CI calls: package:extension:<browser>, lint:extension.
export function getExtensionScripts() {
  const prodBuild = 'node tools/builder/builder.js --prod';
  const packageScript = 'node tools/extension/package-extension.js';
  return {
    "package:extension": `${prodBuild} && ${packageScript}`,
    "package:extension:chrome": `${prodBuild} && ${packageScript} --browser chrome`,
    "package:extension:firefox": `${prodBuild} && ${packageScript} --browser firefox`,
    "validate:extension": "node tools/extension/validate-extension.js",
    "lint:extension": "web-ext lint --source-dir dist/firefox",
  };
}

// The widget release check (validate:widget).
export function getWidgetScripts() {
  return {
    "validate:widget": "node tools/widget/validate-widget.js",
  };
}

export function getAllScripts(context) {
  const { docker, markdown, lang, extension, widget, dev } = context;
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
  if (extension) scripts = { ...scripts, ...getExtensionScripts() };
  if (widget) scripts = { ...scripts, ...getWidgetScripts() };

  if (docker) scripts = { ...scripts, ...getDockerScripts() };
  if (markdown) scripts = { ...scripts, ...getMarkdownScripts() };

  return scripts;
}
