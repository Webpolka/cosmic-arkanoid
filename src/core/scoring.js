import { COMBO } from '../config/gameConfig.js';

export function comboMultiplier(count) {
  const tier = COMBO.tiers.find((entry) => count >= entry.min);
  return tier ? tier.multiplier : 1;
}

function metCount(score, lives, time, target) {
  let met = 0;
  if (score >= target.score) met += 1;
  if (lives >= target.lives) met += 1;
  if (time <= target.time) met += 1;
  return met;
}

/**
 * A level is always worth one star once completed. Two stars require at least
 * two of the three quality criteria, three stars require all three stricter
 * criteria. This keeps every run criterion meaningful without making a perfect
 * run depend on a single lucky power-up.
 */
export function evaluateStars({ score, lives, time }, targets) {
  const two = targets?.two ?? { score: 0, lives: 0, time: Infinity };
  const three = targets?.three ?? { score: Infinity, lives: 99, time: 0 };

  const twoMet = metCount(score, lives, time, two);
  const threeMet = metCount(score, lives, time, three);

  let stars = 1;
  if (twoMet >= 2) stars = 2;
  if (threeMet === 3) stars = 3;

  return {
    stars,
    criteria: {
      two: {
        met: twoMet,
        score: score >= two.score,
        lives: lives >= two.lives,
        time: time <= two.time,
      },
      three: {
        met: threeMet,
        score: score >= three.score,
        lives: lives >= three.lives,
        time: time <= three.time,
      },
    },
  };
}

export function roundTo(value, step = 50) {
  return Math.round(value / step) * step;
}
