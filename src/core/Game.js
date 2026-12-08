import {
  BALL,
  BRICK_GRID,
  BRICK_TYPES,
  COMBO,
  DROP_WEIGHTS,
  GAME,
  LASER,
  PADDLE,
  POWERUP,
  POWERUP_TYPES,
  SCORING,
  WORLD,
} from '../config/gameConfig.js';
import { comboMultiplier, evaluateStars } from './scoring.js';
import {
  circleRectCollision,
  clamp,
  enforcePlayableDirection,
  paddleBounce,
  rectsOverlap,
  reflectVelocity,
} from './physics.js';
import { Ball } from './entities/Ball.js';
import { Paddle } from './entities/Paddle.js';
import { Brick } from './entities/Brick.js';
import { PowerUp } from './entities/PowerUp.js';
import { Laser } from './entities/Laser.js';
import { ParticleSystem } from './ParticleSystem.js';
import { GameInput } from './Input.js';
import { GameRenderer } from './render/GameRenderer.js';

const EFFECT_KEYS = ['size', 'speed', 'sticky', 'laser'];

export class Game {
  constructor(options) {
    this.canvas = options.canvas;
    this.level = options.level;
    this.i18n = options.i18n;
    this.audio = options.audio;
    this.callbacks = options.callbacks ?? {};
    this.bestScore = options.bestScore ?? 0;

    this.state = 'playing';
    this.paused = false;
    this.running = false;
    this.rafId = null;
    this.lastFrame = 0;
    this.accumulator = 0;
    this.visualTime = 0;
    this.levelTime = 0;
    this.introDuration = GAME.introDuration;
    this.introTime = GAME.introDuration;
    this.launched = false;

    this.score = 0;
    this.lives = GAME.startLives;
    this.bricksDestroyed = 0;
    this.combo = { count: 0, timer: 0, multiplier: 1 };
    this.effects = { size: null, speed: null, sticky: null, laser: null };
    this.laserTimer = 0;

    this.bricks = [];
    this.balls = [];
    this.powerups = [];
    this.lasers = [];
    this.particles = new ParticleSystem();
    this.paddle = new Paddle();
    this.paddle.y = PADDLE.y;

    this.respawnTimer = 0;
    this.stateTimer = 0;
    this.notified = false;
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#ff4a6b';
    this.hudTimer = 0;

    this.buildBricks();
    this.spawnBall(0);

    this.renderer = new GameRenderer(this.canvas, this.i18n);
    this.renderer.onResize = () => {
      if (!this.running) this.renderer.render(this);
    };

    this.input = new GameInput(this.canvas, {
      onLaunch: () => this.launchBalls(),
      onPause: () => this.pause(),
      onPointerMove: (x) => {
        if (this.state !== 'playing' || this.paused) return;
        this.paddle.x = x;
        this.paddle.clampPosition();
      },
      onBlur: () => {
        if (this.state === 'playing' && this.launched) this.pause();
      },
    });

    this.onVisibilityChange = () => {
      if (document.hidden && this.state === 'playing' && !this.paused) this.pause();
    };
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.frame = this.frame.bind(this);
  }

  buildBricks() {
    const width = BRICK_GRID.width;
    const height = BRICK_GRID.height;
    const stepX = width + BRICK_GRID.gapX;
    const stepY = height + BRICK_GRID.gapY;

    for (let row = 0; row < this.level.layout.length; row += 1) {
      const line = this.level.layout[row];
      for (let col = 0; col < line.length; col += 1) {
        const char = line[col];
        if (char === '.') continue;
        const type = BRICK_TYPES[char];
        if (!type) continue;
        this.bricks.push(new Brick({
          char,
          type,
          x: BRICK_GRID.sideMargin + col * stepX,
          y: BRICK_GRID.top + row * stepY,
          w: width,
          h: height,
          row,
          col,
        }));
      }
    }
  }

