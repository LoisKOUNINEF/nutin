import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { PATHS } from '../../app/paths.js';
import { builderConfig } from '../../../builder.config.js';
import { sharedDefine } from '../../prod-bundle/bundle-options.js';
import { readDataFilesMap } from '../../prod-bundle/data-files.js';
import { a11yHostPlugin, a11yHostAdapter } from '../../prod-bundle/a11y-host-plugin.js';

const SSR_DIR = path.join(PATHS.temp, '.ssr');
const ENTRY_FILE = path.join(PATHS.tempApp, '__ssr-entry.ts');
const OUT_FILE = path.join(SSR_DIR, 'ssr-bundle.mjs');

const ENTRY_CONTENT = `export { appRoutes } from './routes.js';
export { I18nService, Service, SecurityHelper, registerPipes } from '../core/index.js';
export * as RouteGuardsManager from '../core/services/router/helpers/route-guard-manager.helper.js';
export { NavbarComponent } from './components/globals/navbar/navbar.component.js';
export { FooterComponent } from './components/globals/footer/footer.component.js';
`;

/**
 * Bundles a synthetic entry (re-exporting appRoutes + I18nService/Service) targeting Node,
 * so generate-seo-html.js can import it and render real Views in a linkedom environment.
 * Written outside dist-build/src so hash-files.js/compress-files.js never see it.
 */
export async function buildSsrBundle() {
  fs.mkdirSync(SSR_DIR, { recursive: true });
  fs.writeFileSync(ENTRY_FILE, ENTRY_CONTENT, 'utf-8');

  try {
    await esbuild.build({
      ...builderConfig.esbuild,
      platform: 'node',
      format: 'esm',
      target: ['node24'],
      minify: false,
      drop: [],
      legalComments: 'none',
      loader: {
        '.json': 'json',
      },
      // The same data files map as the client bundle, so prerendering fetches the same URLs.
      define: sharedDefine({ ...builderConfig, isProd: true, dataFiles: readDataFilesMap() }),
      entryPoints: [ENTRY_FILE],
      outfile: OUT_FILE,
      // As in the client bundle: a11y-elements prerenders on core's sanitizer.
      plugins: [a11yHostPlugin({ adapter: a11yHostAdapter(ENTRY_FILE) })],
      keepNames: true,
    });
  } finally {
    fs.rmSync(ENTRY_FILE, { force: true });
  }

  return pathToFileURL(OUT_FILE).href;
}

export function cleanupSsrBundle() {
  fs.rmSync(SSR_DIR, { recursive: true, force: true });
}
