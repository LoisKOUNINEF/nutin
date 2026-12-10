import { raw, type SafeHtml } from '../../base-classes/base-component/helpers/html.helper.js';
import { escapeHtml } from '../../base-classes/base-component/helpers/security.helper.js';

// The extension's text, from public/_locales/<locale>/messages.json through chrome.i18n:
// the browser's UI language, else the manifest's "default_locale", key by key.
// Keys and their substitutions are typed by src/app/messages.d.ts, which the build generates from
// the default locale's file. Read messages when they're used, not when a module loads.

type Substitution = string | number;
// A message's substitutions: $1, $2... of its placeholders.
type SubstitutionsOf<T> = T extends Substitution[] ? T : never;
// A plural message's substitutions after the count ($1).
type RestOf<T> = T extends [Substitution, ...infer Rest extends Substitution[]] ? Rest : [];

// chrome is read on every call, so tests can install a fake first.
const getMessage = (key: string, substitutions: Substitution[] = []): string =>
  chrome.i18n.getMessage(key, substitutions.map(String));

function message(key: string, substitutions: Substitution[]): string {
  const text = getMessage(key, substitutions);
  if (text) return text;
  // The key itself, so a gap shows and the text is never blank.
  if (!globalThis.__NUTIN_PROD__) console.warn(`[i18n] No message "${key}" in public/_locales.`);
  return key;
}

// A message as text: escaped when put in an html`` template.
export function translate<K extends Nutin.MessageKey>(key: K, ...substitutions: SubstitutionsOf<Nutin.Messages[K]>): string {
  return message(key, substitutions);
}

// A message holding markup (<code>, <kbd>, <strong>): rendered as markup, its substitutions escaped.
// Like any raw(), it's sanitized and loses Nutin's binding attributes (data-event...).
export function translateHtml<K extends Nutin.MessageKey>(key: K, ...substitutions: SubstitutionsOf<Nutin.Messages[K]>): SafeHtml {
  return raw(message(key, (substitutions as Substitution[]).map(escapeHtml)));
}

// The page's language (applyDocumentLocale() sets it), which plurals and lists follow.
const pageLocale = (): string => document.documentElement.lang || 'en';

const pluralRules = new Map<string, Intl.PluralRules>();

/**
 * A message with plural forms: `<base>_<category>` for `count`'s category in the page's language
 * (`items_one`: "$COUNT$ item"), else `<base>_other`. `count` is the first substitution ($1).
 */
export function plural<B extends Nutin.PluralBase>(base: B, count: number, ...more: RestOf<Nutin.PluralMessages[B]>): string {
  const locale = pageLocale();
  let rules = pluralRules.get(locale);
  if (!rules) pluralRules.set(locale, rules = new Intl.PluralRules(locale));
  const substitutions = [count, ...more];
  return getMessage(`${base}_${rules.select(count)}`, substitutions) || message(`${base}_other`, substitutions);
}

const listFormats = new Map<string, Intl.ListFormat>();

/**
 * Parts joined as the page's language does(`list`, for counts read after a label).
 */
export function joinList(parts: string[], style: 'and' | 'list' = 'and'): string {
  const locale = pageLocale();
  const key = `${locale}|${style}`;
  let format = listFormats.get(key);
  if (!format) {
    format = new Intl.ListFormat(locale, style === 'and' ? { type: 'conjunction' } : { type: 'unit', style: 'short' });
    listFormats.set(key, format);
  }
  return format.format(parts);
}

// The languages written right to left. Not @@bidi_dir: it follows the browser's language, which
// may be one the extension doesn't have (an Arabic browser reading the default `en` messages).
const RTL_LANGUAGES = ['ar', 'ckb', 'dv', 'fa', 'he', 'ps', 'sd', 'ug', 'ur', 'yi'];

/**
 * The page in the language of its messages: <html lang> from the locale's own `ui_locale` message,
 * and `dir` from that language. Call it before the first render. Without `_locales/`, index.html's
 * lang stays.
 */
export function applyDocumentLocale(): void {
  const lang = getMessage('ui_locale');
  if (!lang) return;
  const root = document.documentElement;
  root.lang = lang;
  root.dir = RTL_LANGUAGES.includes(lang.split('-')[0]!.toLowerCase()) ? 'rtl' : 'ltr';
}
