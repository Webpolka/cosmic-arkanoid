import en from './locales/en.json';
import ru from './locales/ru.json';

export const TRANSLATIONS = Object.freeze({ en, ru });
export const SUPPORTED_LANGUAGES = Object.freeze(['ru', 'en']);

function resolvePath(source, key) {
  return key.split('.').reduce((value, segment) => (
    value && typeof value === 'object' ? value[segment] : undefined
  ), source);
}

/**
 * Resolve the initial language before any UI is rendered.
 * Priority: a valid `?lang=ru|en` URL parameter, then the stored user
 * preference, then English (the default language).
 */
export function resolveInitialLanguage(search = '', storedLanguage) {
  try {
    const param = new URLSearchParams(search).get('lang')?.toLowerCase();
    if (SUPPORTED_LANGUAGES.includes(param)) return param;
  } catch {
    // Ignore malformed search strings and fall through to the defaults.
  }
  return SUPPORTED_LANGUAGES.includes(storedLanguage) ? storedLanguage : 'en';
}

export class I18n {
  constructor(initialLanguage = 'en') {
    this.translations = TRANSLATIONS;
    this.language = SUPPORTED_LANGUAGES.includes(initialLanguage) ? initialLanguage : 'en';
    this.listeners = new Set();
    document.documentElement.lang = this.language;
  }

  t(key, variables = {}) {
    let template = resolvePath(this.translations[this.language], key);
    if (typeof template !== 'string') {
      template = resolvePath(this.translations.en, key);
    }
    if (typeof template !== 'string') return key;

    return template.replace(/\{(\w+)\}/g, (match, name) => (
      Object.prototype.hasOwnProperty.call(variables, name) ? String(variables[name]) : match
    ));
  }

  setLanguage(language) {
    if (!SUPPORTED_LANGUAGES.includes(language) || language === this.language) return false;
    this.language = language;
    document.documentElement.lang = language;
    this.apply();
    for (const listener of this.listeners) listener(language);
    return true;
  }

  toggle() {
    return this.setLanguage(this.language === 'ru' ? 'en' : 'ru');
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((element) => {
      const key = element.getAttribute('data-i18n');
      if (key) element.textContent = this.t(key);
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((element) => {
      const key = element.getAttribute('data-i18n-aria');
      if (key) element.setAttribute('aria-label', this.t(key));
    });
    root.querySelectorAll('[data-i18n-title]').forEach((element) => {
      const key = element.getAttribute('data-i18n-title');
      if (key) element.setAttribute('title', this.t(key));
    });
  }

  formatNumber(value) {
    return new Intl.NumberFormat(this.language === 'ru' ? 'ru-RU' : 'en-US').format(
      Math.max(0, Math.round(Number(value) || 0)),
    );
  }

  formatTime(seconds) {
    const safe = Math.max(0, Math.round(Number(seconds) || 0));
    const minutes = Math.floor(safe / 60);
    const rest = safe % 60;
    return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }
}
