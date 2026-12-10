/**
 * Central tuning data for Cosmic Arkanoid.
 * All gameplay values are intentionally kept here so levels and balance can be
 * adjusted without touching the simulation or rendering code.
 */

export const WORLD = Object.freeze({
  width: 960,
  height: 640,
  fixedStep: 1 / 120,
  maxFrameDelta: 0.1,
});

export const BRICK_GRID = Object.freeze({
  cols: 11,
  top: 74,
  sideMargin: 38,
  gapX: 6,
  gapY: 6,
  height: 26,
  rowCount: 13,
  width: (WORLD.width - 38 * 2 - 6 * (11 - 1)) / 11,
});

export const PADDLE = Object.freeze({
  y: 586,
  height: 20,
  baseWidth: 132,
  expandedWidth: 198,
  shrunkWidth: 86,
  keyboardSpeed: 780,
  widthFollow: 7.5,
  expandDuration: 14,
  shrinkDuration: 9,
});

export const BALL = Object.freeze({
  radius: 8.5,
  baseSpeed: 400,
  minSpeed: 290,
  maxSpeed: 800,
  launchSpeed: 410,
  maxBalls: 6,
  trailLength: 18,
  maxBounceAngle: 1.02,
  minVerticalRatio: 0.16,
  minHorizontalRatio: 0.045,
  subStep: 4,
  speedSlow: 0.76,
  speedFast: 1.24,
});

export const LASER = Object.freeze({
  width: 4,
  height: 24,
  speed: 940,
  interval: 0.34,
  duration: 12,
  offset: 0.37,
});

export const POWERUP = Object.freeze({
  width: 42,
  height: 30,
  fallSpeed: 168,
  maxFalling: 4,
  catchScore: 25,
  lifeCap: 7,
  startLives: 5,
  sizeExpandWidth: PADDLE.expandedWidth,
  sizeShrinkWidth: PADDLE.shrunkWidth,
});

export const COMBO = Object.freeze({
  timeout: 2.45,
  tiers: [
    { min: 16, multiplier: 3 },
    { min: 12, multiplier: 2.5 },
    { min: 8, multiplier: 2 },
    { min: 4, multiplier: 1.5 },
    { min: 0, multiplier: 1 },
  ],
});

export const SCORING = Object.freeze({
  powerupCatch: 25,
  laserHit: 0,
});

export const AUDIO = Object.freeze({
  // Defaults for a first run only; user-changed volumes are persisted by
  // SettingsStore and restored on later loads.
  musicVolume: 0.25,
  sfxVolume: 0.5,
  fadeSeconds: 1.6,
});

export const BRICK_TYPES = Object.freeze({
  n: {
    key: 'normal',
    hp: 1,
    points: 100,
    dropMultiplier: 1,
    colors: ['#7ff4ff', '#25a7e8', '#0b3b78'],
    edge: '#b8fbff',
    glow: '#38e8ff',
  },
  t: {
    key: 'tough',
    hp: 2,
    points: 200,
    dropMultiplier: 1.15,
    colors: ['#d8b4ff', '#8a4fe8', '#391f77'],
    edge: '#e8d4ff',
    glow: '#a55cff',
  },
  a: {
    key: 'armored',
    hp: 3,
    points: 320,
    dropMultiplier: 1.3,
    colors: ['#ffd38a', '#ef8a35', '#6a2f10'],
    edge: '#ffe9c0',
    glow: '#ffb347',
  },
  e: {
    key: 'energy',
    hp: 2,
    points: 260,
    dropMultiplier: 2,
    colors: ['#ff9beb', '#e63dbb', '#5c1552'],
    edge: '#ffd0f6',
    glow: '#ff4fd8',
    energy: true,
  },
  b: {
    key: 'bonus',
    hp: 1,
    points: 180,
    dropMultiplier: 1,
    guaranteedDrop: true,
    colors: ['#a8ffd4', '#28d68e', '#0c4f3c'],
    edge: '#d7fff0',
    glow: '#58ffb2',
    bonus: true,
  },
  x: {
    key: 'indestructible',
    hp: Infinity,
    points: 0,
    dropMultiplier: 0,
    indestructible: true,
    colors: ['#a7b5d6', '#4d5d80', '#1b2235'],
    edge: '#c7d3ea',
    glow: '#7d8bab',
  },
});

export const POWERUP_TYPES = Object.freeze({
  expand: {
    color: '#45e9ff',
    weight: 14,
    duration: PADDLE.expandDuration,
    glyph: 'expand',
  },
  shrink: {
    color: '#ff607c',
    weight: 5,
    duration: PADDLE.shrinkDuration,
    glyph: 'shrink',
  },
  multiball: {
    color: '#b58cff',
    weight: 11,
    glyph: 'multiball',
  },
  slow: {
    color: '#5bb9ff',
    weight: 9,
    duration: 12,
    glyph: 'slow',
  },
  fast: {
    color: '#ff9d4d',
    weight: 6,
    duration: 9,
    glyph: 'fast',
  },
  sticky: {
    color: '#5dffab',
    weight: 11,
    duration: 16,
    glyph: 'sticky',
  },
  laser: {
    color: '#ff66d8',
    weight: 11,
    duration: LASER.duration,
    glyph: 'laser',
  },
  life: {
    color: '#ffd166',
    weight: 5,
    glyph: 'life',
  },
  score: {
    color: '#f4f8ff',
    weight: 14,
    glyph: 'score',
    points: 420,
  },
});

export const DROP_WEIGHTS = Object.freeze(
  Object.entries(POWERUP_TYPES).reduce((acc, [type, data]) => {
    acc[type] = data.weight;
    return acc;
  }, {}),
);

export const DEFAULT_STAR_PROFILE = Object.freeze({
  scoreTwo: 0.98,
  scoreThree: 1.28,
  livesTwo: 2,
  livesThree: 4,
  timeTwo: 1.34,
  timeThree: 1,
});

export const GAME = Object.freeze({
  startLives: 5,
  maxLives: 7,
  levelCompleteDelay: 1.05,
  gameOverDelay: 1.2,
  respawnDelay: 0.85,
  introDuration: 2.2,
  meanPowerupChance: 0.16,
});

export const KEY_BINDINGS = Object.freeze({
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  launch: ['Space'],
  pause: ['Escape'],
});
