import { LASER } from '../../config/gameConfig.js';

let laserId = 1;

export class Laser {
  constructor(x, y) {
    this.id = laserId++;
    this.x = x;
    this.y = y;
    this.w = LASER.width;
    this.h = LASER.height;
    this.vy = -LASER.speed;
    this.alive = true;
    this.age = 0;
  }

  update(dt) {
    this.age += dt;
    this.y += this.vy * dt;
    if (this.y + this.h < 0) this.alive = false;
  }

  get rect() {
    return {
      x: this.x - this.w / 2,
      y: this.y - this.h / 2,
      w: this.w,
      h: this.h,
    };
  }

  get top() {
    return this.y - this.h / 2;
  }

  get bottom() {
    return this.y + this.h / 2;
  }
}
