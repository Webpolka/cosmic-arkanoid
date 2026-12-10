import { LEVELS, TOTAL_LEVELS } from '../config/levels.js';
import { I18n, SUPPORTED_LANGUAGES, resolveInitialLanguage } from '../i18n/I18n.js';
import { SettingsStore } from '../storage/SettingsStore.js';
import { ProgressStore } from '../storage/ProgressStore.js';
import { AudioManager } from '../audio/AudioManager.js';
import { Game } from '../core/Game.js';
import { SpaceBackground } from '../ui/Background.js';
import { ScreenManager } from '../ui/ScreenManager.js';
import { MenuView } from '../ui/MenuView.js';
import { LevelSelect } from '../ui/LevelSelect.js';
import { SettingsView } from '../ui/SettingsView.js';
import { GameUI } from '../ui/GameUI.js';
import { ModalManager } from '../ui/Modal.js';
import { ToastManager } from '../ui/Toast.js';
import { createStar } from '../ui/Stars.js';
import { $ } from '../ui/dom.js';

const FULLSCREEN_WELCOME_KEY = 'cosmicArkanoid.fullscreenWelcome.v1';

export class App {
  constructor() {
    this.settingsStore = new SettingsStore();
    this.progress = new ProgressStore();
    // Language is resolved before any UI renders: ?lang=ru|en wins over the
    // stored preference, English is the fallback for missing/invalid values.
    const initialLanguage = resolveInitialLanguage(
      typeof window !== 'undefined' ? window.location.search : '',
      this.settingsStore.get('language'),
    );
    if (initialLanguage !== this.settingsStore.get('language')) {
      this.settingsStore.set('language', initialLanguage);
    }
    this.i18n = new I18n(initialLanguage);
    this.audio = new AudioManager(this.settingsStore.getAll());

    this.background = new SpaceBackground($('#space-bg'));
    this.toast = new ToastManager($('#toast-layer'));
    this.modal = new ModalManager($('#modal-root'));

    this.screenManager = new ScreenManager(
      {
        menu: $('#screen-menu'),
        campaign: $('#screen-campaign'),
        settings: $('#screen-settings'),
        game: $('#screen-game'),
        complete: $('#screen-campaign-complete'),
      },
      { onChange: (name) => this.onScreenChange(name) },
    );

    this.menuView = new MenuView({
      i18n: this.i18n,
      progress: this.progress,
      onPlay: (levelId) => this.startLevel(levelId),
      onCampaign: () => this.showCampaign(),
      onSettings: () => this.showSettings(),
    });

    this.levelSelect = new LevelSelect($('#level-grid'), {
      i18n: this.i18n,
      onPlay: (levelId) => this.startLevel(levelId),
      onLocked: () => this.toast.show(this.i18n.t('campaign.lockedHint'), { tone: 'warning' }),
    });

    this.settingsOrigin = null;
    this.settingsView = new SettingsView({
      i18n: this.i18n,
      settingsStore: this.settingsStore,
      audio: this.audio,
      onReset: () => this.confirmReset(),
      onBack: () => this.handleSettingsBack(),
    });

    this.gameUI = new GameUI({
      i18n: this.i18n,
      callbacks: {
        onPauseRequest: () => this.game?.pause(),
        onResume: () => this.resumeGame(),
        onRestart: () => this.restartLevel(),
        onLevelSelect: () => this.showCampaign(),
        onMainMenu: () => this.showMenu(),
        onSettings: () => this.openSettingsDuringGame(),
        onReplay: () => this.restartLevel(),
        onNextLevel: () => this.goToNextLevel(),
        onFinishCampaign: () => this.finishCampaign(),
      },
    });

    this.currentLevelId = 1;
    this.game = null;
    this.audioUnlocked = false;
    this.bindEvents();
    this.updateLanguageSwitches();
  }

  init() {
    this.i18n.apply();
    this.menuView.render();
    this.renderCampaign();
    this.settingsView.sync();
    this.background.start();
    this.registerAudioGesture();
    this.updateLanguageSwitches();
    this.showFullscreenWelcomeIfNeeded();

    if (import.meta.env.DEV) {
      window.__COSMIC_ARKANOID__ = this;
    }
  }

