import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { errorExit, UserError } from '../../../utils/index.js';
import { PATHS } from '../app/paths.js';
import { builderConfig } from '../../builder.config.js';
import { clientDefine, slimConfigPlugin, DEV_OVERRIDES, classFeatureSupport } from './bundle-options.js';
import { widgetFileOf } from '../widget/widget-config.js';

// The widget shell's entry: it defines src/app/widgets.ts's elements, with main.css inside, as text.
const ENTRY_DIR = path.join(PATHS.tempSource, 'core', 'widget');
const MAIN_CSS = path.join(PATHS.tempSource, 'main.css');
// This pass's mode (builder.config.js): widget, or widget.shadow.
const BUNDLE_NAME = widgetFileOf(builderConfig.widget.encapsulation, builderConfig.widget.modes);
// Prod bundles straight from the copied .ts sources (tsc runs --noEmit there);
// dev bundles tsc's emitted .js, which is kept on disk for testin-nutin.
const ENTRY_FILE = path.join(ENTRY_DIR, builderConfig.isProd ? 'entry.ts' : 'entry.js');

async function build() {
  await esbuild.build({
    ...builderConfig.esbuild,
    ...(builderConfig.isProd ? {} : DEV_OVERRIDES),
    supported: { ...classFeatureSupport(builderConfig.lowerClassFeatures), ...builderConfig.esbuild.supported },
    platform: 'browser',
    // A classic script: the host page loads it with <script src defer>, and it defines globals for no one.
    format: 'iife',
    legalComments: 'none',
    loader: {
      '.json': 'json',
      '.css': 'text',
    },
    define: clientDefine(builderConfig),
    plugins: [slimConfigPlugin()],
    // One file per mode, widget.js (widget.shadow.js for the shadow-DOM pass of a widget in both modes):
    // a dynamic import() is bundled in. It keeps its name (no content hash): host pages link to it, so
    // version it in the URL or at the CDN instead.
    entryPoints: [{ in: ENTRY_FILE, out: BUNDLE_NAME }],
    outdir: PATHS.tempSource,
    keepNames: false,
  });
  // Inside the bundle now: not shipped. Kept as dist/.widget.css (.widget.shadow.css), outside dist/src,
  // for validate:widget's size budget (widget.budget.include), which tells the JS and the CSS apart.
  // The next mode's pass compiles its own main.css.
  fs.renameSync(MAIN_CSS, path.join(PATHS.temp, `.${BUNDLE_NAME}.css`));
  // The rules a shadow root ignores (check-widget-css.js), inside widget.js too.
  fs.rmSync(path.join(PATHS.tempSource, 'document.css'), { force: true });
}

build().catch((err) => {
  // A build failure (err.errors): esbuild has printed each error with its file and line.
  errorExit(Array.isArray(err.errors) ? new UserError(`${err.errors.length} bundling error(s): see above.`) : err, 'esbuild');
});
