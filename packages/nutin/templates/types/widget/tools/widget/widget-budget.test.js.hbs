import { budgetLabel, sizes, checkBudget, assetSizes, budgetSizes } from './widget-budget.js';

describe('widget-budget', () => {
  const CSS = 'my-widget{all:initial;display:block}my-widget .card{content:"a\\"b";padding:4px}\n';

  it('budgetLabel: what the budget counts', () => {
    expect(budgetLabel([], true)).toBe('widget.js without its CSS');
    expect(budgetLabel([], false)).toBe('widget.js');
    expect(budgetLabel(['css'], true)).toBe('widget.js');
    expect(budgetLabel(['assets'], true)).toBe('widget.js without its CSS + assets/');
    expect(budgetLabel(['css', 'assets'], false)).toBe('widget.js + assets/');
    expect(budgetLabel([], true, 'widget.shadow.js')).toBe('widget.shadow.js without its CSS');
  });

  it('sizes: minified, gzip and brotli bytes', () => {
    const result = sizes(Buffer.from('a'.repeat(1000)));
    expect(result.min).toBe(1000);
    expect(result.gzip < 100).toBe(true);
    expect(result.brotli < 100).toBe(true);
  });

  it('checkBudget: no budget checks nothing', () => {
    expect(checkBudget({ min: 100, gzip: 50, brotli: 40 }, false)).toEqual({ over: [], headroom: [] });
  });

  it('checkBudget: under budget gives the headroom of the sizes it sets', () => {
    expect(checkBudget({ min: 100, gzip: 50, brotli: 40 }, { min: 100, gzip: 60 })).toEqual({ over: [], headroom: ['min 0 B', 'gzip 10 B'] });
  });

  it('checkBudget: names each size over budget, and by how much', () => {
    const measured = { min: 100, gzip: 50, brotli: 40 };
    expect(checkBudget(measured, { min: 99 }).over).toEqual(['min: 100 B, 1 B over its 99 B budget']);
    expect(checkBudget(measured, { gzip: 45 }).over).toEqual(['gzip: 50 B, 5 B over its 45 B budget']);
    expect(checkBudget(measured, { brotli: 30, min: 200 })).toEqual({ over: ['brotli: 40 B, 10 B over its 30 B budget'], headroom: ['min 100 B'] });
  });

  it('assetSizes: raw bytes, and each file compressed only where it shrinks', () => {
    const svg = Buffer.from('<svg>' + '<path d="M0 0"/>'.repeat(50) + '</svg>');
    const random = Buffer.from(Array.from({ length: 64 }, (_, i) => (i * 97 + 13) % 256));
    const total = assetSizes([svg, random]);
    expect(total.min).toBe(svg.length + random.length);
    expect(total.gzip).toBe(sizes(svg).gzip + Math.min(random.length, sizes(random).gzip));
    expect(total.gzip <= total.min).toBe(true);
  });

  it('budgetSizes: widget.js without its CSS by default, with it for "css", plus assets for "assets"', () => {
    const widgetJs = Buffer.from(`console.log("app code");var e=${JSON.stringify(CSS)};install(e);`);
    const jsOnly = sizes(Buffer.from('console.log("app code");var e="";install(e);'));
    const svg = Buffer.from('<svg>' + '<g/>'.repeat(40) + '</svg>');
    const byDefault = budgetSizes({ widgetJs, css: CSS, assets: [svg] });
    expect(byDefault.split).toBe(true);
    expect(byDefault.measured).toEqual(jsOnly);
    expect(byDefault.css.min).toBe(widgetJs.length - jsOnly.min);
    expect(budgetSizes({ widgetJs, css: CSS }, ['css']).measured).toEqual(sizes(widgetJs));
    expect(budgetSizes({ widgetJs, css: CSS, assets: [svg] }, ['assets']).measured.min).toBe(jsOnly.min + svg.length);
  });

  it('budgetSizes: all of widget.js when the CSS is unknown', () => {
    const widgetJs = Buffer.from('console.log(1)');
    const result = budgetSizes({ widgetJs, css: null });
    expect(result.split).toBe(false);
    expect(result.measured).toEqual(sizes(widgetJs));
  });
});
