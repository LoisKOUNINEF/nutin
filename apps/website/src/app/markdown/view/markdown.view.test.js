import { MarkdownView } from '#root/dist/src/app/markdown/view/markdown.view.js';
import { MarkdownManifest } from '#root/dist/src/app/markdown/markdown-manifest.js';
import { MarkdownManifestsService } from '#root/dist/src/app/markdown/markdown-manifests.service.js';
import { MarkdownNavComponent } from '#root/dist/src/app/markdown/components/markdown-nav/markdown-nav.component.js';
import { MarkdownContentComponent } from '#root/dist/src/app/markdown/components/markdown-content/markdown-content.component.js';

const page = (slug, section, title) => ({
  slug, section, title, description: `About ${title}`, group: null, order: 0, source: `${slug}.md`, headings: [], html: `<h1>${title}</h1>`,
});

const DATA = {
  sections: [
    { id: 'api', title: 'API', description: 'The API.', pages: ['a'] },
    { id: 'tools', title: 'Tools', description: '', pages: ['b'] },
  ],
  pages: { a: page('a', 'api', 'Page A'), b: page('b', 'tools', 'Page B') },
};

// Page A has two headings: enough for a table of contents.
const TOC_DATA = {
  ...DATA,
  pages: {
    ...DATA.pages,
    a: { ...page('a', 'api', 'Page A'), headings: [{ depth: 2, text: 'One', id: 'one' }, { depth: 2, text: 'Two', id: 'two' }] },
  },
};

// A fresh manifest per test: the service's own manifests are shared singletons.
async function manifestOf(data, sectionInPath = false, sidebars = undefined, id = 'docs') {
  const originalFetch = global.fetch;
  global.fetch = () => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) });
  try {
    const manifest = new MarkdownManifest({ id, sectionInPath, sidebars }, () => null);
    await manifest.load();
    return manifest;
  } finally {
    global.fetch = originalFetch;
  }
}

function viewOf(manifest, params = {}, options = {}) {
  const view = new MarkdownView({ id: MarkdownManifestsService.ids[0], ...options });
  view.manifest = manifest;
  view.setRouteParams(params);
  return view;
}

