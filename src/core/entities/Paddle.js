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

  clampPosition() {
    const half = this.width / 2;
    this.x = clamp(this.x, half + 6, WORLD.width - half - 6);
  }

  update(dt, input) {
    this.prevX = this.x;

    if (input.pointerActive && Number.isFinite(input.pointerX)) {
      // Mouse control is absolute: no smoothing and no speed limit, so the
      // paddle reaches the cursor on the very next simulation step.
      this.x = input.pointerX;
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
