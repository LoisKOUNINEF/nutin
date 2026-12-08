import { checkShippedFiles, checkBuiltModes } from './shipped-files.js';

describe('shipped-files', () => {
  it('checkShippedFiles: source maps, sources, main.css and dev builds', () => {
    expect(checkShippedFiles(['widget.js', 'index.html', 'assets/logo.svg'], [{ file: 'widget.js', content: 'x' }])).toEqual([]);
    expect(checkShippedFiles(['index.html'], [{ file: 'widget.js', content: null }])).toEqual(['no widget.js: run the production build first']);
    expect(checkShippedFiles(['widget.js', 'widget.js.map', 'core/index.js', 'main.css'], [{ file: 'widget.js', content: '//# sourceMappingURL=widget.js.map' }])).toEqual([
      'widget.js is a dev build: run the production build',
      'widget.js.map: a source map',
      'core/index.js: a source file',
      'main.css: the styles are inside widget.js',
    ]);
  });

  it('checkShippedFiles: each bundle of a widget in both modes', () => {
    const both = [{ file: 'widget.js', content: 'x' }, { file: 'widget.shadow.js', content: 'y' }];
    expect(checkShippedFiles(['widget.js', 'widget.shadow.js'], both)).toEqual([]);
    expect(checkShippedFiles(['widget.js'], [both[0], { file: 'widget.shadow.js', content: null }])).toEqual(['no widget.shadow.js: run the production build first']);
  });

  it('checkBuiltModes: the modes dist/ was built in against nutin.config.js\'s', () => {
    expect(checkBuiltModes(['light'], ['light'])).toBe(null);
    expect(checkBuiltModes(['light', 'shadow'], ['light', 'shadow'])).toBe(null);
    // A build from before dist/.widget-modes.json: nothing to compare.
    expect(checkBuiltModes(null, ['shadow'])).toBe(null);
    expect(checkBuiltModes(['light'], ['shadow'])).toBe('dist/ was built with "widget.encapsulation" \'light\', and nutin.config.js now has \'shadow\'');
    expect(checkBuiltModes(['light', 'shadow'], ['light'])).toBe('dist/ was built with "widget.encapsulation" both, [\'light\', \'shadow\'], and nutin.config.js now has \'light\'');
    expect(checkBuiltModes(['shadow'], ['light', 'shadow'])).toBe('dist/ was built with "widget.encapsulation" \'shadow\', and nutin.config.js now has both, [\'light\', \'shadow\']');
  });
});
