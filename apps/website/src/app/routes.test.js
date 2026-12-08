import { appRoutes } from '#root/dist/src/app/routes.js';
import { A11yElementsView } from '#root/dist/src/app/views/a11y-elements/a11y-elements.view.js';
import { HomeView } from '#root/dist/src/app/views/home/home.view.js';
import { NotFoundView } from '#root/dist/src/app/views/not-found/not-found.view.js';
import { MarkdownPageView } from '#root/dist/src/app/views/markdown-page/markdown-page.view.js';

const EXPECTED = {
  '/': HomeView,
  '/docs/:section?/:slug?': MarkdownPageView,
  '/guides/:slug?': MarkdownPageView,
  '/tutorial/:slug?': MarkdownPageView,
  '/changelog/:slug?': MarkdownPageView,
  '/articles/:slug?': MarkdownPageView,
  '/a11y-elements': A11yElementsView,
  '/a11y-elements/demo/:page?': A11yElementsView,
  '/a11y-elements/:slug?': MarkdownPageView,
  '/404': NotFoundView,
};

const GUARDED = ['/docs/:section?/:slug?', '/guides/:slug?', '/tutorial/:slug?', '/changelog/:slug?'];

const viewFactory = (route) => (typeof route === 'function' ? route : route.view);

describe('appRoutes', () => {
  beforeAll(() => {
    setupJsdom();
  });

  it('declares exactly the expected paths', () => {
    expect(Object.keys(appRoutes).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it('builds the matching view for every path', async () => {
    for (const [path, ViewClass] of Object.entries(EXPECTED)) {
      expect(await viewFactory(appRoutes[path])()).toBeInstanceOf(ViewClass);
    }
  });

  it('keeps home and 404 in the main bundle and loads every other view lazily', async () => {
    for (const path of Object.keys(EXPECTED)) {
      const result = viewFactory(appRoutes[path])();
      expect(typeof result.then === 'function').toBe(path !== '/' && path !== '/404');
      (await result).destroy();
    }
  });

  it('guards every Markdown route with one page-exists guard', () => {
    GUARDED.forEach((path) => {
      expect(appRoutes[path].guards.length).toBe(1);
      expect(typeof appRoutes[path].guards[0]).toBe('function');
    });
  });

  // The router takes the first matching pattern: '/a11y-elements/:slug?' also matches the
  // bare /a11y-elements, so the demo routes must come first.
  it('declares the a11y-elements index and demo routes before its Markdown route', () => {
    const keys = Object.keys(appRoutes);
    const markdown = keys.indexOf('/a11y-elements/:slug?');
    expect(keys.indexOf('/a11y-elements')).toBeLessThan(markdown);
    expect(keys.indexOf('/a11y-elements/demo/:page?')).toBeLessThan(markdown);
  });

  it('redirects /a11y-elements/demo without a known page to the index', () => {
    const [guard] = appRoutes['/a11y-elements/demo/:page?'].guards;
    expect(guard({ page: 'components' }, {})).toBe(true);
    expect(guard({ page: 'overlays' }, {})).toBe(true);
    expect(guard({ page: 'elements' }, {})).toBe('/a11y-elements/demo/components');
    expect(guard({}, {})).toBe('/a11y-elements');
    expect(guard({ page: 'bogus' }, {})).toBe('/a11y-elements');
  });

  // Old a11y-elements READMEs link to /a11y-elements/elements and /overlays, now under /demo/.
  it('redirects the old demo URLs before the a11y-elements docs page-exists guard', async () => {
    const { guards } = appRoutes['/a11y-elements/:slug?'];
    expect(guards.length).toBe(2);
    const [legacy] = guards;
    expect(legacy({ slug: 'elements' }, {})).toBe('/a11y-elements/demo/components');
    expect(legacy({ slug: 'overlays' }, {})).toBe('/a11y-elements/demo/overlays');
    expect(legacy({ slug: 'components' }, {})).toBe(true);
    expect(legacy({ slug: 'docs' }, {})).toBe(true);
    expect(legacy({}, {})).toBe(true);
  });

  // The bare /articles would show Why Nutin: only the article pages exist.
  it('sends the bare /articles to the 404 page before the articles page-exists guard', () => {
    const { guards } = appRoutes['/articles/:slug?'];
    expect(guards.length).toBe(2);
    const [pageOnly] = guards;
    expect(pageOnly({}, {})).toBe('/404');
    expect(pageOnly({ slug: '' }, {})).toBe('/404');
    expect(pageOnly({ slug: 'why-nutin' }, {})).toBe(true);
  });

  it('renders articles without the Markdown nav', async () => {
    const view = await viewFactory(appRoutes['/articles/:slug?'])();
    view.render();
    expect($('[data-component="markdown-nav"], .markdown-nav')).toBe(null);
    view.destroy();
  });
});
