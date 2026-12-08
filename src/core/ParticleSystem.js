const MAX_PARTICLES = 560;
const MAX_RINGS = 48;
const MAX_TEXTS = 28;

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

export class ParticleSystem {
  constructor() {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      color: '#fff',
      kind: 'spark',
      rotation: 0,
      spin: 0,
      gravity: 0,
      drag: 1,
    }));
    this.rings = Array.from({ length: MAX_RINGS }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 0,
      maxRadius: 40,
      life: 0,
      maxLife: 1,
      width: 2,
      color: '#fff',
    }));
    this.texts = Array.from({ length: MAX_TEXTS }, () => ({
      active: false,
      x: 0,
      y: 0,
      life: 0,
      maxLife: 1,
      text: '',
      color: '#fff',
      size: 16,
    }));
    this.particleCursor = 0;
    this.ringCursor = 0;
    this.textCursor = 0;
  }

  nextParticle() {
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      const index = (this.particleCursor + i) % MAX_PARTICLES;
      if (!this.particles[index].active) {
        this.particleCursor = (index + 1) % MAX_PARTICLES;
        return this.particles[index];
      }
    }
    const fallback = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    return fallback;
  }

  burst(x, y, color, options = {}) {
    const {
      count = 14,
      speed = 230,
      size = 2.4,
      spread = Math.PI * 2,
      angle = 0,
      gravity = 160,
      drag = 2.2,
      life = 0.55,
    } = options;

    for (let i = 0; i < count; i += 1) {
      const particle = this.nextParticle();
      const direction = angle + (Math.random() - 0.5) * spread;
      const velocity = speed * randomRange(0.35, 1);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(direction) * velocity;
      particle.vy = Math.sin(direction) * velocity;
      particle.maxLife = life * randomRange(0.65, 1.25);
      particle.life = particle.maxLife;
      particle.size = size * randomRange(0.6, 1.3);
      particle.color = color;
      particle.kind = 'spark';
      particle.gravity = gravity;
      particle.drag = drag;
      particle.rotation = 0;
      particle.spin = 0;
    }
  }

  hit(x, y, color, normalX = 0, normalY = -1) {
    const baseAngle = Math.atan2(normalY, normalX);
    this.burst(x, y, color, {
      count: 6,
      speed: 190,
      size: 1.8,
      spread: Math.PI * 0.7,
      angle: baseAngle,
      gravity: 40,
      drag: 3,
      life: 0.34,
    });
  }

  debris(x, y, width, height, colors, count = 5) {
    for (let i = 0; i < count; i += 1) {
      const particle = this.nextParticle();
      particle.active = true;
      particle.x = x + randomRange(-width / 2, width / 2);
      particle.y = y + randomRange(-height / 2, height / 2);
      particle.vx = randomRange(-110, 110);
      particle.vy = randomRange(-160, 40);
      particle.maxLife = randomRange(0.4, 0.85);
      particle.life = particle.maxLife;
      particle.size = randomRange(2.5, 6);
      particle.color = colors[Math.floor(Math.random() * colors.length)];
      particle.kind = 'shard';
      particle.rotation = Math.random() * Math.PI;
      particle.spin = randomRange(-9, 9);
      particle.gravity = 460;
      particle.drag = 0.8;
    }
  }

  pickup(x, y, color) {
    this.burst(x, y, color, {
      count: 16,
      speed: 220,
      size: 2.2,
      gravity: 80,
      drag: 2,
      life: 0.55,
    });
    this.addRing(x, y, color, 52, 2.2, 0.42);
  }

  ballLost(x, y, color) {
    this.burst(x, y, color, {
      count: 18,
      speed: 160,
      size: 2,
      spread: Math.PI * 1.6,
      angle: -Math.PI / 2,
      gravity: -30,
      drag: 1.8,
      life: 0.6,
    });
    this.addRing(x, y, color, 72, 2.4, 0.5);
  }

  addRing(x, y, color, maxRadius = 60, width = 2, life = 0.45) {
    let ring = null;
    for (let i = 0; i < MAX_RINGS; i += 1) {
      const index = (this.ringCursor + i) % MAX_RINGS;
      if (!this.rings[index].active) {
        ring = this.rings[index];
        this.ringCursor = (index + 1) % MAX_RINGS;
        break;
      }
    }
    if (!ring) {
      ring = this.rings[this.ringCursor];
      this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    }
    ring.active = true;
    ring.x = x;
    ring.y = y;
    ring.radius = 4;
    ring.maxRadius = maxRadius;
    ring.life = life;
    ring.maxLife = life;
    ring.width = width;
    ring.color = color;
  }

  addText(x, y, text, color = '#ffffff', size = 17) {
    let item = null;
    for (let i = 0; i < MAX_TEXTS; i += 1) {
      const index = (this.textCursor + i) % MAX_TEXTS;
      if (!this.texts[index].active) {
        item = this.texts[index];
        this.textCursor = (index + 1) % MAX_TEXTS;
        break;
      }
    }
    if (!item) {
      item = this.texts[this.textCursor];
      this.textCursor = (this.textCursor + 1) % MAX_TEXTS;
    }
    item.active = true;
    item.x = x;
    item.y = y;
    item.life = 0.95;
    item.maxLife = 0.95;
    item.text = text;
    item.color = color;
    item.size = size;
  }

  clear() {
    for (const particle of this.particles) particle.active = false;
    for (const ring of this.rings) ring.active = false;
    for (const text of this.texts) text.active = false;
  }

  update(dt) {
    for (const particle of this.particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      const damping = Math.exp(-particle.drag * dt);
      particle.vx *= damping;
      particle.vy = particle.vy * damping + particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.rotation += particle.spin * dt;
    }

    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.life -= dt;
      if (ring.life <= 0) {
        ring.active = false;
        continue;
      }
      const progress = 1 - ring.life / ring.maxLife;
      ring.radius = 4 + (ring.maxRadius - 4) * (1 - (1 - progress) * (1 - progress));
    }

    for (const text of this.texts) {
      if (!text.active) continue;
      text.life -= dt;
      text.y -= dt * 34;
      if (text.life <= 0) text.active = false;
    }
  }

  render(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const ring of this.rings) {
      if (!ring.active) continue;
      const alpha = Math.max(0, ring.life / ring.maxLife);
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width * alpha;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const particle of this.particles) {
      if (!particle.active) continue;
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;

      if (particle.kind === 'shard') {
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.rotation);
        ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
        ctx.restore();
        continue;
      }

      ctx.beginPath();
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = particle.size * alpha;
      ctx.moveTo(particle.x, particle.y);
      ctx.lineTo(particle.x - particle.vx * 0.018, particle.y - particle.vy * 0.018);
      ctx.stroke();
    }

    ctx.restore();

    for (const text of this.texts) {
      if (!text.active) continue;
      const alpha = Math.min(1, (text.life / text.maxLife) * 2.2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${text.size}px "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = text.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = text.color;
      ctx.fillText(text.text, text.x, text.y);
      ctx.restore();
    }
  }
}
