const STAR_PATH = 'M12 2.6l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.4l-5.8 3.06 1.11-6.46-4.7-4.58 6.49-.94L12 2.6z';

export function createStar(size = 'md') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', `star star--${size}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', STAR_PATH);
  svg.append(path);
  return svg;
}

export function renderStars(container, earned, total = 3) {
  if (!container) return;
  container.replaceChildren();
  for (let index = 0; index < total; index += 1) {
    const star = createStar();
    star.classList.add('star-glass');
    if (index < earned) star.classList.add('is-earned');
    container.append(star);
  }
}

/**
 * Lights up earned stars one after another. If the rating improved, previously
 * lit stars are shown first so the extra ones pop visibly.
 */
export function animateStars(container, earned, previousStars = 0) {
  if (!container) return Promise.resolve();
  const players = Array.from(container.querySelectorAll('.star'));
  players.forEach((star) => {
    star.classList.add('star-glass');
    star.classList.remove('is-earned', 'just-earned');
  });

  const base = Math.min(earned, Math.max(0, previousStars));
  for (let index = 0; index < base; index += 1) players[index]?.classList.add('is-earned');

  const additions = [];
  for (let index = base; index < earned; index += 1) additions.push(index);

  if (!additions.length) return Promise.resolve();

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    additions.forEach((index) => players[index]?.classList.add('is-earned'));
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    additions.forEach((index, order) => {
      window.setTimeout(() => {
        const star = players[index];
        if (!star) return;
        star.classList.add('is-earned', 'just-earned');
        if (order === additions.length - 1) {
          window.setTimeout(resolve, 360);
        }
      }, 280 + order * 320);
    });
  });
}