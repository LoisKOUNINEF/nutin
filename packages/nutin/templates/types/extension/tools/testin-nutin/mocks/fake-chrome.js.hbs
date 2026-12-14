// In-memory stand-in for the `chrome.*` APIs that src/app/services/chrome-api and core's messages
// (translate()...) use (jsdom has no `chrome`). Install it as the global `chrome` before each test,
// and remove it after:
//
//   beforeEach(() => { fake = installFakeChrome({ url: 'https://example.com/a' }); });
//   afterEach(() => uninstallFakeChrome());
//
// Its chrome.i18n reads the real public/_locales/, so tests see the text users see:
// `installFakeChrome({ locale: 'fr' })` reads in French, `messages: { key: { message: '...' } }`
// puts ad-hoc messages in front of the files'.
//
// Extend it along with the service when the app uses more of the API.
import fs from 'fs';
import path from 'path';
import { LOCALES_DIR, MANIFEST_FILE } from '../../extension/locales.js';

function createEvent() {
  const listeners = new Set();
  return {
    addListener: (fn) => listeners.add(fn),
    removeListener: (fn) => listeners.delete(fn),
    hasListeners: () => listeners.size > 0,
    dispatch: (...args) => listeners.forEach((fn) => fn(...args)),
  };
}

// Values are cloned in and out, like the real storage's JSON serialization.
const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

function createStorageArea(name, onChanged, quota = {}) {
  const data = new Map();

  const emit = (changes) => {
    if (Object.keys(changes).length > 0) onChanged.dispatch(changes, name);
  };

  return {
    ...quota,
    data,
    // Set it to an Error to make the next set() reject with it (e.g. a quota error).
    failNextSet: null,
    async get(keys) {
      const wanted = keys === null || keys === undefined ? [...data.keys()] : [].concat(keys);
      return Object.fromEntries(wanted.filter((key) => data.has(key)).map((key) => [key, clone(data.get(key))]));
    },
    async set(items) {
      if (this.failNextSet) {
        const error = this.failNextSet;
        this.failNextSet = null;
        throw error;
      }
      const changes = {};
      for (const [key, value] of Object.entries(items)) {
        changes[key] = { oldValue: clone(data.get(key)), newValue: clone(value) };
        data.set(key, clone(value));
      }
      emit(changes);
    },
    async remove(keys) {
      const changes = {};
      for (const key of [].concat(keys)) {
        if (!data.has(key)) continue;
        changes[key] = { oldValue: clone(data.get(key)) };
        data.delete(key);
      }
      emit(changes);
    },
  };
}

// Messages by lowercased name: browsers compare names case-insensitively.
const byName = (messages) => new Map(Object.entries(messages).map(([name, entry]) => [name.toLowerCase(), entry]));

// Each project's locale files, read once per run: { defaultLocale, read(locale) }.
const projects = new Map();

function localesOf(root) {
  if (!projects.has(root)) {
    const manifestFile = path.join(root, MANIFEST_FILE);
    const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf-8')) : {};
    const files = new Map();
    projects.set(root, {
      defaultLocale: manifest.default_locale,
      read(locale) {
        if (!files.has(locale)) {
          const file = path.join(root, LOCALES_DIR, locale, 'messages.json');
          files.set(locale, byName(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf-8')) : {}));
        }
        return files.get(locale);
      },
    });
  }
  return projects.get(root);
}

const RTL_LANGUAGES = new Set(['ar', 'fa', 'he', 'ur', 'yi', 'ps', 'sd', 'ug', 'dv', 'ckb']);

// chrome.i18n in `locale` (en, fr, pt_BR or pt-BR). Like the browser: the locale's messages, then
// its language's (pt for pt_BR), then the manifest's default_locale; none without a default_locale.
function createI18n({ locale, overrides, root }) {
  const project = localesOf(root);
  const folder = (locale ?? project.defaultLocale ?? 'en').replace('-', '_');
  const chain = project.defaultLocale ? [...new Set([folder, folder.split('_')[0], project.defaultLocale])] : [];
  const sources = [byName(overrides), ...chain.map((name) => project.read(name))];
  const language = folder.split('_')[0].toLowerCase();
  const predefined = {
    '@@ui_locale': folder,
    '@@bidi_dir': RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr',
    '@@extension_id': 'test',
  };

  return {
    getUILanguage: () => folder.replace('_', '-'),
    // $NAME$ is a placeholder (any case) whose content's $1-$9 are the substitutions, $1-$9 can be
    // used directly too, and $$ is a literal $. An unknown name gives ''.
    getMessage(name, substitutions = []) {
      const key = String(name).toLowerCase();
      if (key in predefined) return predefined[key];
      const entry = sources.map((messages) => messages.get(key)).find(Boolean);
      if (!entry) return '';
      const values = [].concat(substitutions).map(String);
      const fill = (text) => text.replace(/\$([1-9])/g, (_, n) => values[Number(n) - 1] ?? '');
      const placeholders = byName(entry.placeholders ?? {});
      return entry.message.replace(/\$\$|\$(\w+)\$|\$([1-9])/g, (match, placeholder, number) => {
        if (number) return fill(match);
        if (!placeholder) return '$';
        return fill(String(placeholders.get(placeholder.toLowerCase())?.content ?? ''));
      });
    },
  };
}

// `url` is the active tab's. `browser: 'firefox'` makes the extension's URLs moz-extension:// ones.
// `locale` is chrome.i18n's language (the manifest's default_locale by default), `messages` come
// before public/_locales/'s, and `root` is the project folder whose files it reads.
export function createFakeChrome({ url = 'https://example.com/', browser = 'chrome', locale, messages = {}, root = process.cwd() } = {}) {
  const onChanged = createEvent();
  const activeTab = { id: 1, windowId: 1, active: true, url };

  const fake = {
    i18n: createI18n({ locale, overrides: messages, root }),
    runtime: {
      getURL: (path) => `${browser === 'firefox' ? 'moz-extension' : 'chrome-extension'}://test/${path}`,
    },
    storage: {
      onChanged,
      local: createStorageArea('local', onChanged),
      session: createStorageArea('session', onChanged),
      sync: createStorageArea('sync', onChanged, { QUOTA_BYTES: 102400, QUOTA_BYTES_PER_ITEM: 8192, MAX_ITEMS: 512 }),
    },
    tabs: {
      onActivated: createEvent(),
      onUpdated: createEvent(),
      // Every create()/update() call, for assertions.
      created: [],
      updated: [],
      async query() {
        return [{ ...activeTab }];
      },
      async create(props) {
        fake.tabs.created.push(props);
        return { id: 2, ...props };
      },
      // Records the call, then navigates like the browser would.
      async update(tabId, props) {
        fake.tabs.updated.push({ tabId, ...props });
        if (props.url) fake.navigate(props.url);
        return { ...activeTab };
      },
    },
    // Test helpers: what the browser does when the user acts.
    activateTab(newUrl) {
      activeTab.url = newUrl;
      fake.tabs.onActivated.dispatch({ tabId: 1, windowId: 1 });
    },
    navigate(newUrl) {
      activeTab.url = newUrl;
      fake.tabs.onUpdated.dispatch(1, { url: newUrl }, { ...activeTab });
    },
  };
  return fake;
}

export function installFakeChrome(options) {
  const fake = createFakeChrome(options);
  globalThis.chrome = fake;
  return fake;
}

export function uninstallFakeChrome() {
  delete globalThis.chrome;
}
