import { describe, expect, it } from 'vitest';
import { BRICK_GRID, BRICK_TYPES, POWERUP_TYPES } from '../../src/config/gameConfig.js';
import { LEVELS, TOTAL_LEVELS } from '../../src/config/levels.js';
import en from '../../src/i18n/locales/en.json';
import ru from '../../src/i18n/locales/ru.json';
import { CDN_TRACKS_URL } from '../../src/audio/tracks.js';
import fs from 'node:fs';
import path from 'node:path';

describe('campaign levels', () => {
  it('contains exactly twenty levels with unique layouts', () => {
    expect(TOTAL_LEVELS).toBe(20);
    const layouts = new Set(LEVELS.map((level) => level.layout.join('|')));
    expect(layouts.size).toBe(20);
  });

  it('uses valid grid dimensions and symbols', () => {
    for (const level of LEVELS) {
      level.layout.forEach((row) => {
        expect(row).toHaveLength(BRICK_GRID.cols);
        for (const char of row) {
          expect(char === '.' || Boolean(BRICK_TYPES[char])).toBe(true);
        }
      });
      expect(level.rows).toBeLessThanOrEqual(BRICK_GRID.rowCount);
    }
  });

  it('always has destructible bricks and consistent score math', () => {
    for (const level of LEVELS) {
      expect(level.destructibleCount).toBeGreaterThan(0);
      let expectedScore = 0;
      let expectedDestructible = 0;
      for (const row of level.layout) {
        for (const char of row) {
          if (char === '.') continue;
          const type = BRICK_TYPES[char];
          if (!type.indestructible) {
            expectedScore += type.points;
            expectedDestructible += 1;
          }
        }
      }
      expect(level.maxScore).toBe(expectedScore);
      expect(level.destructibleCount).toBe(expectedDestructible);
    }
  });

  it('has progressive speed, sensible star targets and localized names', () => {
    let previousSpeed = 0;
    for (const level of LEVELS) {
      expect(level.baseSpeed).toBeGreaterThan(previousSpeed);
      previousSpeed = level.baseSpeed;
      expect(level.starTargets.two.score).toBeLessThanOrEqual(level.starTargets.three.score);
      expect(level.starTargets.two.time).toBeGreaterThanOrEqual(level.starTargets.three.time);
      expect(level.starTargets.two.lives).toBeLessThanOrEqual(level.starTargets.three.lives);
      expect(en.levels[level.id]?.name).toBeTruthy();
      expect(ru.levels[level.id]?.name).toBeTruthy();
    }
  });

  it('keeps indestructible obstacles sparse', () => {
    for (const level of LEVELS) {
      const obstacleCount = level.layout
        .join('')
        .split('')
        .filter((char) => char === 'x').length;
      expect(obstacleCount / level.brickCount).toBeLessThan(0.25);
    }
  });
});

describe('content configuration', () => {
  it('defines every power-up with localized name and description', () => {
    for (const type of Object.keys(POWERUP_TYPES)) {
      expect(en.powerups[type]?.name).toBeTruthy();
      expect(ru.powerups[type]?.name).toBeTruthy();
      expect(en.powerups[type]?.desc).toBeTruthy();
      expect(ru.powerups[type]?.desc).toBeTruthy();
    }
  });

  it('references the centralized CDN playlist module instead of a local copy', () => {
    expect(CDN_TRACKS_URL).toBe(
      'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v2.0.0/exports/cdn-tracks.js',
    );
    const manager = fs.readFileSync(path.resolve('src/audio/AudioManager.js'), 'utf8');
    expect(manager).toContain('CDN_TRACKS_URL');
    expect(manager).not.toContain('track-01.mp3');
  });
});
