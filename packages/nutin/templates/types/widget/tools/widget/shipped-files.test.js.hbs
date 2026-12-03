import { checkShippedFiles } from './shipped-files.js';

describe('shipped-files', () => {
  it('checkShippedFiles: source maps, sources, main.css and dev builds', () => {
    expect(checkShippedFiles(['widget.js', 'index.html', 'assets/logo.svg'], 'x')).toEqual([]);
    expect(checkShippedFiles(['index.html'], null)).toEqual(['no widget.js: run the production build first']);
    expect(checkShippedFiles(['widget.js', 'widget.js.map', 'core/index.js', 'main.css'], '//# sourceMappingURL=widget.js.map')).toEqual([
      'widget.js.map: a source map',
      'core/index.js: a source file',
      'main.css: the styles are inside widget.js',
      'widget.js is a dev build: run the production build',
    ]);
  });
});
