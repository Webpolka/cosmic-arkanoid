import { beforeEach, describe, expect, it } from 'vitest';
import {
  ProgressStore,
  PROGRESS_KEY,
  createDefaultProgress,
  sanitizeProgress,
} from '../../src/storage/ProgressStore.js';
import {
  SettingsStore,
  SETTINGS_KEY,
  createDefaultSettings,
  sanitizeSettings,
} from '../../src/storage/SettingsStore.js';
import { TOTAL_LEVELS } from '../../src/config/levels.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
    dump: () => Object.fromEntries(values),
  };
}

describe('progress storage', () => {
  let storage;
  let progress;

  beforeEach(() => {
    storage = createMemoryStorage();
    progress = new ProgressStore(storage);
  });

  it('starts with only the first level unlocked', () => {
    const stats = progress.getStats();
    expect(progress.isUnlocked(1)).toBe(true);
    expect(progress.isUnlocked(2)).toBe(false);
    expect(stats.totalStars).toBe(0);
    expect(stats.completedCount).toBe(0);
  });

  it('records a completion, unlocks the next level and persists', () => {
    const record = progress.recordLevelResult({
      levelId: 1,
      score: 3200,
      stars: 3,
      time: 44.5,
      lives: 5,
      bricksDestroyed: 25,
    });

    expect(record.previousStars).toBe(0);
    expect(record.newStars).toBe(true);
    expect(record.unlockedNew).toBe(true);
    expect(progress.isUnlocked(2)).toBe(true);
    expect(progress.getLevel(1).stars).toBe(3);
    expect(progress.getLevel(1).bestScore).toBe(3200);
    expect(storage.getItem(PROGRESS_KEY)).toContain('"stars":3');

    const reloaded = new ProgressStore(storage);
    expect(reloaded.getLevel(1).stars).toBe(3);
    expect(reloaded.isUnlocked(2)).toBe(true);
  });

  it('never lowers stars or best score on a worse replay', () => {
    progress.recordLevelResult({
      levelId: 1,
      score: 3200,
      stars: 3,
      time: 44.5,
      lives: 5,
      bricksDestroyed: 25,
    });
    const replay = progress.recordLevelResult({
      levelId: 1,
      score: 900,
      stars: 1,
      time: 120,
      lives: 1,
      bricksDestroyed: 10,
    });

    expect(replay.stars).toBe(3);
    expect(replay.newStars).toBe(false);
    expect(progress.getLevel(1).bestScore).toBe(3200);
    expect(progress.getLevel(1).bestTime).toBe(44.5);
    expect(progress.getStats().totalStars).toBe(3);
  });

  it('updates the best score on a failed attempt without stars', () => {
    const attempt = progress.recordAttempt({ levelId: 1, score: 700, bricksDestroyed: 5 });
    expect(attempt.newBest).toBe(true);
    expect(progress.getLevel(1).bestScore).toBe(700);
    expect(progress.getLevel(1).stars).toBe(0);
    expect(progress.isUnlocked(2)).toBe(false);
  });

  it('resets campaign progress but keeps the storage key usable', () => {
    progress.recordLevelResult({
      levelId: 1,
      score: 3000,
      stars: 2,
      time: 50,
      lives: 4,
      bricksDestroyed: 25,
    });
    const stats = progress.reset();
    expect(stats.completedCount).toBe(0);
    expect(progress.isUnlocked(2)).toBe(false);
    expect(progress.getLevel(1).stars).toBe(0);
  });

  it('sanitizes corrupted and out-of-range progress', () => {
    const corrupted = sanitizeProgress({
      unlockedLevel: 999,
      bestOverallScore: -500,
      levels: {
        1: { stars: 99, bestScore: -20, bestTime: 'nope', completed: true },
        2: { stars: -3, bestScore: 'bad', bestTime: 42 },
      },
    });

    expect(corrupted.unlockedLevel).toBeLessThanOrEqual(TOTAL_LEVELS);
    expect(corrupted.levels[1].stars).toBe(3);
    expect(corrupted.levels[1].bestScore).toBe(0);
    expect(corrupted.levels[1].bestTime).toBeNull();
    expect(corrupted.levels[2].stars).toBe(0);
    expect(corrupted.levels[2].bestTime).toBe(42);
    expect(corrupted.unlockedLevel).toBeGreaterThanOrEqual(2);
  });

  it('falls back safely when localStorage contains invalid JSON', () => {
    storage.setItem(PROGRESS_KEY, '{not json');
    const safe = new ProgressStore(storage);
    expect(safe.getStats()).toMatchObject({ totalStars: 0, completedCount: 0 });
    expect(Object.keys(safe.data.levels)).toHaveLength(TOTAL_LEVELS);
  });

  it('marks the campaign complete only after all ten sectors', () => {
    for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
      progress.recordLevelResult({
        levelId: id,
        score: 1000 + id,
        stars: 1,
        time: 80,
        lives: 2,
        bricksDestroyed: 10,
      });
    }
    expect(progress.getStats().campaignCompleted).toBe(true);
    expect(progress.getStats().totalStars).toBe(TOTAL_LEVELS);
    expect(progress.getLevel(10).completed).toBe(true);
  });
});

