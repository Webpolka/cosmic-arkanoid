export class Brick {
  constructor({ char, type, x, y, w, h, row, col }) {
    this.char = char;
    this.type = type;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.row = row;
    this.col = col;
    this.maxHp = type.hp;
    this.hp = type.hp;
    this.points = type.points;
    this.alive = true;
    this.flash = 0;
    this.shake = 0;
    this.hitPulse = 0;
    this.seed = ((row + 3) * 37 + (col + 5) * 19) % 997;
    this.destroyProgress = 0;
  }

  hit(damage = 1) {
    if (!this.alive) return { damaged: false, destroyed: false, blocked: false };

    this.flash = 1;
    this.shake = 1;
    this.hitPulse = 1;

    if (this.type.indestructible) {
      return { damaged: false, destroyed: false, blocked: true };
    }

    this.hp -= damage;
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      return { damaged: true, destroyed: true, blocked: false };
    }
    return { damaged: true, destroyed: false, blocked: false };
  }

  update(dt) {
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 5.5);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 6);
    if (this.hitPulse > 0) this.hitPulse = Math.max(0, this.hitPulse - dt * 4);
    if (!this.alive && this.destroyProgress < 1) {
      this.destroyProgress = Math.min(1, this.destroyProgress + dt * 5);
    }
  }

  get rect() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }
}
