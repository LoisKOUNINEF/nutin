import { MarkdownManifest } from '#root/dist/src/app/markdown/markdown-manifest.js';

const MANIFEST = {
  sections: [
    { id: 'api', title: 'API', description: '', groups: [{ id: 'views', title: 'Views', pages: ['create-a-view'] }] },
    { id: 'tools', title: 'Tools', description: '', pages: ['builder'] },
  ],
  pages: {
    'create-a-view': { slug: 'create-a-view', title: 'Create a view', section: 'api' },
    builder: { slug: 'builder', title: 'Builder', section: 'tools' },
  },
};

// Single-language behavior, whatever the project's i18n setting.
const noLanguage = () => null;

let originalFetch;
let calls;

function mockFetch(...responses) {
  calls = [];
  global.fetch = (url) => {
    calls.push(url);
    const response = responses.shift();
    return Promise.resolve(response);
  };
}

const ok = (data) => ({ ok: true, status: 200, json: () => Promise.resolve(data) });
const notFound = () => ({ ok: false, status: 404, json: () => Promise.reject(new Error('HTTP 404')) });

describe('MarkdownManifest', () => {
  beforeEach(() => {
    originalFetch = global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('fetches /generated/<id>.json once, even with concurrent loads', async () => {
    mockFetch(ok(MANIFEST));
    const manifest = new MarkdownManifest({ id: 'docs', sectionInPath: true }, noLanguage);

    await Promise.all([manifest.load(), manifest.load()]);
    await manifest.load();

    expect(calls).toEqual(['/generated/docs.json']);
    expect(manifest.loaded).toBe(true);
    expect(manifest.sectionInPath).toBe(true);
    // Both sidebars by default, when the source doesn't say.
    expect(manifest.sidebars).toEqual({ pages: true, toc: true });
  });

  it('exposes pages and sections', async () => {
    mockFetch(ok(MANIFEST));
    const manifest = new MarkdownManifest({ id: 'docs', sectionInPath: true }, noLanguage);
    await manifest.load();

    expect(manifest.hasPages).toBe(true);
    expect(manifest.firstSlug).toBe('create-a-view');
    expect(manifest.firstSlugOf(manifest.getSection('tools'))).toBe('builder');
    expect(manifest.getPage('builder').title).toBe('Builder');
    expect(manifest.getPage('nope')).toBeUndefined();
  });

  it('stays empty and flags loadFailed after a failed load, and retries on the next one', async () => {
    mockFetch(notFound(), ok(MANIFEST));
    const manifest = new MarkdownManifest({ id: 'docs', sectionInPath: false }, noLanguage);

    await silenceConsole('error', () => manifest.load());
    expect(manifest.loaded).toBe(false);
    expect(manifest.loadFailed).toBe(true);
    expect(manifest.hasPages).toBe(false);
    expect(manifest.firstSlug).toBeUndefined();

    await manifest.load();
    expect(calls.length).toBe(2);
    expect(manifest.loaded).toBe(true);
    expect(manifest.loadFailed).toBe(false);
  });

  it('loads its content-hashed copy in prod builds, and the plain file once that copy is gone (a tab from before a deploy)', async () => {
    globalThis.__NUTIN_DATA_FILES__ = JSON.stringify({ '/generated/docs.json': '/generated/docs.0123abcd.json' });
    try {
      mockFetch(notFound(), ok(MANIFEST));
      const manifest = new MarkdownManifest({ id: 'docs', sectionInPath: true }, noLanguage);
      await manifest.load();

      expect(calls).toEqual(['/generated/docs.0123abcd.json', '/generated/docs.json']);
      expect(manifest.loadFailed).toBe(false);
      expect(manifest.hasPages).toBe(true);
      expect(manifest.url).toBe('/generated/docs.json');
    } finally {
      delete globalThis.__NUTIN_DATA_FILES__;
    }
  });

  it('with a language, fetches /generated/<id>.<lang>.json and reads the current language', async () => {
    const page = (title) => ({ sections: [{ id: 'index', title: 'x', description: '', pages: ['a'] }], pages: { a: { slug: 'a', title, section: 'index' } } });
    mockFetch(ok(page('Hello')), ok(page('Bonjour')));
    let lang = 'en';
    const manifest = new MarkdownManifest({ id: 'docs', sectionInPath: false }, () => lang);

    await manifest.load();
    lang = 'fr';
    expect(manifest.loaded).toBe(false);
    await manifest.load();

    expect(manifest.getPage('a').title).toBe('Bonjour');
    lang = 'en';
    expect(manifest.getPage('a').title).toBe('Hello');
    await manifest.load();
    expect(calls).toEqual(['/generated/docs.en.json', '/generated/docs.fr.json']);
  });
});
