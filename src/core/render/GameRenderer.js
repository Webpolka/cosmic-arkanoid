import {
  BALL,
  BRICK_GRID,
  PADDLE,
  POWERUP,
  WORLD,
} from '../../config/gameConfig.js';

function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function seededRandom(seed) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

export class GameRenderer {
  constructor(canvas, i18n) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.i18n = i18n;
    this.width = WORLD.width;
    this.height = WORLD.height;
    this.cssWidth = 0;
    this.cssHeight = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.dpr = 1;
    this.brickGradients = new Map();
    this.stars = this.createStars();
    this.resize = this.resize.bind(this);
    this.observer = null;
    this.createBackgroundCaches();
    this.attachResize();
  }

  createStars() {
    const random = seededRandom(92741);
    return Array.from({ length: 92 }, () => ({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      size: 0.4 + random() * 1.5,
      depth: 0.15 + random() * 0.85,
      phase: random() * Math.PI * 2,
      speed: 1.5 + random() * 5,
    }));
  }

  createBackgroundCaches() {
    const ctx = this.ctx;
    this.backgroundGradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    this.backgroundGradient.addColorStop(0, '#070b1b');
    this.backgroundGradient.addColorStop(0.48, '#050813');
    this.backgroundGradient.addColorStop(1, '#03040b');

    this.nebulaA = ctx.createRadialGradient(170, 130, 10, 170, 130, 520);
    this.nebulaA.addColorStop(0, 'rgba(76, 40, 160, 0.28)');
    this.nebulaA.addColorStop(0.45, 'rgba(51, 31, 125, 0.13)');
    this.nebulaA.addColorStop(1, 'rgba(5, 8, 19, 0)');

    this.nebulaB = ctx.createRadialGradient(820, 610, 10, 820, 610, 470);
    this.nebulaB.addColorStop(0, 'rgba(12, 118, 158, 0.23)');
    this.nebulaB.addColorStop(0.5, 'rgba(8, 70, 126, 0.1)');
    this.nebulaB.addColorStop(1, 'rgba(5, 8, 19, 0)');

    this.nebulaC = ctx.createRadialGradient(540, 360, 20, 540, 360, 430);
    this.nebulaC.addColorStop(0, 'rgba(94, 18, 92, 0.11)');
    this.nebulaC.addColorStop(1, 'rgba(5, 8, 19, 0)');

    this.planetGlow = ctx.createRadialGradient(820, 138, 4, 820, 138, 118);
    this.planetGlow.addColorStop(0, 'rgba(85, 204, 255, 0.14)');
    this.planetGlow.addColorStop(0.65, 'rgba(61, 113, 207, 0.06)');
    this.planetGlow.addColorStop(1, 'rgba(5, 8, 19, 0)');
  }

  attachResize() {
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(this.canvas.parentElement);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  resize() {
    const frame = this.canvas.parentElement;
    if (!frame) return;
    const bounds = frame.getBoundingClientRect();
    const availableWidth = Math.max(320, bounds.width - 4);
    const availableHeight = Math.max(240, bounds.height - 4);
    const scale = Math.min(availableWidth / this.width, availableHeight / this.height);
    this.cssWidth = Math.max(1, Math.floor(this.width * scale));
    this.cssHeight = Math.max(1, Math.floor(this.height * scale));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.style.width = `${this.cssWidth}px`;
    this.canvas.style.height = `${this.cssHeight}px`;
    const targetWidth = Math.round(this.cssWidth * this.dpr);
    const targetHeight = Math.round(this.cssHeight * this.dpr);
    if (this.canvas.width !== targetWidth || this.canvas.height !== targetHeight) {
      this.canvas.width = targetWidth;
      this.canvas.height = targetHeight;
    }
    this.scaleX = this.canvas.width / this.width;
    this.scaleY = this.canvas.height / this.height;
    this.ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
    this.brickGradients.clear();
  }

  destroy() {
    this.observer?.disconnect();
    window.removeEventListener('resize', this.resize);
  }

  getBrickGradient(brick) {
    const key = `${brick.type.key}-${brick.hp}`;
    if (this.brickGradients.has(key)) return this.brickGradients.get(key);
    const [light, mid, dark] = brick.type.colors;
    const gradient = this.ctx.createLinearGradient(0, 0, 0, brick.h);
    gradient.addColorStop(0, light);
    gradient.addColorStop(0.34, mid);
    gradient.addColorStop(1, dark);
    this.brickGradients.set(key, gradient);
    return gradient;
  }

  render(game) {
    const ctx = this.ctx;
    ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.backgroundGradient;
    ctx.fillRect(0, 0, this.width, this.height);
    this.drawBackground(game.visualTime);

    ctx.save();
    if (game.shake > 0) {
      const amount = game.shake;
      ctx.translate((Math.random() - 0.5) * amount * 12, (Math.random() - 0.5) * amount * 12);
    }

    this.drawBricks(game);
    this.drawPowerups(game);
    this.drawLasers(game);
    this.drawBalls(game);
    this.drawPaddle(game);
    game.particles.render(ctx);
    ctx.restore();

    this.drawIntro(game);
    this.drawLaunchHint(game);
    this.drawFlash(game);
  }

  drawBackground(time) {
    const ctx = this.ctx;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = this.nebulaA;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = this.nebulaB;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = this.nebulaC;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();

    ctx.save();
    ctx.translate(Math.sin(time * 0.035) * 8, Math.cos(time * 0.028) * 5);
    ctx.fillStyle = this.planetGlow;
    ctx.beginPath();
    ctx.arc(820, 138, 112, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.17;
    const planet = ctx.createRadialGradient(800, 110, 4, 820, 138, 74);
    planet.addColorStop(0, 'rgba(141, 224, 255, 0.6)');
    planet.addColorStop(0.35, 'rgba(49, 99, 179, 0.35)');
    planet.addColorStop(1, 'rgba(6, 10, 30, 0.05)');
    ctx.fillStyle = planet;
    ctx.beginPath();
    ctx.arc(820, 138, 72, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#7fe8ff';
    ctx.lineWidth = 1.4;
    ctx.save();
    ctx.translate(820, 138);
    ctx.rotate(-0.28);
    ctx.scale(1, 0.28);
    ctx.beginPath();
    ctx.arc(0, 0, 98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(112, 165, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y <= this.height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
    ctx.restore();

    for (const star of this.stars) {
      const drift = (time * star.speed * star.depth) % (this.width + 20);
      let x = star.x - drift;
      if (x < -10) x += this.width + 20;
      const twinkle = 0.45 + 0.55 * Math.sin(time * 1.7 + star.phase);
      ctx.globalAlpha = (0.12 + star.depth * 0.38) * twinkle;
      ctx.fillStyle = star.depth > 0.7 ? '#c8f6ff' : '#8fb8ff';
      ctx.beginPath();
      ctx.arc(x, star.y, star.size * (0.7 + star.depth * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const shooting = time % 11;
    if (shooting < 1.1) {
      const progress = shooting / 1.1;
      const alpha = Math.sin(progress * Math.PI) * 0.7;
      const sx = 720 - progress * 230;
      const sy = 60 + progress * 120;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = 'lighter';
      const trail = ctx.createLinearGradient(sx, sy, sx + 110, sy - 58);
      trail.addColorStop(0, 'rgba(190, 246, 255, 0.9)');
      trail.addColorStop(1, 'rgba(120, 190, 255, 0)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 110, sy - 58);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawBricks(game) {
    const ctx = this.ctx;
    for (const brick of game.bricks) {
      if (!brick.alive && brick.destroyProgress >= 1) continue;
      const fading = !brick.alive;
      const progress = fading ? brick.destroyProgress : 0;
      const alpha = fading ? 1 - progress : 1;
      const shake = brick.shake > 0 ? (Math.random() - 0.5) * brick.shake * 3.2 : 0;
      const scale = fading ? 1 + progress * 0.18 : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(brick.x + shake, brick.y);
      if (scale !== 1) {
        ctx.translate(brick.w / 2, brick.h / 2);
        ctx.scale(scale, scale);
        ctx.translate(-brick.w / 2, -brick.h / 2);
      }

      const type = brick.type;
      const radius = 5;

      if (!type.indestructible) {
        roundRectPath(ctx, -1, -1, brick.w + 2, brick.h + 2, radius + 1);
        ctx.globalAlpha = alpha * (0.16 + (brick.hitPulse || 0) * 0.3);
        ctx.strokeStyle = type.glow;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.globalAlpha = alpha;
      }

      roundRectPath(ctx, 0, 0, brick.w, brick.h, radius);
      ctx.fillStyle = this.getBrickGradient(brick);
      ctx.fill();

      const gloss = ctx.createLinearGradient(0, 0, 0, brick.h * 0.55);
      gloss.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
      gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = gloss;
      roundRectPath(ctx, 2, 2, brick.w - 4, brick.h - 5, radius - 2);
      ctx.fill();

      ctx.strokeStyle = type.edge;
      ctx.globalAlpha = alpha * 0.5;
      ctx.lineWidth = 1;
      roundRectPath(ctx, 0.5, 0.5, brick.w - 1, brick.h - 1, radius);
      ctx.stroke();
      ctx.globalAlpha = alpha;

      if (type.energy) {
        ctx.save();
        roundRectPath(ctx, 0, 0, brick.w, brick.h, radius);
        ctx.clip();
        const shimmer = ((game.visualTime * 90 + brick.seed * 17) % (brick.w + 80)) - 40;
        const shimmerGradient = ctx.createLinearGradient(shimmer - 30, 0, shimmer + 30, 0);
        shimmerGradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
        shimmerGradient.addColorStop(0.5, 'rgba(255, 225, 255, 0.38)');
        shimmerGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = shimmerGradient;
        ctx.fillRect(shimmer - 40, 0, 80, brick.h);
        ctx.restore();
      }

      if (type.bonus) {
        const pulse = 0.6 + Math.sin(game.visualTime * 4 + brick.seed) * 0.25;
        this.drawStarShape(ctx, brick.w / 2, brick.h / 2 - 0.5, 6, 2.6, 5);
        ctx.fillStyle = `rgba(235, 255, 249, ${pulse})`;
        ctx.fill();
      }

      if (type.indestructible) {
        ctx.save();
        roundRectPath(ctx, 0, 0, brick.w, brick.h, radius);
        ctx.clip();
        ctx.strokeStyle = 'rgba(215, 231, 255, 0.22)';
        ctx.lineWidth = 1.4;
        for (let x = -brick.h; x < brick.w + brick.h; x += 13) {
          ctx.beginPath();
          ctx.moveTo(x, brick.h);
          ctx.lineTo(x + brick.h, 0);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(223, 235, 255, 0.45)';
        for (const [rx, ry] of [[7, 7], [brick.w - 7, 7], [7, brick.h - 7], [brick.w - 7, brick.h - 7]]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (!type.indestructible && brick.maxHp > 1) {
        const pips = brick.maxHp;
        const startX = brick.w / 2 - ((pips - 1) * 5) / 2;
        for (let i = 0; i < pips; i += 1) {
          ctx.beginPath();
          ctx.arc(startX + i * 5, brick.h - 4.5, 1.35, 0, Math.PI * 2);
          ctx.fillStyle = i < brick.hp ? 'rgba(255, 255, 255, 0.88)' : 'rgba(8, 12, 24, 0.55)';
          ctx.fill();
        }
      }

      if (!type.indestructible && brick.hp < brick.maxHp) {
        const random = seededRandom(brick.seed);
        ctx.strokeStyle = 'rgba(8, 12, 24, 0.6)';
        ctx.lineWidth = 1;
        const cracks = brick.maxHp - brick.hp;
        for (let i = 0; i < cracks; i += 1) {
          const sx = 10 + random() * (brick.w - 20);
          const sy = 5 + random() * (brick.h - 10);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (random() - 0.5) * 12, sy + 5 + random() * 6);
          ctx.lineTo(sx + (random() - 0.5) * 18, sy + 10 + random() * 5);
          ctx.stroke();
        }
      }

      if (brick.flash > 0) {
        ctx.globalAlpha = alpha * brick.flash * 0.55;
        ctx.fillStyle = '#ffffff';
        roundRectPath(ctx, 0, 0, brick.w, brick.h, radius);
        ctx.fill();
      }

      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawStarShape(ctx, x, y, outer, inner, points) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = (Math.PI / points) * i - Math.PI / 2;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  drawPowerups(game) {
    const ctx = this.ctx;
    for (const powerup of game.powerups) {
      if (!powerup.alive) continue;
      const bob = Math.sin(powerup.age * 4 + powerup.phase) * 2;
      const alpha = 0.92;
      const color = powerup.definition.color;

      ctx.save();
      ctx.translate(powerup.x, powerup.y + bob);
      ctx.rotate(Math.sin(powerup.age * 2.1 + powerup.phase) * 0.08);
      ctx.globalAlpha = alpha;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 42);
      glow.addColorStop(0, this.hexToRgba(color, 0.32));
      glow.addColorStop(1, this.hexToRgba(color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const gradient = ctx.createLinearGradient(0, -powerup.h / 2, 0, powerup.h / 2);
      gradient.addColorStop(0, 'rgba(24, 34, 60, 0.96)');
      gradient.addColorStop(1, 'rgba(6, 10, 22, 0.96)');
      roundRectPath(ctx, -powerup.w / 2, -powerup.h / 2, powerup.w, powerup.h, 9);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.globalAlpha = 0.3 + Math.sin(powerup.age * 5) * 0.12;
      roundRectPath(ctx, -powerup.w / 2 + 2, -powerup.h / 2 + 2, powerup.w - 4, 5, 4);
      ctx.fillStyle = color;
      ctx.fill();

      ctx.globalAlpha = 1;
      this.drawPowerupGlyph(ctx, powerup.type, 0, 0, 1, color);
      ctx.restore();
    }
  }

  drawPowerupGlyph(ctx, type, x, y, scale, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;

    if (type === 'expand' || type === 'shrink') {
      const direction = type === 'expand' ? 1 : -1;
      const start = 4 * direction;
      const end = 12 * direction;
      ctx.beginPath();
      ctx.moveTo(start, 0);
      ctx.lineTo(end, 0);
      ctx.moveTo(start, -3.5);
      ctx.lineTo(start + 4 * direction, 0);
      ctx.lineTo(start, 3.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-start, 0);
      ctx.lineTo(-end, 0);
      ctx.moveTo(-start, -3.5);
      ctx.lineTo(-start - 4 * direction, 0);
      ctx.lineTo(-start, 3.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3, -8);
      ctx.lineTo(-3, 8);
      ctx.moveTo(3, -8);
      ctx.lineTo(3, 8);
      ctx.globalAlpha = 0.45;
      ctx.stroke();
    } else if (type === 'multiball') {
      for (const [cx, cy, r] of [[-7, 2, 3.3], [7, 2, 3.3], [0, -6, 3.3]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (type === 'slow') {
      ctx.beginPath();
      ctx.moveTo(-7, -6);
      ctx.lineTo(0, 0);
      ctx.lineTo(-7, 6);
      ctx.moveTo(1, -6);
      ctx.lineTo(8, 0);
      ctx.lineTo(1, 6);
      ctx.stroke();
    } else if (type === 'fast') {
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(-6, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-2, 10);
      ctx.lineTo(7, -2);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'sticky') {
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.bezierCurveTo(7, -2, 8, 3, 5, 7);
      ctx.bezierCurveTo(2, 10, -2, 10, -5, 7);
      ctx.bezierCurveTo(-8, 3, -7, -2, 0, -9);
      ctx.stroke();
    } else if (type === 'laser') {
      ctx.beginPath();
      ctx.moveTo(-8, 7);
      ctx.lineTo(8, 7);
      ctx.moveTo(0, 7);
      ctx.lineTo(0, -9);
      ctx.moveTo(-3, -6);
      ctx.lineTo(3, -6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -9, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'life') {
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-13, -1, -7, -9, 0, -4);
      ctx.bezierCurveTo(7, -9, 13, -1, 0, 8);
      ctx.fill();
    } else if (type === 'score') {
      this.drawStarShape(ctx, 0, 0, 9, 4, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBalls(game) {
    const ctx = this.ctx;
    for (const ball of game.balls) {
      if (!ball.alive) continue;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const point of ball.trail) {
        if (point.life <= 0) continue;
        ctx.globalAlpha = point.life * point.life * 0.32;
        ctx.fillStyle = '#5fefff';
        ctx.beginPath();
        ctx.arc(point.x, point.y, ball.r * (0.35 + point.life * 0.75), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const burst = ball.spawnGlow > 0 ? 1 + ball.spawnGlow * 0.7 : 1;
      const glow = ctx.createRadialGradient(ball.x, ball.y, 0, ball.x, ball.y, ball.r * 4.8 * burst);
      glow.addColorStop(0, 'rgba(202, 255, 255, 0.95)');
      glow.addColorStop(0.25, 'rgba(86, 236, 255, 0.55)');
      glow.addColorStop(0.65, 'rgba(44, 154, 255, 0.16)');
      glow.addColorStop(1, 'rgba(44, 154, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r * 4.8 * burst, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#f2feff';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(89, 231, 255, 0.95)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#8ff6ff';
      ctx.beginPath();
      ctx.arc(ball.x - ball.r * 0.22, ball.y - ball.r * 0.28, ball.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPaddle(game) {
    const ctx = this.ctx;
    const paddle = game.paddle;
    const width = paddle.width;
    const height = paddle.height;
    const half = width / 2;
    const x = paddle.x;
    const y = paddle.y;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const under = ctx.createRadialGradient(x, y + 9, 0, x, y + 9, half * 1.25);
    under.addColorStop(0, 'rgba(51, 219, 255, 0.24)');
    under.addColorStop(0.6, 'rgba(77, 114, 255, 0.08)');
    under.addColorStop(1, 'rgba(77, 114, 255, 0)');
    ctx.fillStyle = under;
    ctx.beginPath();
    ctx.ellipse(x, y + 9, half * 1.25, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);

    const gradient = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
    gradient.addColorStop(0, '#d8feff');
    gradient.addColorStop(0.25, '#50dfff');
    gradient.addColorStop(0.62, '#2a76d6');
    gradient.addColorStop(1, '#112b6c');
    roundRectPath(ctx, -half, -height / 2, width, height, height / 2);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = 'rgba(174, 248, 255, 0.9)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.globalAlpha = 0.42;
    ctx.fillStyle = '#ffffff';
    roundRectPath(ctx, -half + 10, -height / 2 + 2.5, width - 20, 2.5, 1.2);
    ctx.fill();
    ctx.globalAlpha = 1;

    for (const side of [-1, 1]) {
      const tx = side * (half - 15);
      ctx.save();
      ctx.translate(tx, 0);
      const finGradient = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
      finGradient.addColorStop(0, '#5fe8ff');
      finGradient.addColorStop(1, '#182d74');
      ctx.fillStyle = finGradient;
      ctx.beginPath();
      ctx.moveTo(-8, -height / 2);
      ctx.lineTo(8, -height / 2);
      ctx.lineTo(4, height / 2 + 3);
      ctx.lineTo(-4, height / 2 + 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const corePulse = 0.55 + Math.sin(game.visualTime * 3) * 0.2;
    ctx.globalAlpha = corePulse;
    ctx.fillStyle = '#effeff';
    roundRectPath(ctx, -16, -3, 32, 6, 3);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (game.effects.laser) {
      const glow = ctx.createRadialGradient(0, -height / 2 - 3, 0, 0, -height / 2 - 3, 16);
      glow.addColorStop(0, 'rgba(255, 102, 216, 0.8)');
      glow.addColorStop(1, 'rgba(255, 102, 216, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -height / 2 - 3, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb7f0';
      ctx.beginPath();
      ctx.arc(0, -height / 2 - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (game.effects.sticky) {
      ctx.globalAlpha = 0.5 + Math.sin(game.visualTime * 4) * 0.15;
      ctx.strokeStyle = '#5dffab';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 1, half - 6, height / 2 + 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawLasers(game) {
    const ctx = this.ctx;
    for (const laser of game.lasers) {
      if (!laser.alive) continue;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255, 91, 220, 0.3)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(laser.x, laser.y + laser.h / 2);
      ctx.lineTo(laser.x, laser.y - laser.h / 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 130, 232, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#fff4fd';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 198, 248, 0.65)';
      ctx.beginPath();
      ctx.arc(laser.x, laser.y - laser.h / 2, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawIntro(game) {
    if (game.introTime <= 0 || game.launched) return;
    const duration = game.introDuration;
    const elapsed = duration - game.introTime;
    const alpha = Math.min(1, elapsed / 0.3) * Math.min(1, game.introTime / 0.55);
    if (alpha <= 0) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';

    const centerX = this.width / 2;
    const centerY = 292;

    const glow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 250);
    glow.addColorStop(0, 'rgba(24, 66, 121, 0.38)');
    glow.addColorStop(1, 'rgba(4, 7, 18, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, centerY - 220, this.width, 440);

    ctx.fillStyle = 'rgba(117, 221, 255, 0.88)';
    ctx.font = '700 13px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.letterSpacing = '5px';
    ctx.fillText(
      this.i18n.t('game.levelIntro', { level: String(game.level.id).padStart(2, '0') }),
      centerX,
      centerY - 32,
    );

    ctx.font = '800 36px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.shadowColor = 'rgba(93, 228, 255, 0.7)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#f0fdff';
    ctx.fillText(this.i18n.t(game.level.nameKey).toUpperCase(), centerX, centerY + 12);
    ctx.shadowBlur = 0;

    const lineGradient = ctx.createLinearGradient(centerX - 150, 0, centerX + 150, 0);
    lineGradient.addColorStop(0, 'rgba(86, 217, 255, 0)');
    lineGradient.addColorStop(0.5, 'rgba(127, 236, 255, 0.9)');
    lineGradient.addColorStop(1, 'rgba(86, 217, 255, 0)');
    ctx.fillStyle = lineGradient;
    ctx.fillRect(centerX - 150, centerY + 31, 300, 1.4);

    ctx.restore();
  }

  drawLaunchHint(game) {
    if (game.launched || game.state !== 'playing') return;
    const hasStuck = game.balls.some((ball) => ball.alive && ball.stuck);
    if (!hasStuck) return;

    const ctx = this.ctx;
    const alpha = 0.55 + Math.sin(game.visualTime * 3.2) * 0.25;
    const text = this.i18n.t('game.pressToLaunch');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 13px "Trebuchet MS", "Segoe UI", sans-serif';
    const width = ctx.measureText(text).width + 38;
    roundRectPath(ctx, this.width / 2 - width / 2, 527, width, 30, 15);
    ctx.fillStyle = 'rgba(5, 14, 30, 0.7)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(102, 225, 255, 0.38)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#a8f3ff';
    ctx.fillText(text, this.width / 2, 542.5);
    ctx.restore();
  }

  drawFlash(game) {
    if (game.flash <= 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = Math.min(0.6, game.flash);
    ctx.fillStyle = game.flashColor;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const value = Number.parseInt(clean.length === 3
      ? clean.split('').map((char) => char + char).join('')
      : clean, 16);
    const r = (value >> 16) & 255;
    const g = (value >> 8) & 255;
    const b = value & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
