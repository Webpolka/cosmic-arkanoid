import { BALL } from '../../config/gameConfig.js';

let nextId = 1;

export class Ball {
  constructor(x, y, speed = BALL.launchSpeed) {
    this.id = nextId++;
    this.x = x;
    this.y = y;
    this.r = BALL.radius;
    this.vx = 0;
    this.vy = 0;
    this.speed = speed;
    this.baseSpeed = speed;
    this.stuck = false;
    this.offset = 0;
    this.alive = true;
    this.spawnGlow = 1;
    this.trail = Array.from({ length: BALL.trailLength }, () => ({ x, y, life: 0 }));
    this.trailCursor = 0;
    this.trailCount = 0;
  }

  attach(paddle, offset = 0) {
    this.stuck = true;
    this.vx = 0;
    this.vy = 0;
    this.offset = offset;
    this.snapToPaddle(paddle);
    this.clearTrail();
  }

  snapToPaddle(paddle) {
    const limit = Math.max(0, paddle.width / 2 - this.r - 2);
    this.offset = Math.max(-limit, Math.min(limit, this.offset));
    this.x = paddle.x + this.offset;
    this.y = paddle.y - paddle.height / 2 - this.r - 1;
  }

  release(angle = 0, speed = this.baseSpeed) {
    this.stuck = false;
    this.vx = Math.sin(angle) * speed;
    this.vy = -Math.cos(angle) * speed;
    this.speed = speed;
  }

  pushTrail() {
    const point = this.trail[this.trailCursor];
    point.x = this.x;
    point.y = this.y;
    point.life = 1;
    this.trailCursor = (this.trailCursor + 1) % this.trail.length;
    this.trailCount = Math.min(this.trailCount + 1, this.trail.length);
  }

  updateTrail(dt) {
    const fade = dt / 0.34;
    for (const point of this.trail) {
      if (point.life > 0) point.life = Math.max(0, point.life - fade);
    }
    if (this.spawnGlow > 0) this.spawnGlow = Math.max(0, this.spawnGlow - dt * 2.4);
  }

  clearTrail() {
    for (const point of this.trail) point.life = 0;
    this.trailCount = 0;
  }

  setSpeedTarget(speed) {
    this.baseSpeed = speed;
    if (this.stuck) return;
    const current = Math.hypot(this.vx, this.vy) || 1;
    this.speed = speed;
    this.vx = (this.vx / current) * speed;
    this.vy = (this.vy / current) * speed;
  }
}
