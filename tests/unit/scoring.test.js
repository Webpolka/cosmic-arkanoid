import { describe, expect, it } from 'vitest';
import { comboMultiplier, evaluateStars } from '../../src/core/scoring.js';

const targets = {
  two: { score: 1000, lives: 3, time: 120 },
  three: { score: 1500, lives: 4, time: 90 },
};

describe('star evaluation', () => {
  it('always grants one star once a level is completed', () => {
    const result = evaluateStars({ score: 100, lives: 1, time: 300 }, targets);
    expect(result.stars).toBe(1);
  });

  it('grants two stars when two of the three two-star criteria are met', () => {
    const result = evaluateStars({ score: 1100, lives: 4, time: 200 }, targets);
    expect(result.stars).toBe(2);
    expect(result.criteria.two.met).toBe(2);
  });

  it('does not grant two stars for a single criterion', () => {
    const result = evaluateStars({ score: 1100, lives: 1, time: 200 }, targets);
    expect(result.stars).toBe(1);
  });

  it('grants three stars only when every three-star criterion is met', () => {
    const result = evaluateStars({ score: 1600, lives: 5, time: 70 }, targets);
    expect(result.stars).toBe(3);
    expect(result.criteria.three.met).toBe(3);
  });

  it('stays at two stars when one three-star criterion fails', () => {
    const result = evaluateStars({ score: 1600, lives: 5, time: 130 }, targets);
    expect(result.stars).toBe(2);
  });
});

describe('combo multiplier', () => {
  it('follows the configured tiers', () => {
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(3)).toBe(1);
    expect(comboMultiplier(4)).toBe(1.5);
    expect(comboMultiplier(8)).toBe(2);
    expect(comboMultiplier(12)).toBe(2.5);
    expect(comboMultiplier(16)).toBe(3);
    expect(comboMultiplier(99)).toBe(3);
  });
});
