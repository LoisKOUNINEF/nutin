import { applyDocumentLocale, joinList, plural, translate, translateHtml } from '#root/dist/src/core/services/messages/messages.js';

const COUNT = { count: { content: '$1' } };
const MESSAGES = {
  greeting: { message: 'Hello $NAME$, $$5 left', placeholders: { name: { content: '$1' } } },
  keys: { message: '<kbd>$KEY$</kbd> to save', placeholders: { key: { content: '$1' } } },
  items_one: { message: '$COUNT$ item', placeholders: COUNT },
  items_few: { message: '$COUNT$ items (few)', placeholders: COUNT },
  items_other: { message: '$COUNT$ items in $WHERE$', placeholders: { ...COUNT, where: { content: '$2' } } },
};

// chrome.i18n.getMessage's rules, enough for these tests: case-insensitive names, $NAME$ from its
// placeholder's $1-$9, $$ a literal $, '' for an unknown name.
function installChrome(messages, predefined = {}) {
  const entries = new Map(Object.entries(messages).map(([name, entry]) => [name.toLowerCase(), entry]));
  globalThis.chrome = {
    i18n: {
      getMessage(name, substitutions = []) {
        if (name in predefined) return predefined[name];
        const entry = entries.get(name.toLowerCase());
        if (!entry) return '';
        return entry.message.replace(/\$\$|\$(\w+)\$/g, (_match, placeholder) => {
          if (!placeholder) return '$';
          const content = entry.placeholders?.[placeholder.toLowerCase()]?.content ?? '';
          return content.replace(/\$(\d)/g, (_, n) => substitutions[Number(n) - 1] ?? '');
        });
      },
    },
  };
}

describe('messages', () => {
  // Each test reads in a language, as applyDocumentLocale() sets it.
  const useLocale = (locale, messages = {}) => {
    installChrome({ ...MESSAGES, ui_locale: { message: locale }, ...messages }, { '@@bidi_dir': 'ltr' });
    applyDocumentLocale();
  };

  afterEach(() => {
    delete globalThis.chrome;
    document.documentElement.lang = 'en';
    document.documentElement.removeAttribute('dir');
  });

  it('reads a message, with its substitutions', () => {
    useLocale('en');
    expect(translate('greeting', 'Ann')).toBe('Hello Ann, $5 left');
    expect(translate('items_one', 1)).toBe('1 item');
  });

  it('gives the key of a missing message, with a warning', () => {
    useLocale('en');
    const warn = spyOn(console, 'warn').andCallFake(() => {});
    try {
      expect(translate('no_such_message')).toBe('no_such_message');
    } finally {
      warn.restore();
    }
    expect(warn.lastCall[0]).toContain('"no_such_message"');
  });

  it('keeps a message\'s markup and escapes its substitutions', () => {
    useLocale('en');
    const markup = String(translateHtml('keys', '<script>alert(1)</script>'));
    expect(markup).toContain('<kbd>&lt;script&gt;alert(1)&lt;/script&gt;</kbd> to save');
    expect(markup).not.toContain('<script>');
  });

  it('picks the plural form of the page\'s language, else _other', () => {
    useLocale('en');
    expect(plural('items', 1)).toBe('1 item');
    expect(plural('items', 0, 'Docs')).toBe('0 items in Docs');
    expect(plural('items', 3, 'Docs')).toBe('3 items in Docs');
  });

  it('follows French plural rules: one for 0 and 1', () => {
    useLocale('fr');
    expect(plural('items', 0)).toBe('0 item');
    expect(plural('items', 1)).toBe('1 item');
    expect(plural('items', 2, 'Docs')).toBe('2 items in Docs');
  });

  it('uses the other categories a language has (few in Polish)', () => {
    useLocale('pl');
    expect(plural('items', 3)).toBe('3 items (few)');
    expect(plural('items', 5, 'Docs')).toBe('5 items in Docs');
  });

  it('joins lists as the page\'s language does', () => {
    useLocale('en');
    expect(joinList(['2 notes', '1 to-do'])).toBe('2 notes and 1 to-do');
    expect(joinList(['4 notes', '2 to-dos'], 'list')).toBe('4 notes, 2 to-dos');
    expect(joinList(['2 notes'])).toBe('2 notes');
    expect(joinList([])).toBe('');
    useLocale('fr');
    expect(joinList(['2 notes', '1 tâche'])).toBe('2 notes et 1 tâche');
  });

  it('sets the page\'s language and direction from the messages', () => {
    installChrome({ ui_locale: { message: 'ar' } }, { '@@bidi_dir': 'rtl' });
    applyDocumentLocale();
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    installChrome({ ui_locale: { message: 'fa-IR' } }, { '@@bidi_dir': 'ltr' });
    applyDocumentLocale();
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('takes the direction of the messages\' language, not the browser\'s', () => {
    // An Arabic browser, and an extension with only en: English text, left to right.
    installChrome({ ui_locale: { message: 'en' } }, { '@@bidi_dir': 'rtl' });
    applyDocumentLocale();
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('leaves the page as it is without messages (no _locales/)', () => {
    installChrome({}, { '@@bidi_dir': 'ltr' });
    document.documentElement.lang = 'en';
    applyDocumentLocale();
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.hasAttribute('dir')).toBe(false);
  });
});
