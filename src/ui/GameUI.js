import { POWERUP_TYPES } from '../config/gameConfig.js';
import { TOTAL_LEVELS } from '../config/levels.js';
import { animateStars } from './Stars.js';
import { powerupIcon } from './icons.js';
import { $, setHidden } from './dom.js';

export class GameUI {
  constructor({ i18n, callbacks }) {
    this.i18n = i18n;
    this.callbacks = callbacks;
    this.root = $('#screen-game');
    this.level = null;
    this.lastLives = null;
    this.effectElements = new Map();
    this.nextAction = null;

    this.hudLevel = $('#hud-level', this.root);
    this.hudLevelName = $('#hud-level-name', this.root);
    this.hudScore = $('#hud-score', this.root);
    this.hudBest = $('#hud-best', this.root);
    this.hudLives = $('#hud-lives', this.root);
    this.hudBalls = $('#hud-balls', this.root);
    this.hudCombo = $('#hud-combo', this.root);
    this.hudEffects = $('#hud-effects', this.root);
    this.fullscreenButton = $('#btn-fullscreen', this.root);

    this.pauseOverlay = $('#pause-overlay', this.root);
    this.resultsOverlay = $('#results-overlay', this.root);
    this.gameOverOverlay = $('#gameover-overlay', this.root);

    this.resultsLevelLabel = $('#results-level-label', this.root);
    this.resultsScore = $('#results-score', this.root);
    this.resultsLives = $('#results-lives', this.root);
    this.resultsTime = $('#results-time', this.root);
    this.resultsBricks = $('#results-bricks', this.root);
    this.resultsBest = $('#results-best', this.root);
    this.resultsTarget = $('#results-target', this.root);
    this.resultsStars = $('#results-stars', this.root);
    this.resultsRecord = $('#results-record', this.root);
    this.resultsNext = $('#btn-next-level', this.root);

    this.gameOverLevel = $('#gameover-level', this.root);
    this.gameOverScore = $('#gameover-score', this.root);
    this.gameOverBest = $('#gameover-best', this.root);

    this.bindEvents();
  }

  bindEvents() {
    $('#btn-pause', this.root).addEventListener('click', () => this.callbacks.onPauseRequest?.());
    this.fullscreenButton?.addEventListener('click', () => this.toggleFullscreen());

    this.pauseOverlay.querySelector('[data-action="resume"]').addEventListener('click', () => {
      this.callbacks.onResume?.();
    });
    this.pauseOverlay.querySelector('[data-action="settings"]')?.addEventListener('click', () => {
      this.callbacks.onSettings?.();
    });
    this.pauseOverlay.querySelector('[data-action="restart"]').addEventListener('click', () => {
      this.callbacks.onRestart?.();
    });
    this.pauseOverlay.querySelector('[data-action="levels"]').addEventListener('click', () => {
      this.callbacks.onLevelSelect?.();
    });
    this.pauseOverlay.querySelector('[data-action="menu"]').addEventListener('click', () => {
      this.callbacks.onMainMenu?.();
    });

    this.resultsNext.addEventListener('click', () => this.nextAction?.());
    $('#btn-replay-level', this.root).addEventListener('click', () => this.callbacks.onReplay?.());
    $('#btn-results-levels', this.root).addEventListener('click', () => this.callbacks.onLevelSelect?.());

    $('#btn-retry-level', this.root).addEventListener('click', () => this.callbacks.onReplay?.());
    $('#btn-gameover-levels', this.root).addEventListener('click', () => this.callbacks.onLevelSelect?.());
    $('#btn-gameover-menu', this.root).addEventListener('click', () => this.callbacks.onMainMenu?.());

    this.onFullscreenChange = () => this.updateFullscreenState();
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    this.updateFullscreenState();

    this.onKeyDown = (event) => {
      if (event.code === 'Escape' && !this.pauseOverlay.hidden) {
        event.preventDefault();
        // Stop the same key event from reaching the game input, which is
        // re-enabled synchronously by resume and would pause the game again.
        event.stopPropagation();
        this.callbacks.onResume?.();
      }
    };
    document.addEventListener('keydown', this.onKeyDown);
  }

  setLevel(level, bestScore = 0) {
    this.level = level;
    this.bestScore = bestScore;
    this.lastLives = null;
    this.hudLevel.textContent = String(level.id).padStart(2, '0');
    this.hudLevelName.textContent = this.i18n.t(level.nameKey);
    this.hudBest.textContent = this.i18n.formatNumber(bestScore);
    this.hudScore.textContent = '0';
    this.hudBalls.textContent = '1';
    this.hudCombo.hidden = true;
    this.hudEffects.replaceChildren();
    this.effectElements.clear();
    this.renderLives(5);
    this.hideAll();
  }

  updateHud(snapshot) {
    this.hudScore.textContent = this.i18n.formatNumber(snapshot.score);
    this.hudBest.textContent = this.i18n.formatNumber(snapshot.bestScore);
    this.hudBalls.textContent = String(snapshot.balls);
    this.renderLives(snapshot.lives);
    this.renderCombo(snapshot.combo);
    this.renderEffects(snapshot.effects);
  }

  renderLives(lives) {
    if (lives === this.lastLives) return;
    this.lastLives = lives;
    this.hudLives.replaceChildren();
    for (let index = 0; index < lives; index += 1) {
      const pip = document.createElement('span');
      pip.className = 'life-pip';
      this.hudLives.append(pip);
    }
    this.hudLives.setAttribute(
      'aria-label',
      `${this.i18n.t('game.lives')}: ${lives}`,
    );
  }

