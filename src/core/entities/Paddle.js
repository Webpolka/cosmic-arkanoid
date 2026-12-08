import { PADDLE, WORLD } from '../../config/gameConfig.js';
import { clamp } from '../physics.js';

export class Paddle {
  constructor() {
    this.x = WORLD.width / 2;
    this.y = PADDLE.y;
    this.baseWidth = PADDLE.baseWidth;
    this.width = PADDLE.baseWidth;
    this.targetWidth = PADDLE.baseWidth;
    this.height = PADDLE.height;
    this.vx = 0;
    this.prevX = this.x;
    this.sticky = false;
    this.laser = false;
    this.pulse = 0;
  }

  setTargetWidth(width) {
    this.targetWidth = width;
  }

  get left() {
    return this.x - this.width / 2;
  }

  get right() {
    return this.x + this.width / 2;
  }

  get top() {
    return this.y - this.height / 2;
  }

  get bottom() {
    return this.y + this.height / 2;
  }

  get rect() {
    return {
      x: this.left,
      y: this.top,
      w: this.width,
      h: this.height,
    };
  }

  consumeMouseDelta(input) {
    const keys = [
      'pointerDeltaX',
      'pointerDelta',
      'mouseDeltaX',
      'mouseDelta',
      'deltaX',
      'movementX',
    ];
    let value = 0;
    let found = false;
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(input, key) && Number.isFinite(input[key])) {
        if (!found) {
          value = input[key];
          found = true;
        }
      }
    }
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(input, key)) input[key] = 0;
    }
    return found ? value : undefined;
  }

  clampPosition() {
    const half = this.width / 2;
    this.x = clamp(this.x, half + 6, WORLD.width - half - 6);
  }

  update(dt, input) {
    this.prevX = this.x;

    if (input?.pointerActive) {
      // Mouse control is relative: the paddle moves by the accumulated
      // horizontal mouse delta, regardless of where the cursor is.
      const delta = this.consumeMouseDelta(input);
      if (Number.isFinite(delta)) this.x += delta;
    } else {
      const axis = input.axis;
      if (axis !== 0) this.x += axis * PADDLE.keyboardSpeed * dt;
    }

    this.width += (this.targetWidth - this.width) * (1 - Math.exp(-PADDLE.widthFollow * dt));
    if (Math.abs(this.targetWidth - this.width) < 0.05) this.width = this.targetWidth;
    this.clampPosition();

    this.vx = (this.x - this.prevX) / Math.max(dt, 0.0001);
    if (Math.abs(this.vx) < 0.01) this.vx = 0;
    if (this.pulse > 0) this.pulse = Math.max(0, this.pulse - dt * 3.2);
  }
}
