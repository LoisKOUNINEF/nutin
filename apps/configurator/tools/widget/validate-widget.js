#!/usr/bin/env node

// Checks the production build before it's released, and prints how to embed it: what dist/src
// ships, widget.js's size, and the snippet for a host page. `--url <where widget.js is served>`
// sets the snippet's URL, and `--sri` adds an integrity hash: only for a URL whose file never changes
// (/v1.2.0/widget.js). Fails when widget.js is over nutin.config.js "widget.budget".
import fs from 'fs';
import path from 'path';
import { print, errorExit, UserError } from '../utils/index.js';
import { readWidgetTags } from '../builder/core/widget/widget-tags.js';
import { resolveWidgetConfig } from '../builder/core/widget/widget-config.js';
import { embedSnippet, isVersionedUrl, parseSnippetArgs } from './embed-snippet.js';
import { budgetLabel, sizes, budgetSizes, checkBudget } from './widget-budget.js';
import { checkShippedFiles } from './shipped-files.js';
import nutinConfig from '../../nutin.config.js';

const DIST = path.resolve('dist', 'src');
// The CSS bundled into widget.js, as the build compiled it (outside dist/src: never served).
const WIDGET_CSS = path.resolve('dist', '.widget.css');

function validateWidget() {
  // Checked first: a mistyped option fails before the build is read.
  const { url, sri, placeholder } = parseSnippetArgs(process.argv.slice(2));
  if (!fs.existsSync(DIST)) throw new UserError('No dist/src: run "npm run build:prod" first.');
  const files = fs.readdirSync(DIST, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !/\.(gz|br)$/.test(entry.name))
    .map((entry) => path.relative(DIST, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
  const widgetPath = path.join(DIST, 'widget.js');
  const content = fs.existsSync(widgetPath) ? fs.readFileSync(widgetPath) : null;

  const problems = checkShippedFiles(files, content?.toString('utf-8') ?? null);
  if (problems.length) throw new UserError(`dist/src isn't releasable:\n  - ${problems.join('\n  - ')}`);

  const { min, gzip, brotli } = sizes(content);
  print.boldSuccess(`widget.js: ${min} B (minified) / ${gzip} B (gzip) / ${brotli} B (brotli), ${files.length} file(s) in dist/src`);
  checkWidgetBudget(content, files);

  print.info('\nFor a host page:\n');
  console.log(embedSnippet(url, readWidgetTags(), content, { sri }));
  printSnippetHint({ url, sri, placeholder });
}

function printSnippetHint({ url, sri, placeholder }) {
  if (placeholder) {
    print.gray('\nThe URL is a placeholder: pass --url <where widget.js is served>.');
    return;
  }
  if (sri) return;
  if (isVersionedUrl(url)) {
    print.gray('\nNo integrity hash: this URL looks versioned. If its file never changes once published, add --sri for one.');
    return;
  }
  print.gray('\nNo integrity hash: a URL that serves each new build under the same name can\'t have one (a pasted hash would block the next deploy). Serve a versioned URL (/v1.2.0/widget.js) and add --sri.');
}

// nutin.config.js "widget.budget": fails naming each size over it, else prints what's left.
function checkWidgetBudget(content, files) {
  const { budget } = resolveWidgetConfig(nutinConfig.widget);
  if (!budget) return;
  const include = budget.include ?? [];
  const css = fs.existsSync(WIDGET_CSS) ? fs.readFileSync(WIDGET_CSS, 'utf-8') : null;
  const assets = files.filter((file) => file.startsWith('assets/')).map((file) => fs.readFileSync(path.join(DIST, file)));
  const { measured, js, css: cssSizes, split } = budgetSizes({ widgetJs: content, css, assets }, include);
  if (split) {
    print.gray(`  JS ${js.min} / ${js.gzip} / ${js.brotli} B, CSS ${cssSizes.min} / ${cssSizes.gzip} / ${cssSizes.brotli} B (min / gzip / brotli)`);
  } else if (!include.includes('css')) {
    print.warn('The CSS couldn\'t be told apart in widget.js (no dist/.widget.css: rebuild): the budget counts all of widget.js.');
  }
  const counted = budgetLabel(include, split);
  const result = checkBudget(measured, budget);
  if (result.over.length) {
    throw new UserError(`Over budget (nutin.config.js "widget.budget", counting ${counted}):\n  - ${result.over.join('\n  - ')}`);
  }
  print.info(`Within budget (${counted}): ${result.headroom.join(', ')} left.`);
}

try {
  validateWidget();
} catch (err) {
  errorExit(err, 'validate-widget');
}
