import { describe, expect, it } from 'vitest';
import {
  circleRectCollision,
  enforcePlayableDirection,
  paddleBounce,
  reflectVelocity,
} from '../../src/core/physics.js';
import { Ball } from '../../src/core/entities/Ball.js';
import { Brick } from '../../src/core/entities/Brick.js';
import { BRICK_TYPES, BALL } from '../../src/config/gameConfig.js';

describe('circle vs rectangle collision', () => {
  const rect = { x: 40, y: 50, w: 20, h: 20 };

  it('detects a top contact and returns an upward normal', () => {
    const hit = circleRectCollision({ x: 50, y: 45, r: 8 }, rect);
    expect(hit).not.toBeNull();
    expect(hit.ny).toBeLessThan(0);
    expect(hit.penetration).toBeCloseTo(3, 5);
  });

  it('detects a side contact', () => {
    const hit = circleRectCollision({ x: 66, y: 60, r: 8 }, rect);
    expect(hit).not.toBeNull();
    expect(hit.nx).toBeGreaterThan(0);
    expect(hit.ny).toBeCloseTo(0, 5);
  });

  it('returns null when the circle is out of reach', () => {
    expect(circleRectCollision({ x: 20, y: 20, r: 5 }, rect)).toBeNull();
  });

  it('resolves a circle whose center is inside the rectangle', () => {
    const hit = circleRectCollision({ x: 50, y: 60, r: 8 }, rect);
    expect(hit).not.toBeNull();
    expect(hit.penetration).toBeGreaterThan(8);
  });

  it('reflects velocity only when moving into the surface', () => {
    const body = { vx: 100, vy: 100 };
    expect(reflectVelocity(body, 0, -1)).toBe(true);
    expect(body.vy).toBe(-100);
    expect(reflectVelocity(body, 0, -1)).toBe(false);
  });
});

describe('paddle bounce', () => {
  const paddle = { x: 480, y: 586, width: 132, height: 20, vx: 0 };

  it('returns a mostly vertical trajectory from the centre', () => {
    const ball = new Ball(480, 560, 400);
    ball.vx = 0;
    ball.vy = 400;
    paddleBounce(ball, paddle);
    expect(ball.vy).toBeLessThan(0);
    expect(Math.abs(ball.vx)).toBeLessThan(60);
  });

  it('returns a wider trajectory from the edge', () => {
    const ball = new Ball(540, 560, 400);
    ball.vx = 0;
    ball.vy = 400;
    paddleBounce(ball, paddle);
    expect(ball.vy).toBeLessThan(0);
    expect(Math.abs(ball.vx)).toBeGreaterThan(Math.abs(ball.vy) * 0.7);
    expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(400, 4);
  });

  it('prevents a perfectly horizontal ball from looping forever', () => {
    const ball = new Ball(300, 300, 400);
    ball.vx = 400;
    ball.vy = 0;
    enforcePlayableDirection(ball);
    expect(Math.abs(ball.vy)).toBeGreaterThan(0);
    expect(Math.hypot(ball.vx, ball.vy)).toBeCloseTo(400, 4);
    expect(Math.abs(ball.vy) / 400).toBeGreaterThan(BALL.minVerticalRatio * 0.97);
  });
});

describe('brick durability', () => {
  it('destroys a normal brick in one hit', () => {
    const brick = new Brick({
      char: 'n',
      type: BRICK_TYPES.n,
      x: 0,
      y: 0,
      w: 70,
      h: 26,
      row: 0,
      col: 0,
    });
    expect(brick.hit(1).destroyed).toBe(true);
    expect(brick.alive).toBe(false);
  });

  it('requires multiple hits for tough and armored bricks', () => {
    const tough = new Brick({ char: 't', type: BRICK_TYPES.t, x: 0, y: 0, w: 70, h: 26, row: 0, col: 0 });
    expect(tough.hit(1).destroyed).toBe(false);
    expect(tough.hp).toBe(1);
    expect(tough.hit(1).destroyed).toBe(true);

    const armored = new Brick({ char: 'a', type: BRICK_TYPES.a, x: 0, y: 0, w: 70, h: 26, row: 0, col: 0 });
    expect(armored.hit(1).destroyed).toBe(false);
    expect(armored.hit(1).destroyed).toBe(false);
    expect(armored.hit(1).destroyed).toBe(true);
  });

  it('never damages an indestructible brick', () => {
    const brick = new Brick({ char: 'x', type: BRICK_TYPES.x, x: 0, y: 0, w: 70, h: 26, row: 0, col: 0 });
    const result = brick.hit(99);
    expect(result.blocked).toBe(true);
    expect(result.destroyed).toBe(false);
    expect(brick.alive).toBe(true);
  });
});