  renderCombo(multiplier) {
    if (!multiplier || multiplier <= 1) {
      this.hudCombo.hidden = true;
      return;
    }
    this.hudCombo.hidden = false;
    this.hudCombo.textContent = `${this.i18n.t('game.combo')} ×${multiplier}`;
  }

  renderEffects(effects) {
    const active = new Set(effects.map((effect) => effect.type));

    for (const [type, element] of this.effectElements) {
      if (!active.has(type)) {
        element.remove();
        this.effectElements.delete(type);
      }
    }

    for (const effect of effects) {
      let element = this.effectElements.get(effect.type);
      if (!element) {
        element = document.createElement('div');
        element.className = 'hud-effect';
        element.style.setProperty('--effect-color', POWERUP_TYPES[effect.type]?.color ?? '#7ff4ff');
        element.innerHTML = `
          <span class="hud-effect-icon">${powerupIcon(effect.type)}</span>
          <span class="hud-effect-name"></span>
          <span class="hud-effect-time"></span>
          <span class="hud-effect-bar"><span class="hud-effect-fill"></span></span>
        `;
        element.querySelector('.hud-effect-name').textContent = this.i18n.t(`powerups.${effect.type}.name`);
        this.hudEffects.append(element);
        this.effectElements.set(effect.type, element);
      }

      const ratio = effect.duration > 0 ? Math.max(0, Math.min(1, effect.remaining / effect.duration)) : 0;
      element.querySelector('.hud-effect-time').textContent = `${Math.ceil(effect.remaining)}s`;
      element.querySelector('.hud-effect-fill').style.width = `${ratio * 100}%`;
    }
  }

  reveal(overlay) {
    setHidden(overlay, false);
    overlay.classList.add('is-visible');
  }

  hideOverlay(overlay) {
    overlay.classList.remove('is-visible');
    setHidden(overlay, true);
  }

  hideAll() {
    for (const overlay of [this.pauseOverlay, this.resultsOverlay, this.gameOverOverlay]) {
      this.hideOverlay(overlay);
    }
  }

  showPause(visible) {
    if (visible) {
      this.hideAll();
      this.reveal(this.pauseOverlay);
      requestAnimationFrame(() => {
        this.pauseOverlay.querySelector('[data-action="resume"]')?.focus({ preventScroll: true });
      });
    } else if (!this.pauseOverlay.hidden) {
      this.hideOverlay(this.pauseOverlay);
    }
  }

  showResults(result, meta = {}) {
    this.hideAll();
    const level = result.level;
    this.resultsLevelLabel.textContent =
      `${this.i18n.t('common.sector')} ${String(result.levelId).padStart(2, '0')} · ${this.i18n.t(level.nameKey)}`;
    this.resultsScore.textContent = this.i18n.formatNumber(result.score);
    this.resultsLives.textContent = String(result.lives);
    this.resultsTime.textContent = this.i18n.formatTime(result.time);
    this.resultsBricks.textContent = `${this.i18n.formatNumber(result.bricksDestroyed)} / ${this.i18n.formatNumber(result.totalBricks)}`;
    this.resultsBest.textContent = this.i18n.formatNumber(meta.bestScore ?? result.score);
    this.resultsTarget.textContent = this.i18n.t('results.target', {
      score: this.i18n.formatNumber(level.starTargets.three.score),
      lives: level.starTargets.three.lives,
      time: this.i18n.formatTime(level.starTargets.three.time),
    });

    if (meta.newBest) {
      this.resultsRecord.hidden = false;
      this.resultsRecord.textContent = this.i18n.t('results.newRecord');
    } else if (meta.newStars) {
      this.resultsRecord.hidden = false;
      this.resultsRecord.textContent = this.i18n.t('notifications.starsImproved');
    } else {
      this.resultsRecord.hidden = true;
    }

    const isLastLevel = result.levelId >= TOTAL_LEVELS;
    this.resultsNext.textContent = isLastLevel
      ? this.i18n.t('results.finishCampaign')
      : this.i18n.t('results.nextLevel');
    this.nextAction = isLastLevel
      ? this.callbacks.onFinishCampaign
      : this.callbacks.onNextLevel;

    this.reveal(this.resultsOverlay);
    animateStars(this.resultsStars, result.stars, meta.previousStars ?? 0);
    requestAnimationFrame(() => this.resultsNext.focus({ preventScroll: true }));
  }

  showGameOver(result, meta = {}) {
    this.hideAll();
    this.gameOverLevel.textContent =
      `${this.i18n.t('gameOver.level', { level: String(result.levelId).padStart(2, '0') })} · ${this.i18n.t(result.level.nameKey)}`;
    this.gameOverScore.textContent = this.i18n.formatNumber(result.score);
    this.gameOverBest.textContent = this.i18n.formatNumber(meta.bestScore ?? result.score);
    this.reveal(this.gameOverOverlay);
    requestAnimationFrame(() => {
      $('#btn-retry-level', this.root)?.focus({ preventScroll: true });
    });
  }

  toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch?.(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch?.(() => {});
    }
  }

  updateFullscreenState() {
    const isFullscreen = !!document.fullscreenElement;
    if (this.fullscreenButton) {
      this.fullscreenButton.setAttribute('aria-pressed', String(isFullscreen));
      this.fullscreenButton.querySelectorAll('svg').forEach((svg) => {
        const mode = svg.dataset.icon;
        svg.hidden = mode === 'enter' ? isFullscreen : !isFullscreen;
      });
    }
    const pauseButton = this.pauseOverlay?.querySelector('[data-action="fullscreen"]');
    if (pauseButton) {
      pauseButton.textContent = this.i18n.t(isFullscreen ? 'pause.exitFullscreen' : 'pause.fullscreen');
    }
  }

  destroy() {
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
  }
}