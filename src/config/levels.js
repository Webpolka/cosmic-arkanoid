import {
  BALL,
  BRICK_GRID,
  BRICK_TYPES,
  DEFAULT_STAR_PROFILE,
} from './gameConfig.js';
import { roundTo } from '../core/scoring.js';

/**
 * Hand-designed campaign. Legend:
 *   . empty   n normal   t tough (2 hp)   a armored (3 hp)
 *   e energy  b bonus    x indestructible
 *
 * A level can be retuned through parTime, baseSpeed, powerupChance and
 * starProfile without changing a single line of simulation code.
 */
const LEVEL_DEFINITIONS = [
  {
    layout: [
      '...........',
      '.nnnnnnnnn.',
      '.nnnnnnnnn.',
      '..nnnnnnn..',
      '...........',
    ],
    parTime: 55,
    baseSpeed: 390,
    powerupChance: 0.15,
    hue: 192,
    starProfile: { scoreTwo: 0.98, scoreThree: 1.24, livesTwo: 2, livesThree: 4 },
  },
  {
    layout: [
      'nnnnnnnnnnn',
      'n.n.n.n.n.n',
      'nnnnnnnnnnn',
      'n.n.n.n.n.n',
      '.nnnnnnnnn.',
    ],
    parTime: 75,
    baseSpeed: 400,
    powerupChance: 0.15,
    hue: 205,
    starProfile: { scoreThree: 1.26 },
  },
  {
    layout: [
      '..ttttttt..',
      '.tnnnnnnnt.',
      '.tn.eee.nt.',
      '.tnnnnnnnt.',
      '..ttttttt..',
    ],
    parTime: 90,
    baseSpeed: 412,
    powerupChance: 0.16,
    hue: 268,
    starProfile: { scoreThree: 1.27 },
  },
  {
    layout: [
      '....nnn....',
      '...nnnnn...',
      '..nnn.nnn..',
      '.nnn...nnn.',
      'nnn.....nnn',
    ],
    parTime: 105,
    baseSpeed: 424,
    powerupChance: 0.16,
    hue: 300,
    starProfile: { scoreThree: 1.26, timeTwo: 1.4 },
  },
  {
    layout: [
      'ttt..n..ttt',
      'tnt.nnn.tnt',
      'tnn.nen.nnt',
      'tnt.nnn.tnt',
      'ttt..n..ttt',
    ],
    parTime: 118,
    baseSpeed: 438,
    powerupChance: 0.17,
    hue: 330,
    starProfile: { scoreThree: 1.28 },
  },
  {
    layout: [
      'xx.......xx',
      'n.bb...bb.n',
      'n..ttttt..n',
      'n..t...t..n',
      'n..t.e.t..n',
      'n..ttttt..n',
      'n.bb...bb.n',
      'xx.......xx',
    ],
    parTime: 132,
    baseSpeed: 450,
    powerupChance: 0.16,
    hue: 168,
    starProfile: { scoreThree: 1.28, timeTwo: 1.42 },
  },
  {
    layout: [
      'eeeeeeeeeee',
      'ettttttttte',
      'etnnnnnnnte',
      'etn.....nte',
      'etnnnnnnnte',
      'ettttttttte',
      'eeeeeeeeeee',
    ],
    parTime: 148,
    baseSpeed: 462,
    powerupChance: 0.17,
    hue: 118,
    starProfile: { scoreThree: 1.3, livesThree: 3 },
  },
  {
    layout: [
      'a.n.n.n.n.a',
      '.nn.eee.nn.',
      'n.t.n.n.t.n',
      '.e.b.b.b.e.',
      'n.t.n.n.t.n',
      '.nn.eee.nn.',
      'a.n.n.n.n.a',
    ],
    parTime: 164,
    baseSpeed: 474,
    powerupChance: 0.18,
    hue: 278,
    starProfile: { scoreThree: 1.31, livesThree: 3, timeTwo: 1.4 },
  },
  {
    layout: [
      'a.a.a.a.a.a',
      '.ttttttttt.',
      'an.n.n.n.na',
      'a.ttttttt.a',
      'an.n.e.n.na',
      'a.ttttttt.a',
      'an.n.n.n.na',
      'a.a.a.a.a.a',
    ],
    parTime: 182,
    baseSpeed: 488,
    powerupChance: 0.18,
    hue: 32,
    starProfile: { scoreThree: 1.34, livesThree: 3, timeTwo: 1.38 },
  },
  {
    layout: [
      '....xxx....',
      '...aeeea...',
      '..attttta..',
      '.at.nen.ta.',
      'atn..b..nta',
      '.at.nnn.ta.',
      '..attttta..',
      '...aeeea...',
      '....xxx....',
    ],
    parTime: 210,
    baseSpeed: 500,
    powerupChance: 0.19,
    hue: 316,
    starProfile: { scoreThree: 1.36, livesThree: 3, timeTwo: 1.36 },
  },
  {
    layout: [
      '....nnn....',
      '....nnn....',
      'nnnnnnnnnnn',
      '....nnn....',
      '....nnn....',
      '....ttt....',
      '....ttt....',
    ],
    parTime: 225,
    baseSpeed: 512,
    powerupChance: 0.18,
    hue: 150,
    starProfile: { scoreThree: 1.36, livesThree: 3, timeTwo: 1.36 },
  },
  {
    layout: [
      '..ttttttt..',
      '.t.......t.',
      '.t.aaaaa.t.',
      '.t.aaaaa.t.',
      '.t.aaaaa.t.',
      '.t.......t.',
      '..tt...tt..',
    ],
    parTime: 240,
    baseSpeed: 524,
    powerupChance: 0.18,
    hue: 30,
    starProfile: { scoreThree: 1.36, livesThree: 3, timeTwo: 1.36 },
  },
  {
    layout: [
      'ttttt......',
      '......nnnnn',
      'aaaaa......',
      '......ttttt',
      'nnnnn......',
      '......aaaaa',
      'ttttt......',
    ],
    parTime: 255,
    baseSpeed: 536,
    powerupChance: 0.18,
    hue: 90,
    starProfile: { scoreThree: 1.37, livesThree: 3, timeTwo: 1.36 },
  },
  {
    layout: [
      'a.a.a.a.a.a',
      '.t.t.t.t.t.',
      'n.n.n.n.n.n',
      '.t.t.t.t.t.',
      'a.a.a.a.a.a',
      '.e.e.e.e.e.',
      'n.n.n.n.n.n',
    ],
    parTime: 270,
    baseSpeed: 548,
    powerupChance: 0.18,
    hue: 210,
    starProfile: { scoreThree: 1.37, livesThree: 3, timeTwo: 1.35 },
  },
  {
    layout: [
      'ttttttttttt',
      't.........t',
      't.aaaaaaa.t',
      't.a.....a.t',
      't.aaaaaaa.t',
      't.........t',
      'ttt.....ttt',
    ],
    parTime: 285,
    baseSpeed: 560,
    powerupChance: 0.18,
    hue: 250,
    starProfile: { scoreThree: 1.38, livesThree: 3, timeTwo: 1.35 },
  },
  {
    layout: [
      't.t.t.t.t.t',
      '.n.n.n.n.n.',
      'a.a.a.a.a.a',
      '.t.t.t.t.t.',
      'n.n.n.n.n.n',
      '.a.a.a.a.a.',
    ],
    parTime: 300,
    baseSpeed: 572,
    powerupChance: 0.18,
    hue: 120,
    starProfile: { scoreThree: 1.38, livesThree: 3, timeTwo: 1.34 },
  },
  {
    layout: [
      'nnnnnnnnnnn',
      '.nnnnnnnnn.',
      '..ttttttt..',
      '...aaaaa...',
      '....aaa....',
      '...aaaaa...',
      '..ttttttt..',
      '.nnnnnnnnn.',
      'nnnnnnnnnnn',
    ],
    parTime: 315,
    baseSpeed: 584,
    powerupChance: 0.18,
    hue: 280,
    starProfile: { scoreThree: 1.39, livesThree: 3, timeTwo: 1.34 },
  },
  {
    layout: [
      'nnnnnnnnnnn',
      '..x..x..x..',
      'nnnnnnnnnnn',
      'x..x..x..x.',
      'nnnnnnnnnnn',
      '..x..x..x..',
      'ttttttttttt',
      'x..x..x..x.',
      'aaaaaaaaaaa',
    ],
    parTime: 330,
    baseSpeed: 596,
    powerupChance: 0.18,
    hue: 60,
    starProfile: { scoreThree: 1.39, livesThree: 3, timeTwo: 1.34 },
  },
  {
    layout: [
      '...ttttt...',
      '..tt...tt..',
      '.t.aaaaa.t.',
      't..a...a..t',
      't..a.e.a..t',
      't..a...a..t',
      '.t.aaaaa.t.',
      '..tt...tt..',
      '...ttttt...',
    ],
    parTime: 345,
    baseSpeed: 608,
    powerupChance: 0.18,
    hue: 330,
    starProfile: { scoreThree: 1.4, livesThree: 3, timeTwo: 1.33 },
  },
  {
    layout: [
      'ttttttttttt',
      't.........e',
      't.aaaaaaa.t',
      't.a.....a.t',
      't.a.ttt.a.t',
      't.a.t.e.a.t',
      't.a.ttt.a.t',
      't.a.....a.t',
      't.aaaaaaa.t',
      't.........t',
      'ttt.....ttt',
    ],
    parTime: 360,
    baseSpeed: 620,
    powerupChance: 0.18,
    hue: 180,
    starProfile: { scoreThree: 1.4, livesThree: 3, timeTwo: 1.33 },
  },
];

