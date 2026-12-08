import { LEVELS } from '../config/levels.js';
import { createElement } from './dom.js';
import { createStar } from './Stars.js';

export class LevelSelect {
  constructor(root, { i18n, onPlay, onLocked }) {
    this.root = root;
    this.i18n = i18n;
    this.onPlay = onPlay;
    this.onLocked = onLocked;
    this.cards = new Map();
    this.build();
  }

  build() {
    this.root.replaceChildren();
    LEVELS.forEach((level, index) => {
      const card = createElement('article', 'level-card');
      card.dataset.level = String(level.id);
      card.style.setProperty('--accent-hue', String(level.hue));
      card.style.setProperty('--card-delay', `${index * 38}ms`);

      const top = createElement('div', 'level-card-top');
      const badge = createElement('span', 'level-badge', String(level.id).padStart(2, '0'));
      const status = createElement('span', 'level-status');
      top.append(badge, status);

      const title = createElement('h3', 'level-card-title');
      const meta = createElement('p', 'level-card-meta');
      const stars = createElement('div', 'level-card-stars');
      for (let starIndex = 0; starIndex < 3; starIndex += 1) {
        stars.append(createStar('sm'));
      }

      const footer = createElement('div', 'level-card-footer');
      const bestWrap = createElement('div', 'level-card-best');
      const bestLabel = createElement('span', '', this.i18n.t('campaign.best'));
      const bestValue = createElement('strong', '', '—');
      bestWrap.append(bestLabel, bestValue);

      const launch = createElement('button', 'btn btn-mini');
      launch.type = 'button';
      launch.textContent = this.i18n.t('campaign.launch');
      launch.addEventListener('click', () => this.handleCardAction(level));
      footer.append(bestWrap, launch);

      card.append(top, title, meta, stars, footer);
      card.addEventListener('click', (event) => {
        if (event.target instanceof HTMLButtonElement) return;
        this.handleCardAction(level);
      });
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          this.handleCardAction(level);
        }
      });
      card.tabIndex = 0;

      this.cards.set(level.id, {
        card,
        status,
        title,
        meta,
        stars: Array.from(stars.children),
        bestValue,
        launch,
        level,
      });
      this.root.append(card);
    });
  }

  handleCardAction(level) {
    if (!this.isUnlocked(level.id)) {
      this.onLocked?.(level.id);
      return;
    }
    this.onPlay?.(level.id);
  }

  isUnlocked(levelId) {
    return this.unlockedLevel >= levelId;
  }

  render(progress) {
    const unlockedLevel = progress.data?.unlockedLevel ?? progress.unlockedLevel ?? 1;
    this.unlockedLevel = unlockedLevel;
    const stats = progress.getStats();

    for (const [levelId, entry] of this.cards) {
      const record = progress.getLevel(levelId);
      const unlocked = levelId <= unlockedLevel;
      const { card } = entry;

      card.classList.toggle('is-locked', !unlocked);
      card.classList.toggle('is-unlocked', unlocked);
      card.classList.toggle('is-completed', record.completed);
      card.classList.toggle('is-perfect', record.stars === 3);
      card.tabIndex = unlocked ? 0 : -1;

      entry.status.textContent = unlocked
        ? (record.completed ? '✦' : '◦')
        : this.i18n.t('common.locked');
      entry.status.classList.toggle('is-locked', !unlocked);

      entry.title.textContent = `${this.i18n.t('common.sector')} ${String(levelId).padStart(2, '0')} · ${this.i18n.t(entry.level.nameKey)}`;
      entry.meta.textContent = unlocked
        ? this.i18n.t('campaign.levelLabel', { level: String(levelId).padStart(2, '0') })
        : this.i18n.t('campaign.lockedHint');

      entry.stars.forEach((star, index) => {
        star.classList.toggle('is-earned', index < record.stars);
      });

      entry.bestValue.textContent = record.bestScore > 0
        ? this.i18n.formatNumber(record.bestScore)
        : '—';

      entry.launch.disabled = !unlocked;
      entry.launch.textContent = unlocked
        ? this.i18n.t('campaign.launch')
        : this.i18n.t('common.locked');
    }

    this.root.dataset.unlocked = String(unlockedLevel);
    return stats;
  }

  updateTexts() {
    for (const entry of this.cards.values()) {
      const bestLabel = entry.card.querySelector('.level-card-best span');
      if (bestLabel) bestLabel.textContent = this.i18n.t('campaign.best');
    }
  }

  focusLevel(levelId) {
    this.cards.get(levelId)?.card.focus({ preventScroll: true });
  }
}