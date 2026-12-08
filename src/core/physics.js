import { BALL } from '../config/gameConfig.js';

export const clamp = (value, min, max) => (value < min ? min : value > max ? max : value);

export function length(x, y) {
  return Math.hypot(x, y);
}

export function normalizeToSpeed(velocity, speed) {
  const current = Math.hypot(velocity.vx, velocity.vy);
  if (current < 0.0001) {
    return { vx: 0, vy: -speed };
  }
  const scale = speed / current;
  return { vx: velocity.vx * scale, vy: velocity.vy * scale };
}

/**
 * Circle vs axis-aligned rectangle. Returns the outward normal and the depth
 * needed to separate the two shapes, or null when they do not overlap.
 */
export function circleRectCollision(circle, rect) {
  const insideX = circle.x >= rect.x && circle.x <= rect.x + rect.w;
  const insideY = circle.y >= rect.y && circle.y <= rect.y + rect.h;

  if (insideX && insideY) {
    const left = circle.x - rect.x;
    const right = rect.x + rect.w - circle.x;
    const top = circle.y - rect.y;
    const bottom = rect.y + rect.h - circle.y;
    const minimum = Math.min(left, right, top, bottom);

    if (minimum === left) return { nx: -1, ny: 0, penetration: left + circle.r };
    if (minimum === right) return { nx: 1, ny: 0, penetration: right + circle.r };
    if (minimum === top) return { nx: 0, ny: -1, penetration: top + circle.r };
    return { nx: 0, ny: 1, penetration: bottom + circle.r };
  }

  const nearestX = clamp(circle.x, rect.x, rect.x + rect.w);
  const nearestY = clamp(circle.y, rect.y, rect.y + rect.h);
  const dx = circle.x - nearestX;
  const dy = circle.y - nearestY;
  const distanceSq = dx * dx + dy * dy;

  if (distanceSq >= circle.r * circle.r) return null;

  const distance = Math.sqrt(distanceSq);
  if (distance < 0.0001) {
    return { nx: 0, ny: -1, penetration: circle.r };
  }

  return {
    nx: dx / distance,
    ny: dy / distance,
    penetration: circle.r - distance,
  };
}

export function reflectVelocity(body, nx, ny) {
  const dot = body.vx * nx + body.vy * ny;
  if (dot >= 0) return false;
  body.vx -= 2 * dot * nx;
  body.vy -= 2 * dot * ny;
  return true;
}

/**
 * The contact point on the paddle controls the return angle: centre is nearly
 * vertical, edges are steep. A tiny centre bias removes perfectly vertical
 * loops that can otherwise last forever.
 */
export function paddleBounce(ball, paddle) {
  const half = paddle.width / 2;
  let offset = clamp((ball.x - paddle.x) / half, -0.985, 0.985);

  if (Math.abs(offset) < 0.038) {
    const direction = ball.vx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(ball.vx);
    offset = direction * 0.038;
  }

  const speed = clamp(
    Math.hypot(ball.vx, ball.vy),
    BALL.minSpeed,
    BALL.maxSpeed,
  );
  const angle = offset * BALL.maxBounceAngle;
  const influence = clamp(paddle.vx * 0.09, -speed * 0.2, speed * 0.2);
  let vx = Math.sin(angle) * speed + influence;
  let vy = -Math.cos(angle) * speed;

  const normalized = normalizeToSpeed({ vx, vy }, speed);
  ball.vx = normalized.vx;
  ball.vy = normalized.vy;
  ball.speed = speed;
}

/**
 * Prevent the ball from settling into a horizontal or vertical loop that can
 * never resolve. Only activates near the limits, so normal trajectories are
 * never disturbed.
 */
export function enforcePlayableDirection(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 0.001) return;

  const minVy = speed * BALL.minVerticalRatio;
  const minVx = speed * BALL.minHorizontalRatio;
  let vx = ball.vx;
  let vy = ball.vy;
  let changed = false;

  if (Math.abs(vy) < minVy) {
    vy = (vy < 0 ? -1 : 1) * minVy;
    changed = true;
  }
  if (Math.abs(vx) < minVx) {
    vx = (vx < 0 ? -1 : 1) * minVx;
    if (vx === 0) vx = minVx;
    changed = true;
  }

  if (!changed) return;
  const normalized = normalizeToSpeed({ vx, vy }, speed);
  ball.vx = normalized.vx;
  ball.vy = normalized.vy;
}

export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
