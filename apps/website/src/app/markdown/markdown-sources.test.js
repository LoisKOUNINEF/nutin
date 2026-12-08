import { resolveMarkdownSources } from '#root/dist/src/app/markdown/markdown-sources.js';

describe('resolveMarkdownSources', () => {
  // Same cases as tools/builder/core/markdown/markdown-compiler.test.js: the compiler names
  // each manifest with this id, so both rules must agree.
  it('derives manifest ids like the compiler does', () => {
    const cases = [
      ['content', 'content', false],
      ['docs/My Guides', 'my-guides', false],
      ['docs/guides/', 'guides', false],
      [{ folder: 'x', routePrefix: 'api' }, 'api', false],
      [{ folder: 'docs', sectionInPath: true }, 'docs', true],
    ];
    const sources = resolveMarkdownSources({ sourceFolders: cases.map(([entry]) => entry) });
    expect(sources.map(({ id, sectionInPath }) => ({ id, sectionInPath }))).toEqual(cases.map(([, id, sectionInPath]) => ({ id, sectionInPath })));
  });

  it('shows both sidebars unless an entry turns one off', () => {
    const sources = resolveMarkdownSources({ sourceFolders: [
      'content',
      { folder: 'a', sidebars: {} },
      { folder: 'b', sidebars: { pages: false } },
      { folder: 'c', sidebars: { toc: false } },
      { folder: 'd', sidebars: { pages: false, toc: false } },
    ] });
    expect(sources.map((source) => source.sidebars)).toEqual([
      { pages: true, toc: true },
      { pages: true, toc: true },
      { pages: false, toc: true },
      { pages: true, toc: false },
      { pages: false, toc: false },
    ]);
  });

  it('returns no sources when markdownSources is missing', () => {
    expect(resolveMarkdownSources(undefined)).toEqual([]);
    expect(resolveMarkdownSources({})).toEqual([]);
  });
});
