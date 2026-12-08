import { KEY_BINDINGS, WORLD } from '../config/gameConfig.js';

const GAME_KEYS = new Set([
  ...KEY_BINDINGS.left,
  ...KEY_BINDINGS.right,
  ...KEY_BINDINGS.launch,
  ...KEY_BINDINGS.pause,
]);

export class GameInput {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.keys = new Set();
    this.pointerActive = false;
    this.pointerX = null;
    this.pointerDeltaX = 0;
    this.pointerDelta = 0;
    this.mouseDeltaX = 0;
    this.mouseDelta = 0;
    this.deltaX = 0;
    this.lastClientX = null;
    this.enabled = true;
    this.connected = false;

    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);
    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerDown = this.handlePointerDown.bind(this);
    this.onPointerLeave = this.handlePointerLeave.bind(this);
    this.onBlur = this.handleBlur.bind(this);
  }

  get axis() {
    let axis = 0;
    if (KEY_BINDINGS.left.some((code) => this.keys.has(code))) axis -= 1;
    if (KEY_BINDINGS.right.some((code) => this.keys.has(code))) axis += 1;
    return axis;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.pointerActive = false;
      this.pointerDeltaX = 0;
      this.pointerDelta = 0;
      this.mouseDeltaX = 0;
      this.mouseDelta = 0;
      this.deltaX = 0;
      this.lastClientX = null;
    }
  }

  connect() {
    if (this.connected) return;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerdown', this.onPointerDown);
    this.connected = true;
  }

  disconnect() {
    if (!this.connected) return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerdown', this.onPointerDown);
    this.connected = false;
  }

  handleKeyDown(event) {
    if (!this.enabled) return;
    const code = event.code;

    if (KEY_BINDINGS.pause.includes(code)) {
      if (event.repeat) return;
      event.preventDefault();
      this.handlers.onPause?.();
      return;
    }

    if (KEY_BINDINGS.launch.includes(code)) {
      event.preventDefault();
      if (event.repeat) return;
      this.handlers.onLaunch?.();
      return;
    }

    if (KEY_BINDINGS.left.includes(code) || KEY_BINDINGS.right.includes(code)) {
      event.preventDefault();
      this.keys.add(code);
      this.pointerActive = false;
      this.pointerDeltaX = 0;
      this.pointerDelta = 0;
      this.mouseDeltaX = 0;
      this.mouseDelta = 0;
      this.deltaX = 0;
      this.lastClientX = null;
    }
  }

  handleKeyUp(event) {
    this.keys.delete(event.code);
  }

  handlePointerMove(event) {
    if (!this.enabled) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width) return;

    const scale = WORLD.width / rect.width;
    let delta = 0;
    if (typeof event?.movementX === 'number') {
      delta = event.movementX * scale;
    } else if (typeof event?.clientX === 'number' && this.lastClientX !== null) {
      delta = (event.clientX - this.lastClientX) * scale;
    }

    if (typeof event?.clientX === 'number') {
      this.lastClientX = event.clientX;
      this.pointerX = ((event.clientX - rect.left) / rect.width) * WORLD.width;
    }

    this.pointerDeltaX += delta;
    this.pointerDelta = this.pointerDeltaX;
    this.mouseDeltaX = this.pointerDeltaX;
    this.mouseDelta = this.pointerDeltaX;
    this.deltaX = this.pointerDeltaX;
    this.pointerActive = true;
    this.handlers.onPointerMove?.(this.pointerDeltaX);
  }

  handlePointerDown(event) {
    if (!this.enabled) return;
    if (event.button !== undefined && event.button !== 0) return;
    const target = event.target;
    if (target && typeof target.closest === 'function' && target.closest('button, a, input, [role="button"]')) {
      return;
    }
    this.handlePointerMove(event);
    this.handlers.onLaunch?.();
  }

  handlePointerLeave() {
    this.pointerActive = false;
    this.pointerDeltaX = 0;
    this.pointerDelta = 0;
    this.mouseDeltaX = 0;
    this.mouseDelta = 0;
    this.deltaX = 0;
    this.lastClientX = null;
  }

  handleBlur() {
    this.keys.clear();
    this.pointerActive = false;
    this.pointerDeltaX = 0;
    this.pointerDelta = 0;
    this.mouseDeltaX = 0;
    this.mouseDelta = 0;
    this.deltaX = 0;
    this.lastClientX = null;
    this.handlers.onBlur?.();
  }
}
