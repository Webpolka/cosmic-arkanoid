import { describe, expect, it } from 'vitest';
import { Paddle } from '../../src/core/entities/Paddle.js';
import { PADDLE, WORLD } from '../../src/config/gameConfig.js';

const KEYBOARD = { pointerActive: false, pointerDeltaX: 0, axis: 0 };
const MOUSE = { pointerActive: true, pointerDeltaX: 0, axis: 0 };

describe('paddle input', () => {
  it('moves the paddle by the horizontal mouse delta', () => {
    const paddle = new Paddle();
    paddle.update(1 / 120, { ...MOUSE, pointerDeltaX: 200 });
    expect(paddle.x).toBe(WORLD.width / 2 + 200);
  });

  it('accumulates relative movement across separate updates', () => {
    const paddle = new Paddle();
    paddle.update(1 / 120, { ...MOUSE, pointerDeltaX: -360 });
    paddle.update(1 / 120, { ...MOUSE, pointerDeltaX: 720 });
    expect(paddle.x).toBe(WORLD.width / 2 - 360 + 720);
  });

  it('clamps the paddle to the playfield on both edges', () => {
    const paddle = new Paddle();
    paddle.update(1 / 120, { ...MOUSE, pointerDeltaX: -1000 });
    expect(paddle.x).toBeGreaterThan(0);
    expect(paddle.left).toBeGreaterThanOrEqual(0);

    paddle.update(1 / 120, { ...MOUSE, pointerDeltaX: 10000 });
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