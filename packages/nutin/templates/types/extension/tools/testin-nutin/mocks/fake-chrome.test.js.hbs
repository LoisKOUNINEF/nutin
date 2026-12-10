import fs from 'fs';
import os from 'os';
import path from 'path';
import { createFakeChrome, installFakeChrome, uninstallFakeChrome } from './fake-chrome.js';

describe('fake chrome', () => {
  afterEach(() => uninstallFakeChrome());

  it('installFakeChrome() sets the global chrome, uninstallFakeChrome() removes it', () => {
    const fake = installFakeChrome();
    expect(globalThis.chrome).toBe(fake);
    uninstallFakeChrome();
    expect(globalThis.chrome).toBeUndefined();
  });

  it('storage clones values in and out, and reports changes with the area\'s name', async () => {
    const fake = createFakeChrome();
    const seen = [];
    fake.storage.onChanged.addListener((changes, area) => seen.push([changes, area]));
    const value = { list: [1] };

    await fake.storage.sync.set({ a: value });
    value.list.push(2);
    const read = await fake.storage.sync.get(['a']);
    read.a.list.push(3);

    expect(await fake.storage.sync.get(null)).toEqual({ a: { list: [1] } });
    expect(seen).toEqual([[{ a: { oldValue: undefined, newValue: { list: [1] } } }, 'sync']]);
  });

  it('storage remove() reports only the keys it removed', async () => {
    const fake = createFakeChrome();
    await fake.storage.local.set({ a: 1 });
    const seen = [];
    fake.storage.onChanged.addListener((changes) => seen.push(changes));

    await fake.storage.local.remove(['a', 'missing']);

    expect(seen).toEqual([{ a: { oldValue: 1 } }]);
    expect(await fake.storage.local.get(null)).toEqual({});
  });

  it('failNextSet rejects the next set() only', async () => {
    const fake = createFakeChrome();
    fake.storage.sync.failNextSet = new Error('QUOTA_BYTES quota exceeded');

    await expect(() => fake.storage.sync.set({ a: 1 })).toThrow('QUOTA_BYTES quota exceeded');
    await fake.storage.sync.set({ a: 2 });
    expect(await fake.storage.sync.get(['a'])).toEqual({ a: 2 });
  });

  it('tabs follow activateTab() and navigate(), and record create()/update()', async () => {
    const fake = createFakeChrome({ url: 'https://example.com/a' });
    const events = [];
    fake.tabs.onActivated.addListener(() => events.push('activated'));
    fake.tabs.onUpdated.addListener((_id, change) => events.push(change.url));

    fake.activateTab('https://example.com/b');
    expect((await fake.tabs.query({}))[0].url).toBe('https://example.com/b');
    await fake.tabs.update(1, { url: 'https://example.com/c' });
    await fake.tabs.create({ url: 'https://example.com/d' });

    expect(events).toEqual(['activated', 'https://example.com/c']);
    expect(fake.tabs.updated).toEqual([{ tabId: 1, url: 'https://example.com/c' }]);
    expect(fake.tabs.created).toEqual([{ url: 'https://example.com/d' }]);
  });

  it('runtime.getURL() gives chrome-extension:// URLs, or moz-extension:// ones for firefox', () => {
    expect(createFakeChrome().runtime.getURL('index.html')).toBe('chrome-extension://test/index.html');
    expect(createFakeChrome({ browser: 'firefox' }).runtime.getURL('')).toBe('moz-extension://test/');
  });
});

describe('fake chrome.i18n', () => {
  let root;
  // A project with en (the default locale), fr and fr_CA messages.
  const project = (manifest = { default_locale: 'en' }) => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'nutin-fake-i18n-'));
    const write = (file, content) => {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), JSON.stringify(content));
    };
    write('src/extension/manifest.json', { manifest_version: 3, name: 'demo', ...manifest });
    write('public/_locales/en/messages.json', {
      Greeting: { message: 'Hello $Name$, $$5 left', placeholders: { name: { content: '$1' } } },
      only_en: { message: 'English only' },
      direct: { message: '$1 of $2' },
      keys: { message: '$MOD$+$KEY$', placeholders: { mod: { content: 'Ctrl' }, key: { content: '$1' } } },
    });
    write('public/_locales/fr/messages.json', { greeting: { message: 'Bonjour $NAME$', placeholders: { name: { content: '$1' } } } });
    write('public/_locales/fr_CA/messages.json', { only_ca: { message: 'Québec' } });
  };
  const i18n = (options = {}) => createFakeChrome({ root, ...options }).i18n;

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('reads the default locale\'s messages, any case, with their substitutions', () => {
    project();
    expect(i18n().getMessage('greeting', ['Ann'])).toBe('Hello Ann, $5 left');
    expect(i18n().getMessage('GREETING', 'Ann')).toBe('Hello Ann, $5 left');
    expect(i18n().getMessage('direct', [1, 3])).toBe('1 of 3');
    expect(i18n().getMessage('keys', ['S'])).toBe('Ctrl+S');
    expect(i18n().getMessage('greeting')).toBe('Hello , $5 left');
    expect(i18n().getMessage('no_such_message')).toBe('');
  });

  it('falls back like the browser: the locale, its language, then the default locale', () => {
    project();
    const canadian = i18n({ locale: 'fr-CA' });
    expect(canadian.getMessage('only_ca')).toBe('Québec');
    expect(canadian.getMessage('greeting', ['Ann'])).toBe('Bonjour Ann');
    expect(canadian.getMessage('only_en')).toBe('English only');
    expect(canadian.getUILanguage()).toBe('fr-CA');
    expect(canadian.getMessage('@@ui_locale')).toBe('fr_CA');
  });

  it('puts the messages option in front of the files\'', () => {
    project();
    expect(i18n({ messages: { Only_En: { message: 'Overridden' } } }).getMessage('only_en')).toBe('Overridden');
  });

  it('gives the predefined messages, rtl for right-to-left languages', () => {
    project();
    expect(i18n().getMessage('@@bidi_dir')).toBe('ltr');
    expect(i18n({ locale: 'ar' }).getMessage('@@bidi_dir')).toBe('rtl');
    expect(i18n().getMessage('@@extension_id')).toBe('test');
  });

  it('has no file messages without a default_locale, as the browser', () => {
    project({});
    expect(i18n().getMessage('only_en')).toBe('');
    expect(i18n({ messages: { ad_hoc: { message: 'Ad hoc' } } }).getMessage('ad_hoc')).toBe('Ad hoc');
  });
});