describe('MarkdownView', () => {
  let replaceSpy;
  let view;

  beforeEach(() => {
    // NavigationManager.replaceState() ends in history.replaceState(state, title, url).
    replaceSpy = spyOn(window.history, 'replaceState').andCallFake(() => {});
  });

  afterEach(() => {
    view?.onExit();
    view?.destroy();
    view = null;
    replaceSpy.restore();
  });

  it('renders the page of the route, and uses its title as the document title', async () => {
    view = viewOf(await manifestOf(DATA), { slug: 'b' });
    view.render();
    expect(view.getElement().querySelector('.markdown-content__body h1').textContent).toBe('Page B');
    expect(view.documentTitle()).toBe('Page B');
  });

  it('without a landing, renders the first page on the bare route and points the URL at it', async () => {
    view = viewOf(await manifestOf(DATA));
    view.render();
    view.onEnter();
    expect(view.getElement().querySelector('.markdown-content__body h1').textContent).toBe('Page A');
    expect(replaceSpy.lastCall[2]).toBe('/docs/a');
  });

  it('with a landing, renders it on the bare route and keeps the URL', async () => {
    view = viewOf(await manifestOf({ ...DATA, landing: { title: 'Docs', description: 'Everything.' } }));
    view.render();
    view.onEnter();
    const element = view.getElement();
    expect(element.querySelector('.markdown-landing__title').textContent).toBe('Docs');
    expect(element.querySelector('.markdown-landing__description').textContent).toBe('Everything.');
    expect([...element.querySelectorAll('.markdown-landing__link')].map((a) => a.getAttribute('href'))).toEqual(['/docs/a', '/docs/b']);
    expect(element.querySelector('.markdown-content__body')).toBe(null);
    expect(replaceSpy.callCount).toBe(0);
    expect(view.documentTitle()).toBe('Docs');
  });

  it('with sections in the URL, the folder landing links each section and the nav lists them all', async () => {
    view = viewOf(await manifestOf({ ...DATA, landing: { title: 'Docs', description: '' } }, true));
    view.render();
    const element = view.getElement();
    expect([...element.querySelectorAll('.markdown-landing__link')].map((a) => a.getAttribute('href'))).toEqual(['/docs/api', '/docs/tools']);
    expect([...element.querySelectorAll('.markdown-nav__section-title')].map((s) => s.textContent)).toEqual(['API', 'Tools']);
  });

  it('with sections in the URL, a section landing lists its pages under its own title', async () => {
    view = viewOf(await manifestOf({ ...DATA, landing: { title: 'Docs', description: '' } }, true), { section: 'api' });
    view.render();
    const element = view.getElement();
    expect(element.querySelector('.markdown-landing__title').textContent).toBe('API');
    expect([...element.querySelectorAll('.markdown-landing__link')].map((a) => a.getAttribute('href'))).toEqual(['/docs/api/a']);
    expect(view.documentTitle()).toBe('API');
  });

  it('uses the nav and content components passed as options', async () => {
    class MyNav extends MarkdownNavComponent {
      constructor(el, config) { super(el, config, () => '<nav class="my-nav"></nav>'); }
    }
    class MyContent extends MarkdownContentComponent {}
    view = viewOf(await manifestOf(DATA), { slug: 'a' }, { navComponent: MyNav, contentComponent: MyContent });
    view.render();
    expect(view.getElement().querySelector('.my-nav')).toBeTruthy();
    expect(view.getElement().querySelector('.markdown-nav')).toBe(null);
    expect(view.getElement().querySelector('.markdown-content__body')).toBeTruthy();
  });

  it('calls onContentRendered with the content element and the page', async () => {
    const calls = [];
    view = viewOf(await manifestOf(DATA), { slug: 'a' }, { onContentRendered: (element, shown) => calls.push([element.className, shown.slug]) });
    view.render();
    expect(calls).toEqual([['markdown-content', 'a']]);
  });

  it('renders without a nav when the template has no nav placeholder', async () => {
    view = viewOf(await manifestOf(DATA), { slug: 'a' }, { template: '<div><div data-component="markdown-content"></div></div>' });
    view.render();
    expect(view.getElement().querySelector('.markdown-nav')).toBe(null);
    expect(view.getElement().querySelector('.markdown-content__body')).toBeTruthy();
  });

  it('shows the nav and the table of contents by default', async () => {
    view = viewOf(await manifestOf(TOC_DATA), { slug: 'a' });
    view.render();
    expect(view.getElement().querySelector('.markdown-nav__container .markdown-nav')).toBeTruthy();
    expect(view.getElement().querySelector('.markdown-toc')).toBeTruthy();
  });

  it('has no nav, not even its placeholder, with "sidebars.pages: false"', async () => {
    view = viewOf(await manifestOf(TOC_DATA, false, { pages: false, toc: true }), { slug: 'a' });
    view.render();
    expect(view.getElement().querySelector('aside, [data-component="markdown-nav"]')).toBe(null);
    expect(view.getElement().querySelector('.markdown-nav')).toBe(null);
    expect(view.getElement().querySelector('.markdown-toc')).toBeTruthy();
  });

  it('has no table of contents with "sidebars.toc: false"', async () => {
    view = viewOf(await manifestOf(TOC_DATA, false, { pages: true, toc: false }), { slug: 'a' });
    view.render();
    expect(view.getElement().querySelector('.markdown-nav')).toBeTruthy();
    expect(view.getElement().querySelector('.markdown-toc')).toBe(null);
    expect(view.getElement().querySelector('.markdown-content__body h1').textContent).toBe('Page A');
  });

  it('mounts no nav in a custom template with "sidebars.pages: false"', async () => {
    const template = '<div><aside data-component="markdown-nav"></aside><div data-component="markdown-content"></div></div>';
    view = viewOf(await manifestOf(DATA, false, { pages: false, toc: true }), { slug: 'a' }, { template });
    view.render();
    expect(view.getElement().querySelector('.markdown-nav')).toBe(null);
    expect(view.getElement().querySelector('.markdown-content__body')).toBeTruthy();
  });

  // Renders two views of the folder (like two pages) and returns what console.warn got.
  // The warning is once per folder id for the whole run: each test uses its own id.
  async function warningsOf(id, sidebars, options = {}) {
    const warn = spyOn(console, 'warn').andCallFake(() => {});
    let first;
    try {
      const manifest = await manifestOf(DATA, false, sidebars, id);
      first = viewOf(manifest, { slug: 'a' }, options);
      first.render();
      view = viewOf(manifest, { slug: 'b' }, options);
      view.render();
    } finally {
      first?.destroy();
      warn.restore();
    }
    return warn.calls;
  }

  const NAV_TEMPLATE = '<div><aside data-component="markdown-nav"></aside><div data-component="markdown-content"></div></div>';

  it('warns once when a custom template keeps the nav placeholder with "sidebars.pages: false"', async () => {
    const calls = await warningsOf('nav-warned', { pages: false, toc: true }, { template: NAV_TEMPLATE });
    expect(calls.length).toBe(1);
    expect(calls[0][0]).toContain('MarkdownView "nav-warned"');
    expect(calls[0][0]).toContain('data-component="markdown-nav"');
  });

  it('does not warn about the nav placeholder when nothing is left over', async () => {
    const noNav = { pages: false, toc: true };
    expect((await warningsOf('nav-default', noNav)).length).toBe(0);
    view.destroy();
    expect((await warningsOf('nav-none', noNav, { template: '<div><div data-component="markdown-content"></div></div>' })).length).toBe(0);
    view.destroy();
    expect((await warningsOf('nav-shown', { pages: true, toc: true }, { template: NAV_TEMPLATE })).length).toBe(0);
  });
});
