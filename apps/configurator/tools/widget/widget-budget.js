// widget.js's sizes, and nutin.config.js "widget.budget".
import zlib from 'zlib';
import { findCssLiteral } from './css-literal.js';

export function sizes(content) {
  return {
    min: content.length,
    gzip: zlib.gzipSync(content, { level: 9 }).length,
    brotli: zlib.brotliCompressSync(content, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  };
}

// Each file's own size, compressed where it shrinks: woff2 or png don't, an SVG does.
export function assetSizes(contents) {
  const total = { min: 0, gzip: 0, brotli: 0 };
  for (const content of contents) {
    const { min, gzip, brotli } = sizes(content);
    total.min += min;
    total.gzip += Math.min(min, gzip);
    total.brotli += Math.min(min, brotli);
  }
  return total;
}

// The sizes "widget.budget" applies to: widget.js without its CSS (the JS only), unless `include`
// has 'css' (all of widget.js), plus the files in assets/ when it has 'assets'. `split` is false when
// the CSS couldn't be found in widget.js: the JS is then all of widget.js.
export function budgetSizes({ widgetJs, css, assets = [] }, include = []) {
  const whole = sizes(widgetJs);
  const text = widgetJs.toString('utf-8');
  const literal = css ? findCssLiteral(text, css) : null;
  const js = literal ? sizes(Buffer.from(text.slice(0, literal[0]) + '""' + text.slice(literal[1]))) : whole;
  const measured = { ...(include.includes('css') ? whole : js) };
  if (include.includes('assets')) {
    const extra = assetSizes(assets);
    for (const name of ['min', 'gzip', 'brotli']) measured[name] += extra[name];
  }
  return { measured, js, css: { min: whole.min - js.min, gzip: whole.gzip - js.gzip, brotli: whole.brotli - js.brotli }, split: Boolean(literal) };
}

// What the budget counts, for its messages: "widget.js without its CSS", "widget.js + assets/"...
// split: whether the CSS was told apart in the bundle (see budgetSizes()); file: the bundle's name.
export function budgetLabel(include = [], split = true, file = 'widget.js') {
  const js = include.includes('css') || !split ? file : `${file} without its CSS`;
  return include.includes('assets') ? `${js} + assets/` : js;
}

// widget.js's sizes against nutin.config.js "widget.budget" (bytes; only the sizes it sets):
// `over` names each size above its budget and by how much, `headroom` what's left of the others.
export function checkBudget(measured, budget) {
  const result = { over: [], headroom: [] };
  if (!budget) return result;
  for (const name of ['min', 'gzip', 'brotli']) {
    if (budget[name] === undefined) continue;
    const difference = measured[name] - budget[name];
    if (difference > 0) result.over.push(`${name}: ${measured[name]} B, ${difference} B over its ${budget[name]} B budget`);
    else result.headroom.push(`${name} ${-difference} B`);
  }
  return result;
}
