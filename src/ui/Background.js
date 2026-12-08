function seededRandom(seed) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

export class SpaceBackground {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.lastTime = 0;
    this.elapsed = 0;
    this.running = false;
    this.rafId = null;
    this.stars = [];
    this.motes = [];
    this.resize = this.resize.bind(this);
    this.frame = this.frame.bind(this);
    this.onVisibility = () => {
      if (document.hidden) {
        this.stopLoop();
      } else if (this.running) {
        this.lastTime = performance.now();
        this.rafId = requestAnimationFrame(this.frame);
      }
    };

    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.resize();
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.createGradients();
    this.createStars();
  }

  createGradients() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    this.baseGradient = ctx.createLinearGradient(0, 0, w * 0.4, h);
    this.baseGradient.addColorStop(0, '#050713');
    this.baseGradient.addColorStop(0.45, '#05070f');
    this.baseGradient.addColorStop(1, '#020309');

    this.nebulaViolet = ctx.createRadialGradient(w * 0.18, h * 0.18, 10, w * 0.18, h * 0.18, Math.max(w, h) * 0.46);
    this.nebulaViolet.addColorStop(0, 'rgba(83, 42, 171, 0.2)');
    this.nebulaViolet.addColorStop(0.5, 'rgba(50, 28, 120, 0.08)');
    this.nebulaViolet.addColorStop(1, 'rgba(5, 7, 19, 0)');

    this.nebulaCyan = ctx.createRadialGradient(w * 0.82, h * 0.72, 10, w * 0.82, h * 0.72, Math.max(w, h) * 0.42);
    this.nebulaCyan.addColorStop(0, 'rgba(8, 113, 151, 0.17)');
    this.nebulaCyan.addColorStop(0.55, 'rgba(8, 57, 108, 0.07)');
    this.nebulaCyan.addColorStop(1, 'rgba(5, 7, 19, 0)');

    this.nebulaMagenta = ctx.createRadialGradient(w * 0.55, h * 0.5, 10, w * 0.55, h * 0.5, Math.max(w, h) * 0.34);
    this.nebulaMagenta.addColorStop(0, 'rgba(104, 23, 104, 0.08)');
    this.nebulaMagenta.addColorStop(1, 'rgba(5, 7, 19, 0)');

    this.horizon = ctx.createRadialGradient(w * 0.5, h * 1.02, 10, w * 0.5, h * 1.02, Math.max(w, h) * 0.52);
    this.horizon.addColorStop(0, 'rgba(21, 91, 148, 0.15)');
    this.horizon.addColorStop(0.5, 'rgba(13, 39, 91, 0.05)');
    this.horizon.addColorStop(1, 'rgba(2, 4, 12, 0)');
  }

  createStars() {
    const area = this.width * this.height;
    const count = Math.max(90, Math.min(300, Math.round(area / 7800)));
    const random = seededRandom(18473 + Math.round(this.width));
    const colors = ['#ffffff', '#c9e9ff', '#a8c4ff', '#ffe8c9', '#8fe8ff'];
    this.stars = Array.from({ length: count }, () => {
      const depth = 0.2 + random() * 0.8;
      return {
        x: random() * this.width,
        y: random() * this.height,
        depth,
        size: (0.35 + random() * 1.4) * (0.55 + depth * 0.7),
        speed: 2 + depth * 9,
        phase: random() * Math.PI * 2,
        twinkle: 0.7 + random() * 2.4,
        color: colors[Math.floor(random() * colors.length)],
        flare: random() > 0.94,
      };
    });

    this.motes = Array.from({ length: Math.round(count * 0.16) }, () => ({
      x: random() * this.width,
      y: random() * this.height,
      size: 1 + random() * 2.4,
      speed: 5 + random() * 12,
      phase: random() * Math.PI * 2,
      alpha: 0.05 + random() * 0.12,
    }));
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    this.stopLoop();
  }

  stopLoop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  frame(now) {
    if (!this.running) return;
    const delta = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += delta;
    this.render(this.elapsed);
    if (!document.hidden) this.rafId = requestAnimationFrame(this.frame);
  }

  render(time) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = this.baseGradient;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = this.nebulaViolet;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = this.nebulaCyan;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = this.nebulaMagenta;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    this.drawPlanet(time, w, h);
    this.drawStars(time, w, h);
    this.drawMotes(time, w, h);
    this.drawShootingStars(time, w, h);

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = this.horizon;
    ctx.fillRect(0, 0, w, h);
  }

  drawPlanet(time, w, h) {
    const ctx = this.ctx;
    const radius = Math.min(w, h) * 0.19;
    const x = w * 0.78 + Math.sin(time * 0.02) * 10;
    const y = h * 0.25 + Math.cos(time * 0.017) * 7;

    ctx.save();
    ctx.globalAlpha = 0.28;
    const glow = ctx.createRadialGradient(x, y, radius * 0.25, x, y, radius * 1.8);
    glow.addColorStop(0, 'rgba(80, 170, 255, 0.18)');
    glow.addColorStop(1, 'rgba(30, 70, 160, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    const planet = ctx.createRadialGradient(x - radius * 0.4, y - radius * 0.45, radius * 0.1, x, y, radius);
    planet.addColorStop(0, 'rgba(121, 205, 255, 0.34)');
    planet.addColorStop(0.32, 'rgba(45, 99, 188, 0.2)');
    planet.addColorStop(0.72, 'rgba(16, 30, 82, 0.12)');
    planet.addColorStop(1, 'rgba(4, 7, 20, 0)');
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#8fe9ff';
    ctx.lineWidth = 1.3;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.34);
    ctx.scale(1, 0.27);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  drawStars(time, w, h) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const star of this.stars) {
      const drift = (time * star.speed) % (w + 30);
      let x = star.x - drift;
      if (x < -15) x += w + 30;
      const twinkle = 0.48 + 0.52 * Math.sin(time * star.twinkle + star.phase);
      ctx.globalAlpha = (0.12 + star.depth * 0.42) * twinkle;
      ctx.fillStyle = star.color;
      ctx.beginPath();
      ctx.arc(x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();

      if (star.flare) {
        ctx.globalAlpha *= 0.45;
        ctx.fillRect(x - star.size * 4, star.y - 0.35, star.size * 8, 0.7);
        ctx.fillRect(x - 0.35, star.y - star.size * 4, 0.7, star.size * 8);
      }
    }
    ctx.restore();
  }

  drawMotes(time, w, h) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const mote of this.motes) {
      const drift = (time * mote.speed) % (w + 40);
      let x = mote.x - drift;
      if (x < -20) x += w + 40;
      const y = mote.y + Math.sin(time * 0.3 + mote.phase) * 18;
      const pulse = 0.5 + Math.sin(time * 0.8 + mote.phase) * 0.5;
      ctx.globalAlpha = mote.alpha * pulse;
      ctx.fillStyle = '#73d9ff';
      ctx.beginPath();
      ctx.arc(x, y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawShootingStars(time, w, h) {
    const ctx = this.ctx;
    const cycle = time % 9.5;
    if (cycle > 1.3) return;
    const progress = cycle / 1.3;
    const alpha = Math.sin(progress * Math.PI) * 0.55;
    const startX = w * 0.72 - progress * w * 0.2;
    const startY = h * 0.12 + progress * h * 0.2;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    const trail = ctx.createLinearGradient(startX, startY, startX + 190, startY - 95);
    trail.addColorStop(0, 'rgba(220, 251, 255, 0.95)');
    trail.addColorStop(0.25, 'rgba(132, 224, 255, 0.5)');
    trail.addColorStop(1, 'rgba(83, 144, 255, 0)');
    ctx.strokeStyle = trail;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(startX + 190, startY - 95);
    ctx.stroke();
    ctx.restore();
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }
}