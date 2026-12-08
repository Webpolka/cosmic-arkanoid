import { describe, expect, it, vi } from 'vitest';
import { GameInput } from '../../src/core/Input.js';
import { WORLD } from '../../src/config/gameConfig.js';

function createCanvas(width = 960, left = 0) {
  return {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getBoundingClientRect: () => ({ left, top: 0, width, height: 640 }),
  };
}

function keyEvent(code) {
  return { code, repeat: false, preventDefault: vi.fn() };
}

describe('game input', () => {
  it('converts pointer coordinates into world coordinates', () => {
    const input = new GameInput(createCanvas(480, 100), {});
    input.handlePointerMove({ clientX: 340 });
    expect(input.pointerActive).toBe(true);
    expect(input.pointerX).toBeCloseTo(WORLD.width / 2, 5);
  });

  it('cancels opposite movement keys and clears them on key up', () => {
    const input = new GameInput(createCanvas(), {});
    input.handleKeyDown(keyEvent('ArrowLeft'));
    expect(input.axis).toBe(-1);
    input.handleKeyDown(keyEvent('KeyD'));
    expect(input.axis).toBe(0);
    input.handleKeyUp(keyEvent('ArrowLeft'));
    expect(input.axis).toBe(1);
    input.handleKeyUp(keyEvent('KeyD'));
    expect(input.axis).toBe(0);
  });

  it('lets the keyboard take over from the mouse immediately', () => {
    const input = new GameInput(createCanvas(), {});
    input.handlePointerMove({ clientX: 400 });
    expect(input.pointerActive).toBe(true);
    input.handleKeyDown(keyEvent('ArrowRight'));
    expect(input.pointerActive).toBe(false);
    expect(input.axis).toBe(1);
  });

  it('returns to keyboard control when the pointer leaves the canvas', () => {
    const input = new GameInput(createCanvas(), {});
    input.handlePointerMove({ clientX: 400 });
    input.handlePointerLeave();
    expect(input.pointerActive).toBe(false);
  });

  it('drops held keys when input is disabled', () => {
    const input = new GameInput(createCanvas(), {});
    input.handleKeyDown(keyEvent('ArrowLeft'));
    input.setEnabled(false);
    expect(input.axis).toBe(0);
    expect(input.pointerActive).toBe(false);
  });
});
