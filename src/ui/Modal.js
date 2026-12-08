import { createElement } from './dom.js';

export class ModalManager {
  constructor(root) {
    this.root = root;
    this.current = null;
  }

  confirm({ title, text, confirmLabel, cancelLabel, onConfirm, onCancel }) {
    this.close();

    const backdrop = createElement('div', 'modal-backdrop');
    const dialog = createElement('div', 'modal confirm-modal');
    dialog.setAttribute('role', 'alertdialog');
    dialog.setAttribute('aria-modal', 'true');

    const heading = createElement('h2', '', title);
    const body = createElement('p', '', text);

    const warning = createElement('div', 'confirm-warning');
    warning.textContent = '!';

    const actions = createElement('div', 'modal-actions modal-actions--row');
    const cancel = createElement('button', 'btn btn-ghost', cancelLabel);
    cancel.type = 'button';
    const confirm = createElement('button', 'btn btn-danger', confirmLabel);
    confirm.type = 'button';
    actions.append(cancel, confirm);

    dialog.append(warning, heading, body, actions);
    backdrop.append(dialog);
    this.root.append(backdrop);
    this.current = backdrop;

    requestAnimationFrame(() => {
      backdrop.classList.add('is-visible');
      cancel.focus({ preventScroll: true });
    });

    const close = (confirmed) => {
      this.close();
      if (confirmed) onConfirm?.();
      else onCancel?.();
    };

    cancel.addEventListener('click', () => close(false));
    confirm.addEventListener('click', () => close(true));
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) close(false);
    });
    this.escapeHandler = (event) => {
      if (event.code === 'Escape') {
        event.preventDefault();
        close(false);
      }
    };
    document.addEventListener('keydown', this.escapeHandler);
  }

  close() {
    if (this.escapeHandler) {
      document.removeEventListener('keydown', this.escapeHandler);
      this.escapeHandler = null;
    }
    if (this.current) {
      this.current.remove();
      this.current = null;
    }
  }
}