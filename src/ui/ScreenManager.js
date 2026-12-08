export class ScreenManager {
  constructor(screens, { onChange } = {}) {
    this.screens = screens;
    this.current = 'menu';
    this.onChange = onChange;
  }

  show(name) {
    if (!this.screens[name] || name === this.current) return false;
    const previous = this.current;
    const previousScreen = this.screens[previous];
    const nextScreen = this.screens[name];

    if (previousScreen) {
      previousScreen.classList.remove('is-active');
      previousScreen.hidden = true;
    }

    nextScreen.hidden = false;
    nextScreen.classList.remove('is-active');
    void nextScreen.offsetWidth;
    nextScreen.classList.add('is-active');
    this.current = name;
    this.onChange?.(name, previous);
    return true;
  }

  get(name) {
    return this.screens[name];
  }
}