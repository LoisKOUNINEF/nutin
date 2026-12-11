#!/usr/bin/env node

// Checks the production build before it's released, and prints how to embed it: what dist/src
// ships, widget.js's size, and the snippet for a host page (for a widget in both modes, the same for
// widget.shadow.js, at the URL next to widget.js's). `--url <where widget.js is served>`
// sets the snippet's URL, and `--sri` adds an integrity hash: only for a URL whose file never changes
// (/v1.2.0/widget.js). Fails when widget.js is over nutin.config.js "widget.budget".
import fs from 'fs';
import path from 'path';
import { print, errorExit, UserError } from '../utils/index.js';
import { readWidgetTags } from '../builder/core/widget/widget-tags.js';
import { resolveWidgetConfig, widgetFileOf } from '../builder/core/widget/widget-config.js';
import { embedSnippet, isVersionedUrl, parseSnippetArgs, siblingUrl } from './embed-snippet.js';
import { budgetLabel, sizes, budgetSizes, checkBudget } from './widget-budget.js';
import { checkShippedFiles, checkBuiltModes } from './shipped-files.js';
import nutinConfig from '../../nutin.config.js';

const DIST = path.resolve('dist', 'src');
const MODE_LABELS = { light: 'light DOM', shadow: 'shadow DOM' };

function validateWidget() {
  // Checked first: a mistyped option fails before the build is read.
  const { url, sri, placeholder } = parseSnippetArgs(process.argv.slice(2));
  if (!fs.existsSync(DIST)) throw new UserError('No dist/src: run "npm run build:prod" first.');
  const files = fs.readdirSync(DIST, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !/\.(gz|br)$/.test(entry.name))
    .map((entry) => path.relative(DIST, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  // One bundle per mode in nutin.config.js "widget.encapsulation": widget.js, and widget.shadow.js with both.
  const { modes, budget } = resolveWidgetConfig(nutinConfig.widget);
  const bundles = modes.map((mode) => {
    const name = widgetFileOf(mode, modes);
    const bundlePath = path.join(DIST, `${name}.js`);
    const content = fs.existsSync(bundlePath) ? fs.readFileSync(bundlePath) : null;
    // The CSS bundled into it, as the build compiled it (outside dist/src: never served).
    const cssPath = path.resolve('dist', `.${name}.css`);
    return { mode, file: `${name}.js`, content, cssPath, label: modes.length > 1 ? ` (${MODE_LABELS[mode]})` : '' };
  });

  // Before the files: a build in other modes would only show as a missing file, or not at all.
  const modesProblem = checkBuiltModes(readBuiltModes(), modes);
  if (modesProblem) throw new UserError(`${modesProblem}: run "npm run build:prod" again.`);

  const problems = checkShippedFiles(files, bundles.map(({ file, content }) => ({ file, content: content?.toString('utf-8') ?? null })));
  if (problems.length) throw new UserError(`dist/src isn't releasable:\n  - ${problems.join('\n  - ')}`);

  const over = [];
  for (const bundle of bundles) {
    const { min, gzip, brotli } = sizes(bundle.content);
    print.boldSuccess(`${bundle.file}${bundle.label}: ${min} B (minified) / ${gzip} B (gzip) / ${brotli} B (brotli)`);
    over.push(...checkWidgetBudget(bundle, files, budget));
  }
  print.gray(`${files.length} file(s) in dist/src`);
  if (over.length) {
    throw new UserError(`Over budget (nutin.config.js "widget.budget"):\n  - ${over.join('\n  - ')}`);
  }

  // The snippet's URL is widget.js's; widget.shadow.js is next to it, as the shared assets/ require.
  for (const bundle of bundles) {
    print.info(`\nFor a host page${bundle.label}:\n`);
    const bundleUrl = bundle.file === 'widget.js' ? url : siblingUrl(url, bundle.file);
    console.log(embedSnippet(bundleUrl, readWidgetTags(), bundle.content, { sri }));
  }
  printSnippetHint({ url, sri, placeholder, both: modes.length > 1 });
}

// dist/.widget-modes.json (finalize-build.js): the modes dist/ was built in, or null in a build from
// before it.
function readBuiltModes() {
  try {
    return JSON.parse(fs.readFileSync(path.resolve('dist', '.widget-modes.json'), 'utf-8'));
  } catch {
    return null;
  }
}

function printSnippetHint({ url, sri, placeholder, both }) {
  if (placeholder) {
    print.gray(`\nThe URL is a placeholder: pass --url <where widget.js is served>${both ? ' (widget.shadow.js is served next to it)' : ''}.`);
    return;
  }
  if (sri) return;
  if (isVersionedUrl(url)) {
    print.gray('\nNo integrity hash: this URL looks versioned. If its file never changes once published, add --sri for one.');
    return;
  }
  print.gray('\nNo integrity hash: a URL that serves each new build under the same name can\'t have one (a pasted hash would block the next deploy). Serve a versioned URL (/v1.2.0/widget.js) and add --sri.');
}

// nutin.config.js "widget.budget", for one bundle: prints what's left, and returns each size over it
// (with what it counts), for validateWidget() to fail with.
function checkWidgetBudget({ file, content, cssPath }, files, budget) {
  if (!budget) return [];
  const include = budget.include ?? [];
  const css = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf-8') : null;
  const assets = files.filter((name) => name.startsWith('assets/')).map((name) => fs.readFileSync(path.join(DIST, name)));
  const { measured, js, css: cssSizes, split } = budgetSizes({ widgetJs: content, css, assets }, include);
  if (split) {
    print.gray(`  JS ${js.min} / ${js.gzip} / ${js.brotli} B, CSS ${cssSizes.min} / ${cssSizes.gzip} / ${cssSizes.brotli} B (min / gzip / brotli)`);
  } else if (!include.includes('css')) {
    print.warn(`The CSS couldn't be told apart in ${file} (no dist/${path.basename(cssPath)}: rebuild): the budget counts all of ${file}.`);
  }
  const counted = budgetLabel(include, split, file);
  const result = checkBudget(measured, budget);
  if (result.over.length) return result.over.map((size) => `${counted}, ${size}`);
  print.info(`  Within budget (${counted}): ${result.headroom.join(', ')} left.`);
  return [];
}

try {
  validateWidget();
} catch (err) {
  errorExit(err, 'validate-widget');
}
