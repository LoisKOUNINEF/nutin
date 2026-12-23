// Points a11y-elements' host module at the app's adapter (core/a11y-host.ts) while tests run, as the
// build does (see a11yHostPlugin): tests import a11y-elements from node_modules, not from a bundle.
// The hook applies to the thread that imports this file: the runner, and each isolate worker.
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { isA11yHostFile } from '../builder/core/prod-bundle/a11y-host-plugin.js';

// The adapter as the dev build compiles it, next to the core modules the tests import.
const ADAPTER_URL = new URL('../../dist/src/core/a11y-host.js', import.meta.url).href;

/**
 * Where `resolved` (a URL Node resolved an import to) really loads from: the adapter for
 * a11y-elements' dist/core/host.js, whichever way it was imported ("a11y-elements/core/host", or
 * ./host.js from the library's own modules), and `resolved` itself for everything else.
 */
export function redirectA11yHost(resolved) {
  return resolved.startsWith('file:') && isA11yHostFile(fileURLToPath(resolved)) ? ADAPTER_URL : resolved;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    const url = redirectA11yHost(result.url);
    return url === result.url ? result : { ...result, url };
  },
});
