import { $ } from './dom.js';

export class SettingsView {
  constructor({ i18n, settingsStore, audio, onReset, onBack }) {
    this.i18n = i18n;
    this.settingsStore = settingsStore;
    this.audio = audio;
    this.onReset = onReset;

    this.root = $('#screen-settings');
    this.musicToggle = $('#settings-music-on', this.root);
    this.musicVolume = $('#settings-music-volume', this.root);
    this.musicValue = $('#settings-music-value', this.root);
    this.musicState = $('#settings-music-state', this.root);
    this.sfxToggle = $('#settings-sfx-on', this.root);
    this.sfxVolume = $('#settings-sfx-volume', this.root);
    this.sfxValue = $('#settings-sfx-value', this.root);
    this.sfxState = $('#settings-sfx-state', this.root);
    this.fullscreenToggle = $('#settings-fullscreen-on', this.root);
    this.fullscreenState = $('#settings-fullscreen-state', this.root);

    $('#btn-settings-back', this.root).addEventListener('click', () => onBack?.());
    $('#btn-reset-progress', this.root).addEventListener('click', () => this.onReset?.());

    this.musicToggle.addEventListener('change', () => {
      const enabled = this.musicToggle.checked;
      this.settingsStore.set('musicOn', enabled);
      this.audio.setMusicEnabled(enabled);
      this.sync();
    });
    this.musicVolume.addEventListener('input', () => {
      const value = Number(this.musicVolume.value) / 100;
      this.settingsStore.set('musicVolume', value);
      this.audio.setMusicVolume(value);
      this.sync();
    });
    this.musicVolume.addEventListener('change', () => this.audio.sfx('ui'));

    this.sfxToggle.addEventListener('change', () => {
      const enabled = this.sfxToggle.checked;
      this.settingsStore.set('sfxOn', enabled);
      this.audio.setSfxEnabled(enabled);
      this.sync();
      this.audio.sfx('ui');
    });
    this.sfxVolume.addEventListener('input', () => {
      const value = Number(this.sfxVolume.value) / 100;
      this.settingsStore.set('sfxVolume', value);
      this.audio.setSfxVolume(value);
      this.sync();
    });
    this.sfxVolume.addEventListener('change', () => this.audio.sfx('ui'));

    this.fullscreenToggle?.addEventListener('change', () => {
      if (this.fullscreenToggle.checked) {
        document.documentElement.requestFullscreen?.().catch?.(() => {});
      } else {
        document.exitFullscreen?.().catch?.(() => {});
      }
    });
    document.addEventListener('fullscreenchange', () => this.sync());

    this.sync();
  }

  sync() {
    const settings = this.settingsStore.getAll();
    this.musicToggle.checked = settings.musicOn;
    this.sfxToggle.checked = settings.sfxOn;
    this.musicVolume.value = String(Math.round(settings.musicVolume * 100));
    this.sfxVolume.value = String(Math.round(settings.sfxVolume * 100));
    this.musicValue.textContent = `${Math.round(settings.musicVolume * 100)}%`;
    this.sfxValue.textContent = `${Math.round(settings.sfxVolume * 100)}%`;
    this.musicState.textContent = this.i18n.t(settings.musicOn ? 'common.on' : 'common.off');
    this.sfxState.textContent = this.i18n.t(settings.sfxOn ? 'common.on' : 'common.off');
    this.musicToggle.closest('.setting-row')?.classList.toggle('is-off', !settings.musicOn);
    this.sfxToggle.closest('.setting-row')?.classList.toggle('is-off', !settings.sfxOn);
    const isFullscreen = !!document.fullscreenElement;
    if (this.fullscreenToggle) this.fullscreenToggle.checked = isFullscreen;
    if (this.fullscreenState) this.fullscreenState.textContent = this.i18n.t(isFullscreen ? 'common.on' : 'common.off');
    this.fullscreenToggle?.closest('.setting-row')?.classList.toggle('is-off', !isFullscreen);
  }
}