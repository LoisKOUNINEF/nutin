import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import { isInstalled, packageDir, detectPackageManager, findWorkspaceRoot, getDevInstallArgs, buildWithYes, installDecision, installEnv } from './ensure-deps.js';

// A workspace: ws/package.json lists app/, whose fake-dep is hoisted to ws/node_modules.
function writeWorkspace() {
  const ws = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-ensure-deps-')));
  const app = path.join(ws, 'app');
  const write = (file, content) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  };
  write(path.join(ws, 'package.json'), { private: true, workspaces: ['app'] });
  write(path.join(ws, 'node_modules', 'fake-dep', 'package.json'), { name: 'fake-dep', version: '1.0.0' });
  write(path.join(ws, 'node_modules', 'unlisted-dep', 'package.json'), { name: 'unlisted-dep', version: '1.0.0' });
  // "exports" without ./package.json: resolving "<name>/package.json" fails.
  write(path.join(ws, 'node_modules', 'closed-dep', 'package.json'), { name: 'closed-dep', version: '1.0.0', exports: { '.': './index.js' } });
  write(path.join(app, 'package.json'), { name: 'app', devDependencies: { 'fake-dep': '^1.0.0', 'closed-dep': '^1.0.0', 'missing-dep': '^1.0.0' } });
  return { ws, app, write };
}

describe('ensure-deps', () => {
  it('getDevInstallArgs uses "install -D" for npm and "add -D" for the others', () => {
    const deps = [{ name: 'a', version: '^1.0.0' }, { name: '@scope/b', version: '^2.0.0' }];

    expect(getDevInstallArgs('npm', deps)).toEqual(['npm', ['install', '-D', 'a@^1.0.0', '@scope/b@^2.0.0']]);
    expect(getDevInstallArgs('pnpm', deps)).toEqual(['pnpm', ['add', '-D', 'a@^1.0.0', '@scope/b@^2.0.0']]);
    expect(getDevInstallArgs('yarn', deps)[1][0]).toBe('add');
    expect(getDevInstallArgs('bun', deps)[1][0]).toBe('add');
  });

  it('buildWithYes passes -y after "--" with npm only', () => {
    expect(buildWithYes('npm')).toBe('npm run build -- -y');
    expect(buildWithYes('pnpm')).toBe('pnpm run build -y');
    expect(buildWithYes('yarn')).toBe('yarn run build -y');
    expect(buildWithYes('bun')).toBe('bun run build -y');
  });

  it('isInstalled finds a listed dependency hoisted to a parent node_modules', () => {
    const { ws, app } = writeWorkspace();
    try {
      expect(isInstalled('fake-dep', app)).toBe(true);
      expect(isInstalled('closed-dep', app)).toBe(true);
      expect(packageDir('fake-dep', app)).toBe(path.join(ws, 'node_modules', 'fake-dep'));
      expect(packageDir('closed-dep', app)).toBe(path.join(ws, 'node_modules', 'closed-dep'));
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('isInstalled is false for a missing dependency, or one the project\'s package.json doesn\'t list', () => {
    const { ws, app } = writeWorkspace();
    try {
      expect(isInstalled('missing-dep', app)).toBe(false);
      expect(packageDir('missing-dep', app)).toBe(null);
      // Found in a parent node_modules, but not the project's own: its install wouldn't have it.
      expect(isInstalled('unlisted-dep', app)).toBe(false);
      expect(packageDir('unlisted-dep', app)).toBe(path.join(ws, 'node_modules', 'unlisted-dep'));
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('a package installed after it was looked for can be imported in the same process', async () => {
    const { ws, app, write } = writeWorkspace();
    try {
      fs.mkdirSync(path.join(app, 'node_modules'));
      expect(packageDir('late-dep', app)).toBe(null);
      // As ensureDeps' install does, then the build step's import().
      write(path.join(app, 'node_modules', 'late-dep', 'package.json'), { name: 'late-dep', type: 'module', exports: './main.js' });
      write(path.join(app, 'node_modules', 'late-dep', 'main.js'), 'export default 42;');
      write(path.join(app, 'load.mjs'), "export const load = async () => (await import('late-dep')).default;");
      const { load } = await import(pathToFileURL(path.join(app, 'load.mjs')).href);
      expect(await load()).toBe(42);
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('isInstalled counts dependencies, devDependencies and optionalDependencies, whatever the version, not peerDependencies', () => {
    const { ws, app, write } = writeWorkspace();
    try {
      for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
        write(path.join(app, 'package.json'), { name: 'app', [field]: { 'fake-dep': '' } });
        expect(isInstalled('fake-dep', app)).toBe(true);
      }
      write(path.join(app, 'package.json'), { name: 'app', peerDependencies: { 'fake-dep': '^1.0.0' } });
      expect(isInstalled('fake-dep', app)).toBe(false);
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('detectPackageManager: the project\'s own lock file, else its workspace root\'s, else npm', () => {
    const { ws, app, write } = writeWorkspace();
    try {
      expect(findWorkspaceRoot(app)).toBe(ws);
      expect(detectPackageManager(app)).toBe('npm');
      write(path.join(ws, 'yarn.lock'), '');
      expect(detectPackageManager(app)).toBe('yarn');
      write(path.join(app, 'bun.lock'), '');
      expect(detectPackageManager(app)).toBe('bun');
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('detectPackageManager: a pnpm workspace is marked by pnpm-workspace.yaml', () => {
    const { ws, app, write } = writeWorkspace();
    try {
      write(path.join(ws, 'package.json'), { private: true });
      write(path.join(ws, 'pnpm-workspace.yaml'), 'packages:\n  - app\n');
      write(path.join(ws, 'pnpm-lock.yaml'), '');
      expect(findWorkspaceRoot(app)).toBe(ws);
      expect(detectPackageManager(app)).toBe('pnpm');
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('detectPackageManager ignores the lock file of a parent folder that isn\'t a workspace root', () => {
    const { ws, app, write } = writeWorkspace();
    try {
      write(path.join(ws, 'package.json'), { private: true });
      write(path.join(ws, 'pnpm-lock.yaml'), '');
      expect(findWorkspaceRoot(app)).toBe(null);
      expect(detectPackageManager(app)).toBe('npm');
    } finally {
      fs.rmSync(ws, { recursive: true, force: true });
    }
  });

  it('installDecision: a dev build asks on a terminal, and installs with -y even without one', () => {
    expect(installDecision({ isProd: false, tty: true, yes: false })).toBe('prompt');
    expect(installDecision({ isProd: false, tty: true, yes: true })).toBe('install');
    expect(installDecision({ isProd: false, tty: false, yes: true })).toBe('install');
    expect(installDecision({ isProd: false, tty: false, yes: false })).toBe('refuse');
  });

  it('installDecision: a production build installs only from a terminal, never with -y alone', () => {
    expect(installDecision({ isProd: true, tty: true, yes: false })).toBe('prompt');
    expect(installDecision({ isProd: true, tty: true, yes: true })).toBe('install');
    expect(installDecision({ isProd: true, tty: false, yes: true })).toBe('refuse');
    expect(installDecision({ isProd: true, tty: false, yes: false })).toBe('refuse');
  });

  it('installEnv drops NODE_ENV, so a prod build\'s install adds devDependencies instead of pruning them', () => {
    const env = { NODE_ENV: 'production', PATH: '/bin', NUTIN_ASSUME_YES: '1' };

    expect(installEnv(env)).toEqual({ PATH: '/bin', NUTIN_ASSUME_YES: '1' });
    expect(env.NODE_ENV).toBe('production');
  });
});
