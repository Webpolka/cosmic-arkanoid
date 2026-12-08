import { AUDIO } from '../config/gameConfig.js';
import { CDN_TRACKS } from './tracks.js';

const TRACK_LOAD_TIMEOUT = 16000;

export class AudioManager {
  constructor(options = {}) {
    this.musicEnabled = options.musicOn !== false;
    this.sfxEnabled = options.sfxOn !== false;
    this.musicVolume = clamp01(options.musicVolume ?? AUDIO.musicVolume);
    this.sfxVolume = clamp01(options.sfxVolume ?? AUDIO.sfxVolume);

    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.trackIndex = 0;
    this.trackQueue = [];
    this.lastTrackIndex = -1;
    this.trackAudio = null;
    this.trackSource = null;
    this.trackToken = 0;
    this.trackTimer = null;
    this.trackAttempts = 0;
    this.musicUnavailable = false;
    this.musicStarted = false;
    this.pauseTimer = null;
    this.lastSfx = new Map();
    this.retryOnGesture = false;
  }

  get isReady() {
    return Boolean(this.ctx);
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;

    try {
      this.ctx = new Context();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = 0;
      this.sfxGain.gain.value = this.sfxEnabled ? this.sfxVolume : 0;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    } catch (error) {
      console.warn('Cosmic Arkanoid: Web Audio is unavailable.', error);
      this.ctx = null;
      return false;
    }

    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.musicEnabled) this.startMusic();
    return true;
  }

  unlock() {
    const ready = this.init();
    if (!ready) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.musicEnabled) {
      if (this.retryOnGesture) {
        this.retryOnGesture = false;
        this.playCurrentTrack();
      } else if (!this.trackAudio) {
        this.startMusic();
      } else if (this.trackAudio.paused) {
        this.playCurrentTrack();
      }
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (!this.ctx) return;

    if (!this.musicEnabled) {
      this.fadeOut(0.45);
      clearTimeout(this.pauseTimer);
      this.pauseTimer = setTimeout(() => this.trackAudio?.pause(), 500);
      return;
    }

    clearTimeout(this.pauseTimer);
    if (this.musicUnavailable) return;
    if (!this.trackAudio) {
      this.startMusic();
    } else {
      this.playCurrentTrack();
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.sfxEnabled ? this.sfxVolume : 0,
        this.ctx.currentTime,
        0.03,
      );
    }
  }

  setMusicVolume(volume) {
    this.musicVolume = clamp01(volume);
    if (this.musicGain && this.ctx && this.musicEnabled) {
      this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.05);
    }
  }

  setSfxVolume(volume) {
    this.sfxVolume = clamp01(volume);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(
        this.sfxEnabled ? this.sfxVolume : 0,
        this.ctx.currentTime,
        0.03,
      );
    }
  }

  startMusic() {
    if (!this.ctx || !this.musicEnabled || this.musicUnavailable) return;
    this.musicStarted = true;
    if (this.trackAudio) {
      this.playCurrentTrack();
      return;
    }
    this.loadTrack();
  }

  pickTrackIndex() {
    if (this.trackQueue.length === 0) {
      this.trackQueue = Array.from({ length: CDN_TRACKS.length }, (_, i) => i);
      for (let i = this.trackQueue.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.trackQueue[i], this.trackQueue[j]] = [this.trackQueue[j], this.trackQueue[i]];
      }
      if (
        this.trackQueue.length > 1 &&
        this.lastTrackIndex !== -1 &&
        this.trackQueue[0] === this.lastTrackIndex
      ) {
        const swapIndex = 1 + Math.floor(Math.random() * (this.trackQueue.length - 1));
        [this.trackQueue[0], this.trackQueue[swapIndex]] = [this.trackQueue[swapIndex], this.trackQueue[0]];
      }
    }
    const next = this.trackQueue.shift();
    this.lastTrackIndex = next;
    return next;
  }

  loadTrack(index = this.pickTrackIndex()) {
    if (!this.ctx || !this.musicEnabled || this.musicUnavailable) return;
    this.cleanupTrack();
    const token = ++this.trackToken;
    this.trackIndex = ((index % CDN_TRACKS.length) + CDN_TRACKS.length) % CDN_TRACKS.length;

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.volume = 1;
    audio.src = CDN_TRACKS[this.trackIndex];
    this.trackAudio = audio;

    try {
      this.trackSource = this.ctx.createMediaElementSource(audio);
      this.trackSource.connect(this.musicGain);
    } catch (error) {
      console.warn('Cosmic Arkanoid: music routing failed.', error);
      this.handleTrackFailure(token);
      return;
    }

    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);

    const onEnded = () => {
      if (token !== this.trackToken) return;
      this.loadTrack();
    };
    const onError = () => {
      if (token !== this.trackToken) return;
      this.handleTrackFailure(token);
    };

    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    this.trackCleanup = () => {
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };

    clearTimeout(this.trackTimer);
    this.trackTimer = setTimeout(() => {
      if (token === this.trackToken) this.handleTrackFailure(token);
    }, TRACK_LOAD_TIMEOUT);

    this.playCurrentTrack();
  }

  playCurrentTrack() {
    const audio = this.trackAudio;
    if (!audio || !this.ctx || !this.musicEnabled) return;

    const token = this.trackToken;
    const attempt = audio.play();
    if (!attempt || typeof attempt.then !== 'function') {
      this.fadeIn();
      return;
    }

    attempt
      .then(() => {
        if (token !== this.trackToken) return;
        clearTimeout(this.trackTimer);
        this.trackAttempts = 0;
        this.fadeIn();
      })
      .catch((error) => {
        if (token !== this.trackToken) return;
        if (error?.name === 'NotAllowedError') {
          this.retryOnGesture = true;
          return;
        }
        this.handleTrackFailure(token);
      });
  }

  handleTrackFailure(token) {
    if (token !== this.trackToken) return;
    clearTimeout(this.trackTimer);
    this.trackAttempts += 1;
    this.cleanupTrack();

    if (this.trackAttempts >= CDN_TRACKS.length) {
      this.musicUnavailable = true;
      this.musicStarted = false;
      this.trackAttempts = 0;
      console.warn('Cosmic Arkanoid: no music track could be loaded. The game continues without music.');
      return;
    }

    this.loadTrack();
  }

  cleanupTrack() {
    this.trackToken += 1;
    clearTimeout(this.trackTimer);
    this.trackCleanup?.();
    this.trackCleanup = null;

    if (this.trackSource) {
      try {
        this.trackSource.disconnect();
      } catch {
        // The node may already be disconnected.
      }
      this.trackSource = null;
    }
    if (this.trackAudio) {
      this.trackAudio.pause();
      this.trackAudio.removeAttribute('src');
      this.trackAudio.load();
      this.trackAudio = null;
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    }
  }

  fadeIn() {
    if (!this.musicGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(0.0001, now);
    this.musicGain.gain.linearRampToValueAtTime(
      Math.max(0.0001, this.musicVolume),
      now + AUDIO.fadeSeconds,
    );
  }

  fadeOut(seconds = 0.5) {
    if (!this.musicGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(Math.max(0.0001, this.musicGain.gain.value), now);
    this.musicGain.gain.linearRampToValueAtTime(0.0001, now + seconds);
  }

  sfx(name) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxEnabled || this.sfxVolume <= 0) return;

    const now = performance.now();
    const throttle = {
      wall: 28,
      brickHit: 32,
      paddle: 30,
      laser: 60,
      metal: 45,
    }[name];
    if (throttle && now - (this.lastSfx.get(name) ?? 0) < throttle) return;
    this.lastSfx.set(name, now);

    switch (name) {
      case 'launch':
        this.tone(250, 720, 0.18, 'sawtooth', 0.075);
        this.tone(520, 1100, 0.13, 'sine', 0.045, 0.02);
        this.noise(0.08, 0.04, 2400);
        break;
      case 'paddle':
        this.tone(210, 130, 0.09, 'triangle', 0.11);
        this.tone(420, 260, 0.06, 'sine', 0.035, 0.01);
        break;
      case 'wall':
        this.tone(300, 220, 0.05, 'square', 0.045);
        break;
      case 'brickHit':
        this.tone(420, 300, 0.055, 'square', 0.055);
        this.noise(0.035, 0.025, 2800);
        break;
      case 'brickBreak':
        this.tone(600, 150, 0.16, 'triangle', 0.085);
        this.tone(980, 420, 0.09, 'sine', 0.04, 0.015);
        this.noise(0.15, 0.09, 1900);
        break;
      case 'metal':
        this.tone(1250, 920, 0.07, 'sine', 0.055);
        this.tone(1860, 1600, 0.05, 'sine', 0.03, 0.01);
        break;
      case 'powerup':
        [523.25, 659.25, 783.99].forEach((frequency, index) => {
          this.tone(frequency, frequency * 1.02, 0.11, 'sine', 0.08, index * 0.055);
        });
        break;
      case 'extraLife':
        [659.25, 880, 1174.66].forEach((frequency, index) => {
          this.tone(frequency, frequency, 0.16, 'triangle', 0.08, index * 0.085);
        });
        break;
      case 'ballLost':
        this.tone(360, 65, 0.48, 'sawtooth', 0.1);
        this.noise(0.3, 0.05, 500);
        break;
      case 'laser':
        this.tone(1450, 480, 0.07, 'square', 0.03);
        break;
      case 'sticky':
        this.tone(300, 720, 0.12, 'sine', 0.06);
        break;
      case 'levelComplete':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, index) => {
          this.tone(frequency, frequency, 0.2, 'triangle', 0.075, index * 0.1);
        });
        this.noise(0.18, 0.03, 3200);
        break;
      case 'gameOver':
        [220, 174.61, 130.81, 98].forEach((frequency, index) => {
          this.tone(frequency, frequency * 0.98, 0.32, 'sawtooth', 0.065, index * 0.14);
        });
        break;
      case 'transition':
        this.tone(180, 440, 0.13, 'sine', 0.035);
        break;
      case 'ui':
        this.tone(620, 760, 0.045, 'sine', 0.035);
        break;
      default:
        break;
    }
  }

  tone(frequency, endFrequency, duration, type = 'sine', volume = 0.08, delay = 0) {
    if (!this.ctx || !this.sfxGain) return;
    const start = this.ctx.currentTime + delay;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, frequency), start);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFrequency),
      start + duration,
    );
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.sfxGain);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  noise(duration, volume, filterFrequency) {
    if (!this.ctx || !this.sfxGain) return;
    if (!this.noiseBuffer) {
      const length = Math.floor(this.ctx.sampleRate * 1);
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const start = this.ctx.currentTime;
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    filter.Q.value = 0.8;
    gain.gain.setValueAtTime(Math.max(0.0001, volume), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    source.start(start);
    source.stop(start + duration);
  }
}

function clamp01(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}
