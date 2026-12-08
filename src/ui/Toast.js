import { createElement } from './dom.js';

const MAX_TOASTS = 3;

export class ToastManager {
  constructor(layer) {
    this.layer = layer;
  }

  show(message, options = {}) {
    if (!this.layer || !message) return;
    const { tone = 'info', duration = 2800 } = options;

    const toast = createElement('div', `toast toast--${tone}`);
    const dot = createElement('span', 'toast-dot');
    const text = createElement('span', 'toast-text', message);
    toast.append(dot, text);

    while (this.layer.children.length >= MAX_TOASTS) {
      this.layer.firstElementChild?.remove();
    }
    this.layer.append(toast);

    requestAnimationFrame(() => toast.classList.add('is-visible'));

    window.setTimeout(() => {
      toast.classList.remove('is-visible');
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 320);
    }, duration);
  }
}