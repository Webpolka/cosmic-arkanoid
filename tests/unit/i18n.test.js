import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import ru from '../../src/i18n/locales/ru.json';
import { I18n, resolveInitialLanguage } from '../../src/i18n/I18n.js';

function flatten(value, prefix = '', result = {}) {
  for (const [key, entry] of Object.entries(value)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (entry && typeof entry === 'object') flatten(entry, nextKey, result);
    else result[nextKey] = entry;
  }
  return result;
}

function placeholders(value) {
  return Array.from(String(value).matchAll(/\{(\w+)\}/g))
    .map((match) => match[1])
    .sort();
}

const enFlat = flatten(en);
const ruFlat = flatten(ru);

describe('localization dictionaries', () => {
  it('provide identical key sets in Russian and English', () => {
    expect(Object.keys(ruFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  it('keep interpolation placeholders in sync', () => {
    for (const key of Object.keys(enFlat)) {
      expect(placeholders(enFlat[key]), key).toEqual(placeholders(ruFlat[key]));
    }
  });

  it('contain no empty strings', () => {
    for (const [key, value] of Object.entries(enFlat)) {
      expect(String(value).trim().length, key).toBeGreaterThan(0);
      expect(String(ruFlat[key]).trim().length, key).toBeGreaterThan(0);
    }
  });

  it('cover every data-i18n key used in index.html', () => {
    const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
    const keys = Array.from(html.matchAll(/data-i18n(?:-aria|-title)?="([^"]+)"/g))
      .map((match) => match[1]);
    expect(keys.length).toBeGreaterThan(20);
    for (const key of new Set(keys)) {
      expect(enFlat[key], `English key ${key}`).toBeTruthy();
      expect(ruFlat[key], `Russian key ${key}`).toBeTruthy();
    }
  });
});

describe('i18n engine', () => {
  let previousDocument;

  beforeAll(() => {
    previousDocument = globalThis.document;
    globalThis.document = {
      documentElement: {},
      querySelectorAll: () => [],
    };
  });

  afterAll(() => {
    globalThis.document = previousDocument;
  });

  it('interpolates variables and supports runtime language changes without reload', () => {
    const i18n = new I18n('ru');
    expect(i18n.t('menu.play')).toBe('Начать игру');
    expect(i18n.t('menu.playHint', { level: '03' })).toContain('03');
    expect(i18n.setLanguage('en')).toBe(true);
    expect(i18n.t('menu.play')).toBe('Start Game');
    expect(i18n.t('menu.playHint', { level: '03' })).toContain('03');
  });

  it('falls back to English for missing localized keys', () => {
    const i18n = new I18n('ru');
    expect(i18n.t('does.not.exist')).toBe('does.not.exist');
    expect(i18n.t('levels.1.name')).toBe('Первый контакт');
  });

  it('resolves the initial language from ?lang= with English as the default', () => {
    expect(resolveInitialLanguage('?lang=ru')).toBe('ru');
    expect(resolveInitialLanguage('?lang=en', 'ru')).toBe('en');
    expect(resolveInitialLanguage('', 'ru')).toBe('ru');
    expect(resolveInitialLanguage('?lang=de', 'ru')).toBe('ru');
    expect(resolveInitialLanguage('?lang=xx')).toBe('en');
    expect(resolveInitialLanguage('')).toBe('en');
    expect(resolveInitialLanguage('', undefined)).toBe('en');
  });

  it('formats time consistently', () => {
    const i18n = new I18n('en');
    expect(i18n.formatTime(0)).toBe('00:00');
    expect(i18n.formatTime(65)).toBe('01:05');
    expect(i18n.formatTime(3599)).toBe('59:59');
  });
});
