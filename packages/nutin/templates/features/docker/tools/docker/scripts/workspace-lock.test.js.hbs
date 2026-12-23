import fs from 'fs';
import os from 'os';
import path from 'path';
import { workspaceLockProblem } from './workspace-lock.js';

describe('workspaceLockProblem', () => {
  let ws;
  let app;

  beforeEach(() => {
    ws = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-workspace-lock-')));
    app = path.join(ws, 'apps', 'app');
    fs.mkdirSync(app, { recursive: true });
    fs.writeFileSync(path.join(app, 'package.json'), '{ "name": "app" }');
  });

  afterEach(() => {
    fs.rmSync(ws, { recursive: true, force: true });
  });

  it('reports a project in a workspace, whose lock file is at the root', () => {
    fs.writeFileSync(path.join(ws, 'package.json'), '{ "private": true, "workspaces": ["apps/*"] }');
    fs.writeFileSync(path.join(ws, 'package-lock.json'), '{}');

    const problem = workspaceLockProblem(app);
    expect(problem).toContain(`part of a workspace (${path.join('..', '..')})`);
    expect(problem).toContain('the root as the build context');
  });

  it('is null for a project with its own lock file, even in a workspace', () => {
    fs.writeFileSync(path.join(ws, 'pnpm-workspace.yaml'), 'packages:\n  - apps/*\n');
    fs.writeFileSync(path.join(app, 'pnpm-lock.yaml'), '');

    expect(workspaceLockProblem(app)).toBe(null);
  });

  it('is null outside a workspace, even when a parent folder has a lock file', () => {
    fs.writeFileSync(path.join(ws, 'package.json'), '{ "private": true }');
    fs.writeFileSync(path.join(ws, 'package-lock.json'), '{}');

    expect(workspaceLockProblem(app)).toBe(null);
  });
});