  start() {
    if (this.running) return;
    this.input.connect();
    this.input.setEnabled(true);
    this.renderer.resize();
    this.emitHud();
    this.running = true;
    this.lastFrame = performance.now();
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.frame);
  }

  destroy() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.input.disconnect();
    this.renderer.destroy();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  pause() {
    if (this.state !== 'playing' || this.paused) return;
    this.paused = true;
    this.input.setEnabled(false);
    this.stopLoop();
    this.callbacks.onPauseChange?.(true);
  }

  resume() {
    if (this.state !== 'playing' || !this.paused) return;
    this.paused = false;
    this.input.setEnabled(true);
    this.lastFrame = performance.now();
    this.accumulator = 0;
    this.running = true;
    this.rafId = requestAnimationFrame(this.frame);
    this.callbacks.onPauseChange?.(false);
    this.emitHud();
  }

  stopLoop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  frame(now) {
    if (!this.running) return;
    const rawDelta = (now - this.lastFrame) / 1000;
    const delta = clamp(rawDelta, 0, GAME.maxFrameDelta);
    this.lastFrame = now;
    this.visualTime += delta;

    if (this.state === 'playing') {
      this.accumulator += delta;
      let steps = 0;
      while (this.accumulator >= WORLD.fixedStep && steps < 14 && this.state === 'playing') {
        this.update(WORLD.fixedStep);
        this.accumulator -= WORLD.fixedStep;
        steps += 1;
      }
      if (steps === 14) this.accumulator = 0;
    } else {
      this.stateTimer += delta;
    }

    this.updateVisuals(delta);
    this.renderer.render(this);

    if (!this.notified && this.state === 'clearing' && this.stateTimer >= GAME.levelCompleteDelay) {
      this.notified = true;
      this.stopLoop();
      this.callbacks.onLevelComplete?.(this.buildResult());
      return;
    }

    if (!this.notified && this.state === 'gameover' && this.stateTimer >= GAME.gameOverDelay) {
      this.notified = true;
      this.stopLoop();
      this.callbacks.onGameOver?.(this.buildGameOverResult());
      return;
    }

    if (this.running) this.rafId = requestAnimationFrame(this.frame);
  }

  update(dt) {
    if (this.introTime > 0) this.introTime = Math.max(0, this.introTime - dt);
    this.paddle.update(dt, this.input);
    this.updateEffectTimers(dt);
    this.updateCombo(dt);

    if (this.launched) this.levelTime += dt;

    this.updateBalls(dt);
    this.updatePowerups(dt);
    this.updateLasers(dt);
    this.updateRespawn(dt);

    if (this.state === 'playing' && this.launched && this.remainingDestructible() === 0) {
      this.beginLevelComplete();
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.09) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  updateVisuals(dt) {
    this.particles.update(dt);
    for (const brick of this.bricks) brick.update(dt);
    for (const ball of this.balls) ball.updateTrail(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3.4);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
  }

  spawnBall(offset = 0) {
    const speed = clamp(this.level.baseSpeed ?? BALL.baseSpeed, BALL.minSpeed, BALL.maxSpeed);
    const ball = new Ball(this.paddle.x, this.paddle.y, speed);
    ball.baseSpeed = speed;
    ball.attach(this.paddle, offset);
    this.balls.push(ball);
    return ball;
  }

  launchBalls() {
    if (this.state !== 'playing' || !this.balls.length) return;
    const stuck = this.balls.filter((ball) => ball.alive && ball.stuck);
    if (!stuck.length) return;

    const multiplier = this.speedMultiplier();
    const half = Math.max(1, this.paddle.width / 2);

    stuck.forEach((ball, index) => {
      const baseOffset = clamp(ball.offset / half, -0.95, 0.95);
      let angle = baseOffset * BALL.maxBounceAngle;
      angle += (index - (stuck.length - 1) / 2) * 0.045;
      if (Math.abs(angle) < 0.045) angle = (index % 2 === 0 ? 1 : -1) * 0.045;
      ball.release(angle, clamp(ball.baseSpeed * multiplier, BALL.minSpeed, BALL.maxSpeed));
      this.particles.burst(ball.x, ball.y, '#6eeeff', {
        count: 8,
        speed: 120,
        size: 1.7,
        gravity: 30,
        life: 0.35,
      });
    });

    this.launched = true;
    this.introTime = 0;
    this.audio?.sfx('launch');
    this.particles.addRing(this.paddle.x, this.paddle.top, '#59e7ff', 52, 1.6, 0.38);
    this.emitHud();
  }

  updateBalls(dt) {
    const lostBalls = [];

    for (const ball of this.balls) {
      if (!ball.alive) continue;

      if (ball.stuck) {
        ball.snapToPaddle(this.paddle);
        continue;
      }

      const distance = Math.hypot(ball.vx, ball.vy) * dt;
      const steps = Math.min(18, Math.max(1, Math.ceil(distance / BALL.subStep)));
      const stepDt = dt / steps;

      for (let step = 0; step < steps; step += 1) {
        ball.x += ball.vx * stepDt;
        ball.y += ball.vy * stepDt;

        let collided = false;
        if (this.resolveWalls(ball)) collided = true;
        if (this.resolveBricks(ball)) collided = true;
        if (this.resolvePaddle(ball)) collided = true;

        if (ball.stuck) break;
        if (collided) enforcePlayableDirection(ball);

        if (ball.y - ball.r > WORLD.height + 24) {
          ball.alive = false;
          lostBalls.push(ball);
          break;
        }
      }

      if (ball.alive && !ball.stuck) ball.pushTrail();
    }

    if (lostBalls.length) {
      for (const ball of lostBalls) {
        this.particles.ballLost(ball.x, Math.min(ball.y, WORLD.height - 10), '#5ce6ff');
      }
      this.audio?.sfx('ballLost');
      this.balls = this.balls.filter((ball) => ball.alive);
      if (this.balls.length === 0) this.handleAllBallsLost();
    }
  }

  resolveWalls(ball) {
    let hit = false;
    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
      hit = true;
    } else if (ball.x + ball.r > WORLD.width) {
      ball.x = WORLD.width - ball.r;
      ball.vx = -Math.abs(ball.vx);
      hit = true;
    }

    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
      hit = true;
    }

    if (hit) {
      this.audio?.sfx('wall');
      this.particles.hit(ball.x, ball.y, '#7deaff', ball.vx > 0 ? -1 : 1, ball.vy > 0 ? -1 : 1);
    }
    return hit;
  }

  resolveBricks(ball) {
    let collided = false;

    for (let iteration = 0; iteration < 3; iteration += 1) {
      let bestBrick = null;
      let bestCollision = null;

      for (const brick of this.bricks) {
        if (!brick.alive) continue;
        const collision = circleRectCollision(ball, brick.rect);
        if (!collision) continue;
        if (!bestCollision || collision.penetration < bestCollision.penetration) {
          bestBrick = brick;
          bestCollision = collision;
        }
      }

      if (!bestBrick || !bestCollision) break;

      ball.x += bestCollision.nx * (bestCollision.penetration + 0.02);
      ball.y += bestCollision.ny * (bestCollision.penetration + 0.02);
      reflectVelocity(ball, bestCollision.nx, bestCollision.ny);
      collided = true;

      this.particles.hit(
        ball.x,
        ball.y,
        bestBrick.type.glow,
        bestCollision.nx,
        bestCollision.ny,
      );
      const damageResult = this.damageBrick(bestBrick, 1, 'ball');
      this.shake = Math.max(this.shake, 0.16);
      if (damageResult.blocked) this.audio?.sfx('metal');
    }

    return collided;
  }

  resolvePaddle(ball) {
    if (ball.vy <= 0) return false;
    const paddle = this.paddle;
    const rect = paddle.rect;
    if (ball.y + ball.r < rect.y) return false;
    if (ball.y - ball.r > rect.y + rect.h) return false;

    // A fast mouse jump can move the paddle across a ball in one simulation
    // step. Check the swept horizontal span so the ball cannot be skipped.
    const half = paddle.width / 2;
    const sweptLeft = Math.min(rect.x, paddle.prevX - half);
    const sweptRight = Math.max(rect.x + rect.w, paddle.prevX + half);
    if (ball.x + ball.r < sweptLeft || ball.x - ball.r > sweptRight) return false;

    ball.y = paddle.top - ball.r - 0.1;

    if (this.effects.sticky) {
      ball.attach(paddle, ball.x - paddle.x);
      this.audio?.sfx('sticky');
      this.particles.addRing(ball.x, ball.y, '#5dffab', 42, 1.5, 0.36);
    } else {
      paddleBounce(ball, paddle);
      this.audio?.sfx('paddle');
      this.particles.hit(ball.x, paddle.top, '#80edff', 0, 1);
      this.particles.addRing(ball.x, paddle.top, '#55dfff', 34, 1.4, 0.3);
      this.shake = Math.max(this.shake, 0.12);
    }

    this.emitHud();
    return true;
  }

  damageBrick(brick, damage, source = 'ball') {
    const result = brick.hit(damage);
    if (result.blocked) {
      this.shake = Math.max(this.shake, 0.22);
      return result;
    }
    if (!result.damaged) return result;

    if (result.destroyed) {
      this.onBrickDestroyed(brick, source);
    } else {
      this.audio?.sfx('brickHit');
      this.shake = Math.max(this.shake, 0.22);
    }
    return result;
  }

  onBrickDestroyed(brick, source) {
    this.combo.count += 1;
    this.combo.timer = COMBO.timeout;
    this.combo.multiplier = comboMultiplier(this.combo.count);

    const points = Math.round(brick.points * this.combo.multiplier);
    this.score += points;
    this.bricksDestroyed += 1;

    this.particles.burst(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.type.glow, {
      count: 16,
      speed: 260,
      size: 2.4,
      gravity: 220,
      drag: 2,
      life: 0.58,
    });
    this.particles.debris(
      brick.x + brick.w / 2,
      brick.y + brick.h / 2,
      brick.w,
      brick.h,
      brick.type.colors,
      6,
    );
    this.particles.addRing(
      brick.x + brick.w / 2,
      brick.y + brick.h / 2,
      brick.type.glow,
      52,
      2,
      0.4,
    );
    this.particles.addText(
      brick.x + brick.w / 2,
      brick.y + brick.h / 2 - 4,
      `+${points}`,
      brick.type.edge,
      15,
    );

    this.audio?.sfx('brickBreak');
    this.shake = Math.max(this.shake, 0.32);
    this.flash = Math.max(this.flash, 0.1);
    this.flashColor = brick.type.glow;

    this.maybeDropPowerup(brick, source);
    this.emitHud();
  }

  maybeDropPowerup(brick, source) {
    if (brick.type.indestructible) return;
    if (this.powerups.length >= POWERUP.maxFalling) return;

    const guaranteed = brick.type.guaranteedDrop;
    const chance = guaranteed ? 1 : this.level.powerupChance * brick.type.dropMultiplier;
    if (!guaranteed && Math.random() > chance) return;

    const type = this.pickPowerupType(source);
    if (!type) return;
    const x = brick.x + brick.w / 2;
    const y = brick.y + brick.h / 2;
    this.powerups.push(new PowerUp(type, x, y));
  }

  pickPowerupType() {
    const entries = Object.entries(DROP_WEIGHTS);
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * total;
    for (const [type, weight] of entries) {
      roll -= weight;
      if (roll <= 0) return type;
    }
    return entries[0][0];
  }

  updatePowerups(dt) {
    const paddleRect = this.paddle.rect;
    const caught = [];
    for (const powerup of this.powerups) {
      if (!powerup.alive) continue;
      powerup.update(dt);
      if (!powerup.alive) continue;

      const rect = powerup.rect;
      const catchRect = {
        x: paddleRect.x - 4,
        y: paddleRect.y - 4,
        w: paddleRect.w + 8,
        h: paddleRect.h + 8,
      };
      if (rectsOverlap(rect, catchRect)) {
        powerup.alive = false;
        caught.push(powerup);
      }
    }

    for (const powerup of caught) this.applyPowerup(powerup);

    if (this.powerups.some((powerup) => !powerup.alive)) {
      this.powerups = this.powerups.filter((powerup) => powerup.alive);
    }
  }

  applyPowerup(powerup) {
    this.score += SCORING.powerupCatch;
    this.particles.pickup(powerup.x, powerup.y, powerup.definition.color);
    this.particles.addText(
      powerup.x,
      powerup.y - 18,
      this.i18n.t(`powerups.${powerup.type}.name`),
      powerup.definition.color,
      13,
    );
    this.audio?.sfx(powerup.type === 'life' ? 'extraLife' : 'powerup');
    this.shake = Math.max(this.shake, 0.18);

    switch (powerup.type) {
      case 'expand':
        this.effects.size = { type: 'expand', time: PADDLE.expandDuration, duration: PADDLE.expandDuration };
        this.paddle.setTargetWidth(PADDLE.expandedWidth);
        break;
      case 'shrink':
        this.effects.size = { type: 'shrink', time: PADDLE.shrinkDuration, duration: PADDLE.shrinkDuration };
        this.paddle.setTargetWidth(PADDLE.shrunkWidth);
        break;
      case 'multiball':
        this.spawnMultiball();
        break;
      case 'slow':
        this.effects.speed = { type: 'slow', time: POWERUP_TYPES.slow.duration, duration: POWERUP_TYPES.slow.duration };
        this.applySpeedToBalls();
        break;
      case 'fast':
        this.effects.speed = { type: 'fast', time: POWERUP_TYPES.fast.duration, duration: POWERUP_TYPES.fast.duration };
        this.applySpeedToBalls();
        break;
      case 'sticky':
        this.effects.sticky = { type: 'sticky', time: POWERUP_TYPES.sticky.duration, duration: POWERUP_TYPES.sticky.duration };
        this.paddle.sticky = true;
        break;
      case 'laser':
        this.effects.laser = { type: 'laser', time: POWERUP_TYPES.laser.duration, duration: POWERUP_TYPES.laser.duration };
        this.paddle.laser = true;
        this.laserTimer = 0;
        break;
      case 'life':
        if (this.lives < GAME.maxLives) {
          this.lives += 1;
          this.particles.addRing(this.paddle.x, this.paddle.top - 30, '#ffd166', 80, 2.4, 0.55);
        } else {
          this.score += 250;
        }
        break;
      case 'score':
        this.score += POWERUP_TYPES.score.points;
        this.particles.addText(
          powerup.x,
          powerup.y - 36,
          `+${POWERUP_TYPES.score.points}`,
          '#ffffff',
          20,
        );
        break;
      default:
        break;
    }

    this.flash = Math.max(this.flash, 0.08);
    this.flashColor = powerup.definition.color;
    this.emitHud();
  }

  spawnMultiball() {
    if (!this.balls.length) return;
    const base = this.balls.find((ball) => ball.alive && !ball.stuck) ?? this.balls[0];
    if (!base) return;

    const multiplier = this.speedMultiplier();
    const baseAngle = base.stuck ? 0 : Math.atan2(base.vx, -base.vy);
    const speed = clamp(base.baseSpeed * multiplier, BALL.minSpeed, BALL.maxSpeed);
    const available = BALL.maxBalls - this.balls.length;
    if (available <= 0) {
      if (base.stuck) this.launchBalls();
      return;
    }

    if (base.stuck) {
      base.release(baseAngle, speed);
      this.launched = true;
      this.introTime = 0;
    }

    const offsets = [0.38, -0.38].slice(0, Math.min(2, available));
    for (const offset of offsets) {
      const ball = new Ball(base.x, base.y, base.baseSpeed);
      ball.release(baseAngle + offset, speed);
      ball.spawnGlow = 0.7;
      this.balls.push(ball);
    }

    this.particles.addRing(base.x, base.y, '#b58cff', 74, 2, 0.45);
    this.emitHud();
  }

  speedMultiplier() {
    if (!this.effects.speed) return 1;
    return this.effects.speed.type === 'slow' ? BALL.speedSlow : BALL.speedFast;
  }

  applySpeedToBalls() {
    const multiplier = this.speedMultiplier();
    for (const ball of this.balls) {
      if (!ball.alive || ball.stuck) continue;
      const target = clamp(ball.baseSpeed * multiplier, BALL.minSpeed, BALL.maxSpeed);
      const current = Math.hypot(ball.vx, ball.vy);
      if (current < 0.001) continue;
      ball.vx = (ball.vx / current) * target;
      ball.vy = (ball.vy / current) * target;
      ball.speed = target;
    }
  }

  updateEffectTimers(dt) {
    for (const key of EFFECT_KEYS) {
      const effect = this.effects[key];
      if (!effect) continue;
      effect.time -= dt;
      if (effect.time <= 0) this.expireEffect(key);
    }
  }

  expireEffect(key) {
    if (key === 'size') {
      this.effects.size = null;
      this.paddle.setTargetWidth(PADDLE.baseWidth);
    } else if (key === 'speed') {
      this.effects.speed = null;
      this.applySpeedToBalls();
    } else if (key === 'sticky') {
      this.effects.sticky = null;
      this.paddle.sticky = false;
      for (const ball of this.balls) {
        if (ball.stuck) {
          ball.release(ball.offset / Math.max(1, this.paddle.width / 2) * BALL.maxBounceAngle);
          this.launched = true;
        }
      }
    } else if (key === 'laser') {
      this.effects.laser = null;
      this.paddle.laser = false;
    }
    this.emitHud();
  }

  updateCombo(dt) {
    if (this.combo.timer <= 0) return;
    this.combo.timer -= dt;
    if (this.combo.timer <= 0) {
      this.combo.count = 0;
      this.combo.timer = 0;
      this.combo.multiplier = 1;
      this.emitHud();
    }
  }

  updateLasers(dt) {
    if (this.effects.laser && this.launched && this.balls.length > 0) {
      this.laserTimer -= dt;
      while (this.laserTimer <= 0) {
        this.fireLasers();
        this.laserTimer += LASER.interval;
      }
    }

    for (const laser of this.lasers) {
      if (!laser.alive) continue;
      laser.update(dt);
      if (!laser.alive) continue;

      let target = null;
      for (const brick of this.bricks) {
        if (!brick.alive) continue;
        if (rectsOverlap(laser.rect, brick.rect)) {
          if (!target || brick.y > target.y) target = brick;
        }
      }

      if (target) {
        laser.alive = false;
        this.particles.hit(laser.x, laser.top, target.type.glow, 0, -1);
        this.damageBrick(target, 1, 'laser');
      }
    }

    if (this.lasers.some((laser) => !laser.alive)) {
      this.lasers = this.lasers.filter((laser) => laser.alive);
    }
  }

  fireLasers() {
    const y = this.paddle.top - LASER.height / 2 - 4;
    const spread = this.paddle.width * LASER.offset;
    this.lasers.push(new Laser(this.paddle.x - spread, y));
    this.lasers.push(new Laser(this.paddle.x + spread, y));
    this.audio?.sfx('laser');
  }

  updateRespawn(dt) {
    if (this.respawnTimer <= 0) return;
    this.respawnTimer -= dt;
    if (this.respawnTimer <= 0 && this.state === 'playing' && this.lives > 0 && this.balls.length === 0) {
      this.respawnTimer = 0;
      const ball = this.spawnBall(0);
      ball.spawnGlow = 1;
      this.audio?.sfx('launch');
      this.emitHud();
    }
  }

  handleAllBallsLost() {
    if (this.state !== 'playing' || this.respawnTimer > 0) return;
    if (this.remainingDestructible() === 0) {
      this.beginLevelComplete();
      return;
    }

    this.lives -= 1;
    this.combo.count = 0;
    this.combo.timer = 0;
    this.combo.multiplier = 1;
    this.shake = Math.max(this.shake, 0.8);
    this.flash = 1;
    this.flashColor = '#ff456d';
    this.powerups = [];
    this.emitHud();

    if (this.lives <= 0) {
      this.beginGameOver();
      return;
    }

    this.respawnTimer = GAME.respawnDelay;
  }

  remainingDestructible() {
    let remaining = 0;
    for (const brick of this.bricks) {
      if (brick.alive && !brick.type.indestructible) remaining += 1;
    }
    return remaining;
  }

  beginLevelComplete() {
    if (this.state !== 'playing') return;
    this.state = 'clearing';
    this.stateTimer = 0;
    this.input.setEnabled(false);
    this.respawnTimer = 0;
    this.audio?.sfx('levelComplete');
    this.flash = 0.8;
    this.flashColor = '#7bf3ff';
    this.shake = Math.max(this.shake, 0.5);
    for (const ball of this.balls) {
      ball.vx = 0;
      ball.vy = 0;
    }
    this.particles.addRing(this.paddle.x, this.paddle.top, '#7bf3ff', 160, 3, 0.8);
    this.emitHud();
  }

  beginGameOver() {
    if (this.state !== 'playing') return;
    this.state = 'gameover';
    this.stateTimer = 0;
    this.input.setEnabled(false);
    this.audio?.sfx('gameOver');
    this.flash = 0.7;
    this.flashColor = '#ff456d';
    this.shake = Math.max(this.shake, 0.7);
    this.emitHud();
  }

  buildResult() {
    const time = Math.round(this.levelTime * 10) / 10;
    const evaluation = evaluateStars(
      { score: this.score, lives: this.lives, time },
      this.level.starTargets,
    );
    return {
      levelId: this.level.id,
      level: this.level,
      score: this.score,
      lives: this.lives,
      time,
      bricksDestroyed: this.bricksDestroyed,
      totalBricks: this.level.destructibleCount,
      stars: evaluation.stars,
      criteria: evaluation.criteria,
      bestScoreBefore: this.bestScore,
      isNewBest: this.score > this.bestScore,
      powerupCount: 0,
    };
  }

  buildGameOverResult() {
    return {
      levelId: this.level.id,
      level: this.level,
      score: this.score,
      lives: 0,
      time: Math.round(this.levelTime * 10) / 10,
      bricksDestroyed: this.bricksDestroyed,
      totalBricks: this.level.destructibleCount,
      bestScoreBefore: this.bestScore,
    };
  }

  emitHud() {
    this.callbacks.onHud?.({
      score: this.score,
      bestScore: Math.max(this.bestScore, this.score),
      lives: Math.max(0, this.lives),
      balls: this.balls.filter((ball) => ball.alive).length,
      combo: this.combo.count >= 4 ? this.combo.multiplier : null,
      comboTime: this.combo.timer,
      effects: EFFECT_KEYS
        .map((key) => this.effects[key])
        .filter(Boolean)
        .map((effect) => ({
          type: effect.type,
          remaining: Math.max(0, effect.time),
          duration: effect.duration,
        })),
    });
  }
}
