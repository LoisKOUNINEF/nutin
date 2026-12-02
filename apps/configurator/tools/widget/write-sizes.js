#!/usr/bin/env node

// After the production build: writes dist/src/widget-sizes.json, widget.js's own sizes, which the
// configurator's "What this widget weighs" panel loads when it's opened. The same figures as
// validate:widget (widget-budget.js): all of widget.js, its JS and CSS apart, and dist/src/assets/.
// No timestamp: the same build gives the same file.
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { errorExit, UserError } from '../utils/index.js';
import { budgetSizes } from './widget-budget.js';

const DIST = path.resolve('dist', 'src');
const WIDGET_CSS = path.resolve('dist', '.widget.css');
export const SIZES_FILE = 'widget-sizes.json';

export function widgetSizesReport({ widgetJs, css }) {
  const { js, css: cssSizes, split } = budgetSizes({ widgetJs, css });
  return {
    widgetJs: budgetSizes({ widgetJs }, ['css']).measured,
    split,
    js,
    css: cssSizes,
  };
}

function writeSizes() {
  const widgetPath = path.join(DIST, 'widget.js');
  if (!fs.existsSync(widgetPath)) throw new UserError('No dist/src/widget.js: run "npm run build:prod" first.');
  const css = fs.existsSync(WIDGET_CSS) ? fs.readFileSync(WIDGET_CSS, 'utf-8') : null;
  const report = widgetSizesReport({ widgetJs: fs.readFileSync(widgetPath), css });
  fs.writeFileSync(path.join(DIST, SIZES_FILE), `${JSON.stringify(report)}\n`);
  console.log(`Wrote dist/src/${SIZES_FILE}: widget.js ${report.widgetJs.min} / ${report.widgetJs.gzip} / ${report.widgetJs.brotli} B (min / gzip / brotli).`);
}

// Run as a script (not imported by its test).
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    writeSizes();
  } catch (err) {
    errorExit(err, 'write-sizes');
  }
}
