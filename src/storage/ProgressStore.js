import { GAME } from '../config/gameConfig.js';
import { TOTAL_LEVELS } from '../config/levels.js';

export const PROGRESS_KEY = 'cosmicArkanoid.progress.v1';
export const PROGRESS_VERSION = 1;

function integer(value, fallback = 0) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
}

function clampInteger(value, min, max, fallback) {
  const number = integer(value, fallback);
  return Math.max(min, Math.min(max, number));
}

export function createLevelRecord() {
  return {
    stars: 0,
    bestScore: 0,
    bestTime: null,
    bestLives: 0,
    bricksDestroyed: 0,
    completed: false,
    played: false,
  };
}

export function createDefaultProgress() {
  const levels = {};
  for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
    levels[id] = createLevelRecord();
  }
  return {
    version: PROGRESS_VERSION,
    unlockedLevel: 1,
    levels,
    bestOverallScore: 0,
    totalBricksDestroyed: 0,
    campaignCompleted: false,
  };
}

export function sanitizeProgress(raw) {
  const defaults = createDefaultProgress();
  const source = raw && typeof raw === 'object' ? raw : {};
  const levels = {};
  const rawLevels = source.levels && typeof source.levels === 'object' ? source.levels : {};

  let unlockedLevel = clampInteger(source.unlockedLevel, 1, TOTAL_LEVELS, 1);
  let bestOverallScore = integer(source.bestOverallScore, 0);
  let totalBricksDestroyed = integer(source.totalBricksDestroyed, 0);
  let completedCount = 0;

  for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
    const entry = rawLevels[id] ?? rawLevels[String(id)] ?? {};
    const stars = clampInteger(entry.stars, 0, 3, 0);
    const bestScore = integer(entry.bestScore, 0);
    const bestTime = Number.isFinite(Number(entry.bestTime)) && Number(entry.bestTime) > 0
      ? Number(entry.bestTime)
      : null;
    const bestLives = clampInteger(entry.bestLives, 0, GAME.maxLives, 0);
    const bricksDestroyed = integer(entry.bricksDestroyed, 0);
    const completed = stars > 0;

    if (completed) {
      completedCount += 1;
      if (id < TOTAL_LEVELS) unlockedLevel = Math.max(unlockedLevel, id + 1);
    }

    levels[id] = {
      stars,
      bestScore,
      bestTime,
      bestLives,
      bricksDestroyed,
      completed,
      played: Boolean(entry.played) || completed || bestScore > 0,
    };

    bestOverallScore = Math.max(bestOverallScore, bestScore);
  }

  return {
    version: PROGRESS_VERSION,
    unlockedLevel: Math.min(TOTAL_LEVELS, unlockedLevel),
    levels,
    bestOverallScore,
    totalBricksDestroyed,
    campaignCompleted: completedCount === TOTAL_LEVELS,
  };
}

export class ProgressStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.data = this.load();
  }

  load() {
    try {
      const raw = this.storage?.getItem(PROGRESS_KEY);
      if (!raw) return createDefaultProgress();
      return sanitizeProgress(JSON.parse(raw));
    } catch {
      return createDefaultProgress();
    }
  }

  save() {
    try {
      this.storage?.setItem(PROGRESS_KEY, JSON.stringify(this.data));
    } catch {
      // Storage may be unavailable; gameplay continues with in-memory state.
    }
  }

  getLevel(levelId) {
    return this.data.levels[levelId] ?? createLevelRecord();
  }

  isUnlocked(levelId) {
    return levelId >= 1 && levelId <= this.data.unlockedLevel;
  }

  getBestScore(levelId) {
    return this.getLevel(levelId).bestScore;
  }

  getStats() {
    let totalStars = 0;
    let completedCount = 0;
    let nextLevel = null;

    for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
      const level = this.data.levels[id];
      totalStars += level.stars;
      if (level.completed) completedCount += 1;
      if (!nextLevel && id <= this.data.unlockedLevel && !level.completed) nextLevel = id;
    }

    return {
      completedCount,
      totalStars,
      maxStars: TOTAL_LEVELS * 3,
      percent: Math.round((completedCount / TOTAL_LEVELS) * 100),
      nextLevel: nextLevel ?? 1,
      campaignCompleted: this.data.campaignCompleted,
      bestOverallScore: this.data.bestOverallScore,
      totalBricksDestroyed: this.data.totalBricksDestroyed,
      unlockedLevel: this.data.unlockedLevel,
    };
  }

  recordLevelResult({ levelId, score, stars, time, lives, bricksDestroyed }) {
    const id = clampInteger(levelId, 1, TOTAL_LEVELS, 1);
    const level = this.data.levels[id];
    const previousStars = level.stars;
    const previousBest = level.bestScore;
    const previousUnlocked = this.data.unlockedLevel;
    const normalizedStars = clampInteger(stars, 0, 3, 0);
    const normalizedScore = integer(score, 0);
    const normalizedTime = Number.isFinite(Number(time)) && Number(time) > 0 ? Number(time) : null;
    const normalizedLives = clampInteger(lives, 0, GAME.maxLives, 0);
    const normalizedBricks = integer(bricksDestroyed, 0);

    level.stars = Math.max(level.stars, normalizedStars);
    if (normalizedScore > level.bestScore) level.bestScore = normalizedScore;
    if (normalizedTime !== null) {
      level.bestTime = level.bestTime === null ? normalizedTime : Math.min(level.bestTime, normalizedTime);
    }
    level.bestLives = Math.max(level.bestLives, normalizedLives);
    level.bricksDestroyed = Math.max(level.bricksDestroyed, normalizedBricks);
    level.completed = level.completed || normalizedStars > 0;
    level.played = true;

    if (normalizedStars > 0 && id < TOTAL_LEVELS) {
      this.data.unlockedLevel = Math.max(this.data.unlockedLevel, id + 1);
    }

    this.data.bestOverallScore = Math.max(this.data.bestOverallScore, normalizedScore);
    this.data.totalBricksDestroyed += normalizedBricks;

    let completedCount = 0;
    for (let levelIndex = 1; levelIndex <= TOTAL_LEVELS; levelIndex += 1) {
      if (this.data.levels[levelIndex].completed) completedCount += 1;
    }
    this.data.campaignCompleted = completedCount === TOTAL_LEVELS;
    this.save();

    return {
      previousStars,
      stars: level.stars,
      previousBest,
      bestScore: level.bestScore,
      newStars: level.stars > previousStars,
      newBest: level.bestScore > previousBest,
      unlockedNew: this.data.unlockedLevel > previousUnlocked,
      unlockedLevel: this.data.unlockedLevel,
      campaignCompleted: this.data.campaignCompleted,
      stats: this.getStats(),
    };
  }

  recordAttempt({ levelId, score, bricksDestroyed }) {
    const id = clampInteger(levelId, 1, TOTAL_LEVELS, 1);
    const level = this.data.levels[id];
    const normalizedScore = integer(score, 0);
    const normalizedBricks = integer(bricksDestroyed, 0);
    const previousBest = level.bestScore;

    level.played = true;
    level.bestScore = Math.max(level.bestScore, normalizedScore);
    level.bricksDestroyed = Math.max(level.bricksDestroyed, normalizedBricks);
    this.data.bestOverallScore = Math.max(this.data.bestOverallScore, normalizedScore);
    this.data.totalBricksDestroyed += normalizedBricks;
    this.save();

    return {
      newBest: level.bestScore > previousBest,
      bestScore: level.bestScore,
      stats: this.getStats(),
    };
  }

  reset() {
    this.data = createDefaultProgress();
    this.save();
    return this.getStats();
  }
}
