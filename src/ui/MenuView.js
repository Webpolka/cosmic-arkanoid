import { $ } from './dom.js';
import { TOTAL_LEVELS } from '../config/levels.js';

export class MenuView {
  constructor({ i18n, progress, onPlay, onCampaign, onSettings }) {
    this.i18n = i18n;
    this.progress = progress;
    this.onPlay = onPlay;
    this.onCampaign = onCampaign;
    this.onSettings = onSettings;

    this.root = $('#screen-menu');
    this.playButton = $('#btn-play', this.root);
    this.playHint = $('#menu-play-hint', this.root);
    this.best = $('#menu-best', this.root);
    this.progressBar = $('#menu-progress-bar', this.root);
    this.progressPercent = $('#menu-progress-percent', this.root);
    this.levels = $('#menu-levels', this.root);
    this.stars = $('#menu-stars', this.root);
    this.completedLabel = $('#menu-completed-label', this.root);
    this.starsTotal = $('#menu-stars-total', this.root);
    this.status = $('#menu-status', this.root);

    this.playButton.addEventListener('click', () => {
      const stats = this.progress.getStats();
      this.onPlay?.(stats.nextLevel);
    });
    $('#btn-campaign', this.root).addEventListener('click', () => this.onCampaign?.());
    $('#btn-settings', this.root).addEventListener('click', () => this.onSettings?.());
  }

  render() {
    const stats = this.progress.getStats();
    this.best.textContent = this.i18n.formatNumber(stats.bestOverallScore);
    this.progressBar.style.width = `${stats.percent}%`;
    this.progressPercent.textContent = `${stats.percent}%`;
    this.levels.textContent = this.i18n.t('menu.levelsCompleted', {
      done: stats.completedCount,
      total: TOTAL_LEVELS,
    });
    this.stars.textContent = this.i18n.t('menu.starsCollected', {
      stars: stats.totalStars,
      max: stats.maxStars,
    });
    this.completedLabel.textContent = `${stats.completedCount} / ${TOTAL_LEVELS}`;
    this.starsTotal.textContent = `${stats.totalStars} / ${stats.maxStars}`;

    this.playHint.textContent = stats.campaignCompleted
      ? this.i18n.t('menu.playComplete')
      : this.i18n.t('menu.playHint', { level: String(stats.nextLevel).padStart(2, '0') });

    this.status.textContent = stats.campaignCompleted
      ? this.i18n.t('menu.statusComplete')
      : this.i18n.t('menu.statusInProgress', { level: String(stats.nextLevel).padStart(2, '0') });
    this.status.classList.toggle('is-complete', stats.campaignCompleted);
  }
}