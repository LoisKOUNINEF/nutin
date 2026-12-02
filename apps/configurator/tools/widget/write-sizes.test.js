import { widgetSizesReport } from './write-sizes.js';
import { sizes } from './widget-budget.js';

describe('write-sizes', () => {
  it('reports all of widget.js, its JS and CSS apart, ', () => {
    const css = '.nutin-configurator__root{display:grid;gap:16px;padding:16px}';
    const widgetJs = Buffer.from(`(()=>{const css=${JSON.stringify(css)};document.adoptedStyleSheets=[];console.log(css)})();`);
    const report = widgetSizesReport({ widgetJs, css });
    expect(report.widgetJs).toEqual(sizes(widgetJs));
    expect(report.split).toBe(true);
    expect(report.js.min + report.css.min).toBe(widgetJs.length);
  });

  it('without the compiled CSS, the JS is all of widget.js ', () => {
    const widgetJs = Buffer.from('(()=>{console.log("no css here at all")})();');
    const report = widgetSizesReport({ widgetJs, css: null });
    expect(report.split).toBe(false);
    expect(report.js).toEqual(report.widgetJs);
    expect(Object.keys(report)).toEqual(['widgetJs', 'split', 'js', 'css']);
  });
});
