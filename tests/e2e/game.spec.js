import { expect, test } from '@playwright/test';

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    // External soundtrack availability must never fail the game or the test.
    if (text.includes('jsdelivr.net') || text.includes('track-') || text.includes('Failed to load resource')) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

async function dismissFullscreenWelcome(page) {
  const welcome = page.locator('#fullscreen-welcome');
  // The welcome overlay is shown by App.init() shortly after load, so an
  // immediate isVisible() check can race it. Wait briefly for it to appear.
  const shown = await page
    .waitForFunction(
      () => {
        const el = document.querySelector('#fullscreen-welcome');
        return Boolean(el && !el.hidden);
      },
      null,
      { timeout: 3000 },
    )
    .then(() => true)
    .catch(() => false);
  if (shown) {
    await page.locator('#btn-fullscreen-ok').click();
    await expect(welcome).toBeHidden();
  }
}

async function startFirstLevel(page) {
  await dismissFullscreenWelcome(page);
  await page.locator('#btn-play').click();
  await expect(page.locator('#screen-game')).toBeVisible();
  await expect(page.locator('#game-canvas')).toBeVisible();
}

test.describe('menu, language and campaign map', () => {
  test('fullscreen welcome uses sessionStorage and requests fullscreen on OK', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await expect(page.locator('#fullscreen-welcome')).toBeVisible();
    await expect(page.locator('#fullscreen-welcome-title')).toHaveText('FULLSCREEN MODE');

    await page.locator('#btn-fullscreen-ok').click();
    await expect(page.locator('#fullscreen-welcome')).toBeHidden();
    const seen = await page.evaluate(() => sessionStorage.getItem('cosmicArkanoid.fullscreenWelcome.v1'));
    expect(seen).toBeTruthy();

    await page.reload();
    await expect(page.locator('#fullscreen-welcome')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('honours ?lang=ru on load and the Go to Universe link only in the menu', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/?lang=ru');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.locator('#btn-play .btn-hero-main')).toHaveText('Начать игру');
    const universe = page.locator('#btn-universe');
    await expect(universe).toBeVisible();
    await expect(universe).toHaveAttribute('href', 'https://webpolka.github.io/cosmic-games/');
    await expect(universe).toContainText('Во Вселенную');
    await dismissFullscreenWelcome(page);
    await page.locator('#btn-play').click();
    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#btn-universe')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('switches languages live and shows locked sectors', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');

    await expect(page.locator('#btn-play .btn-hero-main')).toHaveText('Start Game');
    await dismissFullscreenWelcome(page);
    await page.locator('#screen-menu [data-lang-switch] button[data-lang="ru"]').click();
    await expect(page.locator('#btn-play .btn-hero-main')).toHaveText('Начать игру');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');

    const storedLanguage = await page.evaluate(() => JSON.parse(localStorage.getItem('cosmicArkanoid.settings.v1')).language);
    expect(storedLanguage).toBe('ru');

    await page.locator('#btn-settings').click();
    await expect(page.locator('#screen-settings h1')).toHaveText('Настройки');
    await page.locator('#screen-settings .language-card[data-lang="en"]').click();
    await expect(page.locator('#screen-settings h1')).toHaveText('Settings');
    await page.locator('#btn-settings-back').click();

    await page.locator('#btn-campaign').click();
    await expect(page.locator('#screen-campaign')).toBeVisible();
    await expect(page.locator('article.level-card')).toHaveCount(20);
    await expect(page.locator('article.level-card[data-level="1"]')).toHaveClass(/is-unlocked/);
    await expect(page.locator('article.level-card[data-level="2"]')).toHaveClass(/is-locked/);

    await page.locator('article.level-card[data-level="2"]').click();
    await expect(page.locator('.toast')).toContainText('Complete the previous sector');
    await page.locator('#btn-campaign-back').click();
    await expect(page.locator('#screen-menu')).toBeVisible();

    expect(errors).toEqual([]);
  });
});

test.describe('gameplay', () => {
  test('paddle tracks the mouse precisely and keyboard movement has no inertia', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await startFirstLevel(page);
    await page.waitForTimeout(250);

    const canvas = page.locator('#game-canvas');
    let box = await canvas.boundingBox();
    const worldWidth = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.renderer.width);
    const cy = () => box.y + box.height * 0.7;
    let cursorX = box.x + box.width * 0.5;

    const resetBaseline = async () => {
      await page.evaluate(({ cx }) => {
        const game = window.__COSMIC_ARKANOID__.game;
        game.paddle.x = 480;
        game.input.pointerActive = true;
        game.input.lastClientX = cx;
        game.input.pointerDeltaX = 0;
        game.input.pointerDelta = 0;
        game.input.mouseDeltaX = 0;
        game.input.mouseDelta = 0;
        game.input.deltaX = 0;
      }, { cx: cursorX });
    };

    const moveByWorld = async (dxWorld) => {
      const currentX = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x);
      const targetX = currentX + dxWorld;
      const dxCss = (dxWorld / worldWidth) * box.width;
      cursorX += dxCss;
      await page.mouse.move(cursorX, cy());
      await page.waitForTimeout(80);
      const x = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x);
      expect(Math.abs(x - targetX)).toBeLessThan(2);
      return x;
    };

    await page.mouse.move(cursorX, cy());
    await page.waitForTimeout(80);
    await resetBaseline();

    // Relative movement: the paddle follows horizontal mouse deltas.
    await moveByWorld(120 - 480);
    await moveByWorld(840 - (await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x)));
    await moveByWorld(100 - (await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x)));
    await moveByWorld(800 - (await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x)));

    // The cursor may leave the playfield: the paddle must clamp at the border.
    cursorX = box.x + box.width * 0.5;
    await page.mouse.move(cursorX, cy());
    await page.waitForTimeout(80);
    await page.evaluate(({ cx }) => {
      const game = window.__COSMIC_ARKANOID__.game;
      game.paddle.x = 480;
      game.input.pointerActive = true;
      game.input.lastClientX = cx;
      game.input.pointerDeltaX = 0;
      game.input.pointerDelta = 0;
      game.input.mouseDeltaX = 0;
      game.input.mouseDelta = 0;
      game.input.deltaX = 0;
    }, { cx: cursorX });
    await page.mouse.move(box.x - 200, cy());
    await page.waitForTimeout(80);
    let edge = await page.evaluate(() => {
      const paddle = window.__COSMIC_ARKANOID__.game.paddle;
      return { left: paddle.left, right: paddle.right };
    });
    expect(edge.left).toBeGreaterThanOrEqual(6);

    cursorX = box.x + box.width * 0.5;
    await page.mouse.move(cursorX, cy());
    await page.waitForTimeout(80);
    await page.evaluate(({ cx }) => {
      const game = window.__COSMIC_ARKANOID__.game;
      game.paddle.x = 480;
      game.input.pointerActive = true;
      game.input.lastClientX = cx;
      game.input.pointerDeltaX = 0;
      game.input.pointerDelta = 0;
      game.input.mouseDeltaX = 0;
      game.input.mouseDelta = 0;
      game.input.deltaX = 0;
    }, { cx: cursorX });
    await page.mouse.move(box.x + box.width + 200, cy());
    await page.waitForTimeout(80);
    edge = await page.evaluate(() => {
      const paddle = window.__COSMIC_ARKANOID__.game.paddle;
      return { left: paddle.left, right: paddle.right };
    });
    expect(edge.right).toBeLessThanOrEqual(worldWidth - 6);

    // Keyboard stops immediately on release: no inertia or residual movement.
    cursorX = box.x + box.width * 0.5;
    await page.mouse.move(cursorX, cy());
    await page.waitForTimeout(80);
    await page.evaluate(({ cx }) => {
      const game = window.__COSMIC_ARKANOID__.game;
      game.paddle.x = 480;
      game.input.pointerActive = true;
      game.input.lastClientX = cx;
      game.input.pointerDeltaX = 0;
      game.input.pointerDelta = 0;
      game.input.mouseDeltaX = 0;
      game.input.mouseDelta = 0;
      game.input.deltaX = 0;
    }, { cx: cursorX });
    await moveByWorld(480 - (await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x)));
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(120);
    await page.keyboard.up('ArrowLeft');
    const releasedAt = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x);
    await page.waitForTimeout(220);
    const afterRelease = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x);
    expect(Math.abs(afterRelease - releasedAt)).toBeLessThan(2);

    // Re-engage the mouse after the keyboard test: a real pointermove is needed.
    await moveByWorld(520 - (await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x)));
    await moveByWorld(480 - (await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x)));
    await page.keyboard.down('ArrowLeft');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(160);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('ArrowRight');
    const afterOpposite = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x);
    expect(Math.abs(afterOpposite - 480)).toBeLessThan(2);

    // Keyboard and mouse can be alternated without a stuck state.
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(100);
    await page.keyboard.up('KeyA');
    await moveByWorld(700 - (await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x)));
    const switchedX = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x);
    expect(Math.abs(switchedX - 700)).toBeLessThan(2);

    // Coordinates stay correct after a window resize.
    await page.setViewportSize({ width: 1024, height: 740 });
    await page.waitForTimeout(150);
    box = await canvas.boundingBox();
    cursorX = box.x + box.width * 0.5;
    await page.mouse.move(cursorX, cy());
    await page.waitForTimeout(80);
    await page.evaluate(({ cx }) => {
      const game = window.__COSMIC_ARKANOID__.game;
      game.paddle.x = 480;
      game.input.pointerActive = true;
      game.input.lastClientX = cx;
      game.input.pointerDeltaX = 0;
      game.input.pointerDelta = 0;
      game.input.mouseDeltaX = 0;
      game.input.mouseDelta = 0;
      game.input.deltaX = 0;
    }, { cx: cursorX });
    await moveByWorld(240 - (await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x)));
    const resizedX = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.paddle.x);
    expect(Math.abs(resizedX - 240)).toBeLessThan(2);

    expect(errors).toEqual([]);
  });

  test('launches, pauses without timers, and completes a sector with three stars', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await startFirstLevel(page);

    await expect(page.locator('#hud-level')).toHaveText('01');
    await expect(page.locator('#hud-lives .life-pip')).toHaveCount(5);

    await page.keyboard.press('Space');
    await page.waitForTimeout(450);
    const launched = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.launched);
    expect(launched).toBe(true);

    await page.keyboard.press('Escape');
    await expect(page.locator('#pause-overlay')).toBeVisible();
    const pausedTime = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.levelTime);
    await page.waitForTimeout(650);
    const stillPausedTime = await page.evaluate(() => window.__COSMIC_ARKANOID__.game.levelTime);
    expect(stillPausedTime).toBeCloseTo(pausedTime, 5);

    await page.keyboard.press('Escape');
    await expect(page.locator('#pause-overlay')).toBeHidden();
    await page.waitForTimeout(250);
    const resumed = await page.evaluate(() => !window.__COSMIC_ARKANOID__.game.paused);
    expect(resumed).toBe(true);

    await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      game.score = 5000;
      game.lives = 5;
      game.levelTime = 30;
      game.bricksDestroyed = game.level.destructibleCount;
      for (const brick of game.bricks) {
        if (!brick.type.indestructible) brick.alive = false;
      }
      game.beginLevelComplete();
    });

    await expect(page.locator('#results-overlay')).toBeVisible();
    await expect(page.locator('#results-stars .star.is-earned')).toHaveCount(3);
    await expect(page.locator('#results-score')).toContainText('5,000');
    await expect(page.locator('#results-bricks')).toContainText('25');
    await expect(page.locator('#btn-next-level')).toHaveText('Next Level');

    const saved = await page.evaluate(() => {
      const app = window.__COSMIC_ARKANOID__;
      return {
        level: app.progress.getLevel(1),
        unlocked: app.progress.data.unlockedLevel,
        stored: JSON.parse(localStorage.getItem('cosmicArkanoid.progress.v1')),
      };
    });
    expect(saved.level.stars).toBe(3);
    expect(saved.level.bestScore).toBe(5000);
    expect(saved.unlocked).toBe(2);
    expect(saved.stored.levels[1].stars).toBe(3);

    await page.locator('#btn-results-levels').click();
    await expect(page.locator('#screen-campaign')).toBeVisible();
    await expect(page.locator('article.level-card[data-level="2"]')).toHaveClass(/is-unlocked/);
    await expect(page.locator('article.level-card[data-level="1"] .star.is-earned')).toHaveCount(3);

    expect(errors).toEqual([]);
  });

  test('applies every power-up correctly and updates the HUD', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await startFirstLevel(page);
    await page.waitForFunction(() => window.__COSMIC_ARKANOID__.game?.balls[0]?.stuck === true);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__COSMIC_ARKANOID__.game?.launched === true);
    await page.waitForTimeout(150);

    // Hold the ball on the paddle so a long power-up sequence cannot cost lives.
    await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      for (const ball of game.balls) {
        ball.stuck = true;
        ball.offset = 0;
        ball.vx = 0;
        ball.vy = 0;
      }
    });

    const catchPowerup = async (type) => {
      await page.evaluate(async (powerupType) => {
        const { PowerUp } = await import('/src/core/entities/PowerUp.js');
        const game = window.__COSMIC_ARKANOID__.game;
        game.powerups.push(new PowerUp(powerupType, game.paddle.x, game.paddle.top - 1));
      }, type);
      await page.waitForTimeout(240);
      return page.evaluate(() => {
        const game = window.__COSMIC_ARKANOID__.game;
        return {
          size: game.effects.size?.type ?? null,
          speed: game.effects.speed?.type ?? null,
          sticky: game.effects.sticky?.type ?? null,
          laser: game.effects.laser?.type ?? null,
          paddleWidthTarget: game.paddle.targetWidth,
          paddleSticky: game.paddle.sticky,
          paddleLaser: game.paddle.laser,
          balls: game.balls.length,
          lives: game.lives,
          score: game.score,
          lasers: game.lasers.length,
        };
      });
    };

    let state = await catchPowerup('expand');
    expect(state.size).toBe('expand');
    expect(state.paddleWidthTarget).toBe(198);
    await expect(page.locator('#hud-effects .hud-effect')).toHaveCount(1);

    state = await catchPowerup('shrink');
    expect(state.size).toBe('shrink');
    expect(state.paddleWidthTarget).toBe(86);

    state = await catchPowerup('slow');
    expect(state.speed).toBe('slow');

    state = await catchPowerup('fast');
    expect(state.speed).toBe('fast');

    state = await catchPowerup('sticky');
    expect(state.sticky).toBe('sticky');
    expect(state.paddleSticky).toBe(true);

    state = await catchPowerup('laser');
    expect(state.laser).toBe('laser');
    expect(state.paddleLaser).toBe(true);

    await page.evaluate(() => { window.__COSMIC_ARKANOID__.game.lives = 3; });
    state = await catchPowerup('life');
    expect(state.lives).toBeGreaterThanOrEqual(4);

    const scoreBefore = state.score;
    state = await catchPowerup('score');
    expect(state.score).toBeGreaterThanOrEqual(scoreBefore + 420);

    state = await catchPowerup('multiball');
    expect(state.balls).toBeGreaterThanOrEqual(3);
    const effectCount = await page.locator('#hud-effects .hud-effect').count();
    expect(effectCount).toBeGreaterThan(0);

    expect(errors).toEqual([]);
  });

  test('multi-ball only costs a life when every ball is gone', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await startFirstLevel(page);
    await page.waitForFunction(() => window.__COSMIC_ARKANOID__.game?.balls[0]?.stuck === true);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__COSMIC_ARKANOID__.game?.launched === true);
    await page.waitForTimeout(150);

    await page.evaluate(async () => {
      const { PowerUp } = await import('/src/core/entities/PowerUp.js');
      const game = window.__COSMIC_ARKANOID__.game;
      game.balls[0].x = 480;
      game.balls[0].y = 360;
      game.balls[0].vx = 0;
      game.balls[0].vy = -200;
      game.powerups.push(new PowerUp('multiball', game.paddle.x, game.paddle.top - 1));
    });
    await page.waitForFunction(
      () => window.__COSMIC_ARKANOID__.game.balls.length === 3,
      undefined,
      { timeout: 5000 },
    );

    let state = await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      return { balls: game.balls.length, lives: game.lives };
    });
    expect(state.balls).toBe(3);
    const startingLives = state.lives;

    await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      game.balls[0].y = 760;
      game.balls[0].x = 480;
    });
    await page.waitForFunction(
      () => window.__COSMIC_ARKANOID__.game.balls.length === 2,
      undefined,
      { timeout: 5000 },
    );
    state = await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      return { balls: game.balls.length, lives: game.lives };
    });
    expect(state.balls).toBe(2);
    expect(state.lives).toBe(startingLives);

    await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      for (const ball of game.balls) {
        ball.y = 760;
        ball.x = 480;
      }
    });
    await page.waitForFunction(
      () => window.__COSMIC_ARKANOID__.game.balls.length === 0,
      undefined,
      { timeout: 5000 },
    );
    state = await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      return { balls: game.balls.length, lives: game.lives, respawnTimer: game.respawnTimer };
    });
    expect(state.balls).toBe(0);
    expect(state.lives).toBe(startingLives - 1);
    expect(state.respawnTimer).toBeGreaterThan(0);

    await page.waitForFunction(
      () => window.__COSMIC_ARKANOID__.game.balls.length === 1,
      undefined,
      { timeout: 8000 },
    );
    state = await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      return { balls: game.balls.length, stuck: game.balls[0]?.stuck ?? null, lives: game.lives };
    });
    expect(state.balls).toBe(1);
    expect(state.stuck).toBe(true);
    expect(state.lives).toBe(startingLives - 1);

    expect(errors).toEqual([]);
  });

  test('finishes the campaign and shows the completion screen', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/');
    await dismissFullscreenWelcome(page);

    await page.evaluate(() => {
      const app = window.__COSMIC_ARKANOID__;
      for (let id = 1; id <= 19; id += 1) {
        app.progress.recordLevelResult({
          levelId: id,
          score: 3000 + id,
          stars: 3,
          time: 40,
          lives: 5,
          bricksDestroyed: 10,
        });
      }
      app.startLevel(20);
    });

    await expect(page.locator('#screen-game')).toBeVisible();
    await expect(page.locator('#hud-level')).toHaveText('20');
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);

    await page.evaluate(() => {
      const game = window.__COSMIC_ARKANOID__.game;
      game.score = 23000;
      game.lives = 5;
      game.levelTime = 100;
      game.bricksDestroyed = game.level.destructibleCount;
      for (const brick of game.bricks) {
        if (!brick.type.indestructible) brick.alive = false;
      }
      game.beginLevelComplete();
    });

    await expect(page.locator('#results-overlay')).toBeVisible();
    await expect(page.locator('#btn-next-level')).toHaveText('Finish Campaign');
    await expect(page.locator('#results-stars .star.is-earned')).toHaveCount(3);
    await page.locator('#btn-next-level').click();

    await expect(page.locator('#screen-campaign-complete')).toBeVisible();
    await expect(page.locator('#complete-star-count')).toHaveText('60 / 60');
    await expect(page.locator('#complete-levels')).toHaveText('20 / 20');
    await expect(page.locator('#complete-stars .star.is-earned')).toHaveCount(60);

    const completed = await page.evaluate(() => window.__COSMIC_ARKANOID__.progress.getStats().campaignCompleted);
    expect(completed).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe('mobile stub and volume defaults', () => {
  test('shows the desktop-only stub at 768px without a language switch', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto('/?lang=en');
    await expect(page.locator('#mobile-gate')).toBeVisible();
    await expect(page.locator('#app')).toBeHidden();
    await expect(page.locator('.mobile-badge')).toHaveText('Desktop Only');
    await expect(page.locator('#mobile-universe')).toBeVisible();
    await expect(page.locator('#mobile-universe')).toContainText('Go to Universe');
    await expect(page.locator('#mobile-gate [data-lang-switch]')).toHaveCount(0);

    const gateWidth = await page.evaluate(() => document.querySelector('#mobile-gate').scrollWidth);
    expect(gateWidth).toBeGreaterThanOrEqual(320);
  });

  test('defaults to Music 25% / SFX 50% and keeps user volumes after reload', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#fullscreen-welcome')).toBeVisible();
    await dismissFullscreenWelcome(page);
    await page.locator('#btn-settings').click();
    await expect(page.locator('#settings-music-value')).toHaveText('25%');
    await expect(page.locator('#settings-sfx-value')).toHaveText('50%');

    await page.evaluate(() => {
      window.__COSMIC_ARKANOID__.settingsStore.update({ musicVolume: 0.4, sfxVolume: 0.7 });
    });
    await page.reload();
    await page.locator('#btn-settings').click();
    await expect(page.locator('#settings-music-value')).toHaveText('40%');
    await expect(page.locator('#settings-sfx-value')).toHaveText('70%');
  });
});