function prepareLevel(definition, index) {
  const id = index + 1;
  const layout = definition.layout;
  const rows = layout.length;

  layout.forEach((row, rowIndex) => {
    if (row.length !== BRICK_GRID.cols) {
      throw new Error(`Level ${id}, row ${rowIndex + 1} has ${row.length} cells, expected ${BRICK_GRID.cols}`);
    }
    for (const char of row) {
      if (char !== '.' && !BRICK_TYPES[char]) {
        throw new Error(`Level ${id} contains unknown brick symbol "${char}"`);
      }
    }
  });

  if (rows > BRICK_GRID.rowCount) {
    throw new Error(`Level ${id} has ${rows} rows, max is ${BRICK_GRID.rowCount}`);
  }

  let brickCount = 0;
  let destructibleCount = 0;
  let maxScore = 0;

  for (const row of layout) {
    for (const char of row) {
      if (char === '.') continue;
      brickCount += 1;
      const type = BRICK_TYPES[char];
      if (!type.indestructible) {
        destructibleCount += 1;
        maxScore += type.points;
      }
    }
  }

  if (destructibleCount === 0) {
    throw new Error(`Level ${id} has no destructible bricks`);
  }

  const profile = { ...DEFAULT_STAR_PROFILE, ...definition.starProfile };
  const starTargets = {
    two: {
      score: roundTo(maxScore * profile.scoreTwo, 50),
      lives: profile.livesTwo,
      time: Math.round(definition.parTime * profile.timeTwo),
    },
    three: {
      score: roundTo(maxScore * profile.scoreThree, 50),
      lives: profile.livesThree,
      time: Math.round(definition.parTime * profile.timeThree),
    },
  };

  if (starTargets.three.score < starTargets.two.score) {
    starTargets.three.score = starTargets.two.score;
  }

  return Object.freeze({
    id,
    nameKey: `levels.${id}.name`,
    layout,
    rows,
    brickCount,
    destructibleCount,
    maxScore,
    starTargets,
    parTime: definition.parTime,
    baseSpeed: definition.baseSpeed ?? BALL.baseSpeed,
    powerupChance: definition.powerupChance,
    hue: definition.hue,
    starProfile: profile,
  });
}

export const LEVELS = Object.freeze(
  LEVEL_DEFINITIONS.map((definition, index) => prepareLevel(definition, index)),
);

export const TOTAL_LEVELS = LEVELS.length;
