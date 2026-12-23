#!/usr/bin/env node

import path from 'path';
import { readFileSync } from 'fs';
import { spawn } from 'child_process';
import { print, runScript, errorExit, isDryRun } from '../../utils/index.js';
import { BUILD_FLAGS, parseDockerFlags, buildCommand, imageName, helpText } from './docker-args.js';
import { workspaceLockProblem } from './workspace-lock.js';

const USAGE = 'npm run docker:build -- [flags]';

let flags;
try {
  flags = parseDockerFlags(process.argv.slice(2), BUILD_FLAGS);
} catch (err) {
  errorExit(err.message, 'docker:build');
}

if (flags.help) {
  console.info(helpText(BUILD_FLAGS, USAGE));
  process.exit(0);
}

const { name: projectName } = JSON.parse(readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'));

// isDryRun(): "npm run docker:build --dry-run"
const dryRun = flags['dry-run'] || isDryRun();
// validate-docker checks the config either way, but only writes Dockerfile and nginx.conf for a real build.
if (dryRun) process.env.NUTIN_DRY_RUN = '1';

runScript(path.join(process.cwd(), 'tools', 'docker', 'scripts', 'validate-docker.js'), 'Validating Docker configuration...');

// Website: built from the monorepo root, the Dockerfile copies resources/ (the Markdown sources) itself.
const context = path.resolve(process.cwd(), '..', '..');
const lockProblem = workspaceLockProblem(context);
if (lockProblem) errorExit(lockProblem, 'docker:build');

const args = buildCommand(flags, { image: imageName(projectName), context });

if (dryRun) {
  print.boldSection(`Would run: docker ${args.join(' ')}`);
  print.gray('Dry run: nothing was built. The Docker configuration was checked; tools/docker/Dockerfile and nginx.conf were left as they are.');
  process.exit(0);
}

print.boldSection(`Running: docker ${args.join(' ')}`);

const child = spawn('docker', args, { stdio: 'inherit' });
child.on('error', (err) => {
  print.boldError(`Failed to start docker: ${err.message}.`);
  print.gray('Is Docker installed, and running?');
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 1));
