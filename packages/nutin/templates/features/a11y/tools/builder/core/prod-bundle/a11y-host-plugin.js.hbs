import fs from 'fs';
import path from 'path';
import { PATHS } from '../app/paths.js';

// a11y-elements' host module: the one module of the library a host app may replace (its sanitizer,
// Trusted Types policy and markup type). Its own modules import it as ./host.js, and pages as
// "a11y-elements/core/host".
const HOST_IMPORT = /(^|[\\/])host\.js$|^a11y-elements\/core\/host$/;
const PACKAGE_SPECIFIER = 'a11y-elements/core/host';

// Package folder → whether it's a11y-elements (its package.json's name), for the build.
const a11yPackageCache = new Map();

function isA11yPackageDir(dir) {
  if (!a11yPackageCache.has(dir)) {
    let name;
    try {
      name = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf-8')).name;
    } catch {
      name = undefined;
    }
    a11yPackageCache.set(dir, name === 'a11y-elements');
  }
  return a11yPackageCache.get(dir);
}

/**
 * Whether `file` is a11y-elements' dist/core/host.js: in any copy of the package (hoisted, nested,
 * or installed from a folder through a symlink), whatever that copy's folder is called.
 */
export function isA11yHostFile(file) {
  // First the name, which needs no file system access: the test hook asks about every module tests load.
  // A symlinked package folder keeps its files' names.
  if (path.basename(file) !== 'host.js') return false;
  let real;
  try {
    real = fs.realpathSync(file);
  } catch {
    return false;
  }
  const core = path.dirname(real);
  const dist = path.dirname(core);
  return path.basename(real) === 'host.js' && path.basename(core) === 'core' && path.basename(dist) === 'dist'
    && isA11yPackageDir(path.dirname(dist));
}

/**
 * The adapter for a bundle whose entry is `entryFile`: core/a11y-host.ts or .js, like the entry.
 * Core's modules then come in once (a .ts adapter in a bundle of tsc's .js output would bring a
 * second html.helper, and its SafeHtml).
 */
export function a11yHostAdapter(entryFile) {
  return path.join(PATHS.tempSource, 'core', `a11y-host${path.extname(entryFile)}`);
}

/**
 * Points every import of a11y-elements' host module at `adapter` (see a11yHostAdapter), so the
 * library runs on the app's own sanitizer and policy, and its default ones aren't bundled.
 */
export function a11yHostPlugin({ adapter }) {
  return {
    name: 'nutin-a11y-host',
    setup(build) {
      build.onResolve({ filter: HOST_IMPORT }, (args) => {
        if (args.path === PACKAGE_SPECIFIER) return { path: adapter };
        if (!args.path.startsWith('.')) return undefined;
        return isA11yHostFile(path.resolve(args.resolveDir, args.path)) ? { path: adapter } : undefined;
      });
    },
  };
}
