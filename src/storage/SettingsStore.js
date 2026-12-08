import { AUDIO } from '../config/gameConfig.js';

export const SETTINGS_KEY = 'cosmicArkanoid.settings.v1';

function clamp01(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(0, Math.min(1, number));
}

function detectLanguage() {
  if (typeof navigator === 'undefined') return 'en';
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  return languages.some((language) => String(language).toLowerCase().startsWith('ru')) ? 'ru' : 'en';
}

export function createDefaultSettings() {
  return {
    musicOn: true,
    musicVolume: AUDIO.musicVolume,
    sfxOn: true,
    sfxVolume: AUDIO.sfxVolume,
    language: detectLanguage(),
  };
}

export function sanitizeSettings(raw, fallback = createDefaultSettings()) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const language = source.language === 'ru' || source.language === 'en'
    ? source.language
    : fallback.language;

  return {
    musicOn: typeof source.musicOn === 'boolean' ? source.musicOn : fallback.musicOn,
    musicVolume: clamp01(source.musicVolume, fallback.musicVolume),
    sfxOn: typeof source.sfxOn === 'boolean' ? source.sfxOn : fallback.sfxOn,
    sfxVolume: clamp01(source.sfxVolume, fallback.sfxVolume),
    language,
  };
}

export class SettingsStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.defaults = createDefaultSettings();
    this.data = this.load();
  }

  load() {
    try {
      const raw = this.storage?.getItem(SETTINGS_KEY);
      if (!raw) return { ...this.defaults };
      return sanitizeSettings(JSON.parse(raw), this.defaults);
    } catch {
      return { ...this.defaults };
    }
  }

  get(key) {
    return this.data[key];
  }

  getAll() {
    return { ...this.data };
  }

  set(key, value) {
    this.data = sanitizeSettings({ ...this.data, [key]: value }, this.defaults);
    this.save();
    return this.data[key];
  }

  update(partial) {
    this.data = sanitizeSettings({ ...this.data, ...partial }, this.defaults);
    this.save();
    return this.getAll();
  }

  save() {
    try {
      this.storage?.setItem(SETTINGS_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode or storage quotas: the game still works for this session.
    }
  }
}
