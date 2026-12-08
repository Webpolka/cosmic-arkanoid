import { POWERUP, POWERUP_TYPES } from '../../config/gameConfig.js';

export class PowerUp {
  constructor(type, x, y) {
    this.type = type;
    this.definition = POWERUP_TYPES[type];
    this.x = x;
    this.y = y;
    this.w = POWERUP.width;
    this.h = POWERUP.height;
    this.vy = POWERUP.fallSpeed;
    this.age = Math.random() * 4;
    this.phase = Math.random() * Math.PI * 2;
    this.alive = true;
    this.pickupGlow = 0;
  }

  update(dt) {
    this.age += dt;
    this.y += this.vy * dt;
    if (this.y - this.h / 2 > 680) this.alive = false;
  }

  get rect() {
    return {
      x: this.x - this.w / 2,
      y: this.y - this.h / 2,
      w: this.w,
      h: this.h,
    };
  }
}
