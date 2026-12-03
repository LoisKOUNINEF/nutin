// With i18n on, nginx redirects "/" and unprefixed paths to the default language (locale-redirects.js):
// the __ROOT_REDIRECT_PLACEHOLDER__ part of nginx.conf.template.
// Imported directly, not via the utils barrel: it validates nutin.config.js "i18n" on load.
import { I18N_ENABLED, LANGUAGES, DEFAULT_LANGUAGE } from '../../utils/languages.js';
import { localeRedirects } from './locale-redirects.js';

export function rootRedirect() {
  return localeRedirects({ i18n: I18N_ENABLED, languages: LANGUAGES, defaultLanguage: DEFAULT_LANGUAGE });
}
