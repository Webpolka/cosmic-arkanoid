import { describe, expect, it } from 'vitest';
import { Paddle } from '../../src/core/entities/Paddle.js';
import { PADDLE, WORLD } from '../../src/config/gameConfig.js';

const KEYBOARD = { pointerActive: false, pointerX: null, axis: 0 };
const MOUSE = { pointerActive: true, pointerX: null, axis: 0 };

describe('paddle input', () => {
  it('snaps directly to the mouse target without smoothing', () => {
    const paddle = new Paddle();
    paddle.update(1 / 120, { ...MOUSE, pointerX: 780 });
    expect(paddle.x).toBe(780);
  });

  it('keeps mouse tracking exact across large cursor jumps', () => {
    const paddle = new Paddle();
    paddle.update(1 / 120, { ...MOUSE, pointerX: 120 });
    paddle.update(1 / 120, { ...MOUSE, pointerX: 840 });
    expect(paddle.x).toBe(840);
  });

  it('clamps the paddle to the playfield on both edges', () => {
    const paddle = new Paddle();
    paddle.update(1 / 120, { ...MOUSE, pointerX: -400 });
    expect(paddle.x).toBeGreaterThan(0);
    expect(paddle.left).toBeGreaterThanOrEqual(0);

    paddle.update(1 / 120, { ...MOUSE, pointerX: WORLD.width + 400 });
    expect(paddle.right).toBeLessThanOrEqual(WORLD.width);
  });

  it('moves with the keyboard and stops immediately when the key is released', () => {
    const paddle = new Paddle();
    const start = paddle.x;
    paddle.update(0.1, { ...KEYBOARD, axis: 1 });
    expect(paddle.x).toBeCloseTo(start + PADDLE.keyboardSpeed * 0.1, 5);

    const releasedAt = paddle.x;
    paddle.update(0.2, { ...KEYBOARD, axis: 0 });
    expect(paddle.x).toBe(releasedAt);
    expect(paddle.vx).toBe(0);
  });

  it('does not drift after direction changes', () => {
    const paddle = new Paddle();
    paddle.update(0.1, { ...KEYBOARD, axis: 1 });
    const atRight = paddle.x;
    paddle.update(0.1, { ...KEYBOARD, axis: -1 });
    expect(paddle.x).toBeCloseTo(atRight - PADDLE.keyboardSpeed * 0.1, 5);
    paddle.update(0.1, { ...KEYBOARD, axis: 0 });
    expect(paddle.x).toBeCloseTo(atRight - PADDLE.keyboardSpeed * 0.1, 5);
  });
});