describe('settings storage', () => {
  it('clamps volumes and rejects unknown languages', () => {
    const clean = sanitizeSettings({
      musicOn: false,
      musicVolume: 4,
      sfxOn: 'yes',
      sfxVolume: -2,
      language: 'de',
    });
    expect(clean.musicOn).toBe(false);
    expect(clean.musicVolume).toBe(1);
    expect(clean.sfxOn).toBe(true);
    expect(clean.sfxVolume).toBe(0);
    expect(['ru', 'en']).toContain(clean.language);
  });

  it('persists settings locally', () => {
    const storage = createMemoryStorage();
    const settings = new SettingsStore(storage);
    settings.update({ musicOn: false, musicVolume: 0.15, language: 'ru' });
    const reloaded = new SettingsStore(storage);
    expect(reloaded.get('musicOn')).toBe(false);
    expect(reloaded.get('musicVolume')).toBe(0.15);
    expect(reloaded.get('language')).toBe('ru');
    expect(storage.getItem(SETTINGS_KEY)).toContain('"language":"ru"');
  });

  it('falls back to defaults for corrupted settings', () => {
    const storage = createMemoryStorage();
    storage.setItem(SETTINGS_KEY, 'garbage');
    const settings = new SettingsStore(storage);
    expect(settings.get('musicVolume')).toBeGreaterThan(0);
    expect(createDefaultProgress().levels[1].stars).toBe(0);
  });

  it('uses Music 25% and SFX 50% (English) only when no settings are stored', () => {
    const defaults = createDefaultSettings();
    expect(defaults.musicVolume).toBe(0.25);
    expect(defaults.sfxVolume).toBe(0.5);
    expect(defaults.language).toBe('en');

    const storage = createMemoryStorage();
    const fresh = new SettingsStore(storage);
    expect(fresh.get('musicVolume')).toBe(0.25);
    expect(fresh.get('sfxVolume')).toBe(0.5);
    expect(fresh.get('language')).toBe('en');
  });

  it('keeps user-changed volumes across reloads instead of forcing defaults', () => {
    const storage = createMemoryStorage();
    const settings = new SettingsStore(storage);
    settings.update({ musicVolume: 0.4, sfxVolume: 0.7 });
    const reloaded = new SettingsStore(storage);
    expect(reloaded.get('musicVolume')).toBe(0.4);
    expect(reloaded.get('sfxVolume')).toBe(0.7);

    // Clearing the stored settings brings the 25%/50% defaults back.
    storage.removeItem(SETTINGS_KEY);
    const cleared = new SettingsStore(storage);
    expect(cleared.get('musicVolume')).toBe(0.25);
    expect(cleared.get('sfxVolume')).toBe(0.5);
  });
});
