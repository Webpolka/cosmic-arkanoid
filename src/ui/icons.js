const POWERUP_ICONS = {
  expand: '<path d="M4 12h16M4 12l4-4M4 12l4 4M20 12l-4-4M20 12l-4 4" />',
  shrink: '<path d="M9 12h6M9 12l3-3M9 12l3 3M15 12l-3-3M15 12l-3 3" />',
  multiball: '<circle cx="12" cy="7" r="2.2" /><circle cx="7" cy="15" r="2.2" /><circle cx="17" cy="15" r="2.2" />',
  slow: '<circle cx="12" cy="12" r="7.5" /><path d="M12 7.5V12l3 2" />',
  fast: '<path d="M13 3L6 13h5l-1 8 8-11h-5l1-7z" />',
  sticky: '<path d="M12 4c3.5 4 5 6.4 5 9a5 5 0 0 1-10 0c0-2.6 1.5-5 5-9z" />',
  laser: '<path d="M6 19h12M12 19V7M8.5 10L12 6l3.5 4" />',
  life: '<path d="M12 20s-7-4.4-7-9.5A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7 3.5C19 15.6 12 20 12 20z" />',
  score: '<path d="M12 3l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.3 6.8 19l1-5.8L3.6 9.1l5.8-.8L12 3z" />',
};

export function powerupIcon(type) {
  const paths = POWERUP_ICONS[type] ?? POWERUP_ICONS.score;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
}