  bindEvents() {
    $('#btn-campaign-back').addEventListener('click', () => this.showMenu());
    $('#btn-complete-levels').addEventListener('click', () => this.showCampaign());
    $('#btn-complete-menu').addEventListener('click', () => this.showMenu());

    document.querySelectorAll('[data-lang-switch]').forEach((group) => {
      group.querySelectorAll('[data-lang]').forEach((button) => {
        button.addEventListener('click', () => {
          this.setLanguage(button.dataset.lang);
        });
      });
    });

    document.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button, .level-card')) this.audio.sfx('ui');
    });
  }

  registerAudioGesture() {
    const unlock = () => {
      if (this.audioUnlocked) return;
      this.audioUnlocked = true;
      this.audio.unlock();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }

  onScreenChange(name) {
    this.audio.sfx('transition');
    if (name === 'menu') this.menuView.render();
    if (name === 'campaign') this.renderCampaign();
    if (name === 'settings') this.settingsView.sync();
    if (name === 'complete') this.renderComplete();
    this.updateLanguageSwitches();
  }

  showFullscreenWelcomeIfNeeded() {
    const overlay = $('#fullscreen-welcome');
    if (!overlay) return;
    let seen = false;
    try {
      seen = Boolean(window.sessionStorage.getItem(FULLSCREEN_WELCOME_KEY));
    } catch {
      seen = false;
    }
    if (seen || this.screenManager.current !== 'menu') return;

    overlay.hidden = false;
    overlay.classList.add('is-visible');
    const okButton = $('#btn-fullscreen-ok', overlay);
    okButton?.focus({ preventScroll: true });
    okButton?.addEventListener('click', () => {
      // Mark as seen first so a rejected/unsupported request can never loop.
      try {
        window.sessionStorage.setItem(FULLSCREEN_WELCOME_KEY, '1');
      } catch {
        // Storage may be unavailable; the game must continue regardless.
      }
      overlay.hidden = true;
      overlay.classList.remove('is-visible');
      try {
        const request = document.documentElement.requestFullscreen?.();
        request?.catch?.(() => {});
      } catch {
        // Fullscreen is optional: never block the game if it is unavailable.
      }
    }, { once: true });
  }

  setLanguage(language) {
    if (!SUPPORTED_LANGUAGES.includes(language)) return;
    if (!this.i18n.setLanguage(language)) return;
    this.settingsStore.set('language', language);
    // Keep ?lang= in sync without reloading the page.
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', language);
      window.history.replaceState(null, '', url);
    } catch {
      // History manipulation is a convenience only.
    }
    this.i18n.apply();
    this.levelSelect.updateTexts();
    this.levelSelect.render(this.progress);
    this.menuView.render();
    this.settingsView.sync();
    this.renderCampaignHeader();
    this.renderComplete();
    this.updateLanguageSwitches();
  }

  updateLanguageSwitches() {
    document.querySelectorAll('[data-lang]').forEach((button) => {
      const active = button.dataset.lang === this.i18n.language;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  showMenu() {
    this.destroyGame();
    this.settingsOrigin = null;
    this.screenManager.show('menu');
    this.menuView.render();
  }

  showCampaign() {
    this.destroyGame();
    this.settingsOrigin = null;
    this.screenManager.show('campaign');
    this.renderCampaign();
  }

  showSettings() {
    this.destroyGame();
    this.settingsOrigin = 'menu';
    this.screenManager.show('settings');
    this.settingsView.sync();
  }

  openSettingsDuringGame() {
    if (!this.game) return;
    if (!this.game.paused) this.game.pause();
    this.settingsOrigin = 'game';
    this.screenManager.show('settings');
    this.settingsView.sync();
  }

  handleSettingsBack() {
    if (this.settingsOrigin === 'game' && this.game) {
      this.settingsOrigin = null;
      this.screenManager.show('game');
      this.game.renderer?.resize?.();
      this.gameUI.showPause(true);
      return;
    }
    this.settingsOrigin = null;
    this.showMenu();
  }

  renderCampaign() {
    const stats = this.levelSelect.render(this.progress);
    this.renderCampaignHeader(stats);
    return stats;
  }

  renderCampaignHeader(stats = this.progress.getStats()) {
    $('#campaign-stars-total').textContent = this.i18n.t('campaign.totalStars', {
      stars: stats.totalStars,
      max: stats.maxStars,
    });
    $('#campaign-completion').textContent = this.i18n.t('campaign.completion', {
      percent: stats.percent,
    });
  }

  startLevel(levelId) {
    const id = Number(levelId);
    const level = LEVELS[id - 1];
    if (!level) return;
    if (!this.progress.isUnlocked(id)) {
      this.toast.show(this.i18n.t('campaign.lockedHint'), { tone: 'warning' });
      return;
    }

    this.audioUnlocked = true;
    this.audio.unlock();
    this.destroyGame();
    this.currentLevelId = id;
    const bestScore = this.progress.getBestScore(id);

    this.screenManager.show('game');
    this.gameUI.setLevel(level, bestScore);

    this.game = new Game({
      canvas: $('#game-canvas'),
      level,
      i18n: this.i18n,
      audio: this.audio,
      bestScore,
      callbacks: {
        onHud: (snapshot) => this.gameUI.updateHud(snapshot),
        onPauseChange: (paused) => this.gameUI.showPause(paused),
        onLevelComplete: (result) => this.handleLevelComplete(result),
        onGameOver: (result) => this.handleGameOver(result),
      },
    });
    this.game.start();
  }

  destroyGame() {
    if (!this.game) return;
    this.game.destroy();
    this.game = null;
    this.settingsOrigin = null;
    this.gameUI.hideAll();
  }

  resumeGame() {
    if (!this.game) return;
    this.game.resume();
  }

  restartLevel() {
    const levelId = this.currentLevelId;
    this.destroyGame();
    this.startLevel(levelId);
  }

  goToNextLevel() {
    const next = this.currentLevelId + 1;
    if (next <= TOTAL_LEVELS && this.progress.isUnlocked(next)) {
      this.startLevel(next);
    } else {
      this.showCampaign();
    }
  }

  finishCampaign() {
    this.destroyGame();
    this.screenManager.show('complete');
    this.renderComplete();
  }

  handleLevelComplete(result) {
    const record = this.progress.recordLevelResult({
      levelId: result.levelId,
      score: result.score,
      stars: result.stars,
      time: result.time,
      lives: result.lives,
      bricksDestroyed: result.bricksDestroyed,
    });

    this.menuView.render();
    this.renderCampaign();
    this.gameUI.showResults(result, {
      previousStars: record.previousStars,
      newStars: record.newStars,
      newBest: record.newBest,
      bestScore: record.bestScore,
      campaignCompleted: record.campaignCompleted,
    });

    if (record.unlockedNew) {
      window.setTimeout(() => {
        this.toast.show(
          this.i18n.t('notifications.levelUnlocked', {
            level: String(record.unlockedLevel).padStart(2, '0'),
          }),
          { tone: 'success', duration: 3400 },
        );
      }, 1000);
    }
  }

  handleGameOver(result) {
    this.progress.recordAttempt({
      levelId: result.levelId,
      score: result.score,
      bricksDestroyed: result.bricksDestroyed,
    });
    const bestScore = this.progress.getBestScore(result.levelId);
    this.menuView.render();
    this.renderCampaign();
    this.gameUI.showGameOver(result, { bestScore });
  }

  renderComplete() {
    const stats = this.progress.getStats();
    $('#complete-star-count').textContent = `${stats.totalStars} / ${stats.maxStars}`;
    $('#complete-levels').textContent = `${stats.completedCount} / ${TOTAL_LEVELS}`;
    $('#complete-best').textContent = this.i18n.formatNumber(stats.bestOverallScore);

    const container = $('#complete-stars');
    container.replaceChildren();
    for (let index = 0; index < stats.maxStars; index += 1) {
      const star = createStar('xs');
      star.classList.add('star-glass');
      if (index < stats.totalStars) star.classList.add('is-earned');
      container.append(star);
    }
  }

  confirmReset() {
    this.modal.confirm({
      title: this.i18n.t('settings.resetTitle'),
      text: this.i18n.t('settings.resetText'),
      confirmLabel: this.i18n.t('settings.resetConfirm'),
      cancelLabel: this.i18n.t('settings.resetCancel'),
      onConfirm: () => {
        this.progress.reset();
        this.menuView.render();
        this.renderCampaign();
        this.settingsView.sync();
        this.toast.show(this.i18n.t('settings.resetDone'), { tone: 'success' });
        this.audio.sfx('ui');
      },
    });
  }
}