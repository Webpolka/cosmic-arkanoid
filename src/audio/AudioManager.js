import { AUDIO } from '../config/gameConfig.js';
import { CDN_TRACKS_URL } from './tracks.js';

// The centralized playlist is fetched from the shared CDN module on first
// music start. No track URLs are duplicated in this project; if the module
// cannot be loaded the game simply continues without music.
let cdnTracksPromise = null;
function loadCdnTracks() {
  if (!cdnTracksPromise) {
    cdnTracksPromise = import(/* @vite-ignore */ CDN_TRACKS_URL)
      .then((module) => (Array.isArray(module.CDN_TRACKS) ? module.CDN_TRACKS : []))
      .catch(() => []);
  }
  return cdnTracksPromise;
}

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
    this.sfxLimiter = null;
    this.noiseBuffer = null;

    this.trackIndex = 0;
    this.tracks = null;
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
      // Safety limiter on the SFX bus only: catches rare overlaps (several
      // impacts in the same frame at high SFX volume) so the sum cannot
      // clip harshly. Threshold is high enough that normal play at the
      // default 50% never engages it audibly.
      this.sfxLimiter = this.ctx.createDynamicsCompressor();
      this.sfxLimiter.threshold.value = -3;
      this.sfxLimiter.knee.value = 0;
      this.sfxLimiter.ratio.value = 20;
      this.sfxLimiter.attack.value = 0.002;
      this.sfxLimiter.release.value = 0.12;
      this.musicGain.gain.value = 0;
      this.sfxGain.gain.value = this.sfxEnabled ? this.sfxVolume : 0;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.sfxLimiter);
      this.sfxLimiter.connect(this.ctx.destination);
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
    if (this.tracks) {
      this.loadTrack();
      return;
    }
    const token = this.trackToken;
    loadCdnTracks().then((tracks) => {
      if (token !== this.trackToken || !this.ctx || !this.musicEnabled || this.musicUnavailable) return;
      if (!tracks.length) {
        this.musicUnavailable = true;
        this.musicStarted = false;
        return;
      }
      this.tracks = tracks;
      this.loadTrack();
    });
  }

  pickTrackIndex() {
    if (this.trackQueue.length === 0) {
      this.trackQueue = Array.from({ length: this.tracks.length }, (_, i) => i);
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
    if (!this.ctx || !this.musicEnabled || this.musicUnavailable || !this.tracks?.length) return;
    this.cleanupTrack();
    const token = ++this.trackToken;
    this.trackIndex = ((index % this.tracks.length) + this.tracks.length) % this.tracks.length;

    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.volume = 1;
    audio.src = this.tracks[this.trackIndex];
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

    if (this.tracks && this.trackAttempts >= this.tracks.length) {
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
      // Voice levels below are peaks BEFORE the sfxGain bus (user SFX
      // volume, default 0.5). They were measured at 0.03-0.11, which after
      // the x0.5 bus put every impact at -26..-37 dBFS -- far under the
      // music peaks -- hence the quiet, dull hits. Impact voices now peak
      // around 0.3-0.6 pre-bus (about -12..-8 dBFS at the default 50%),
      // with a short high-frequency click layer so strikes read crisply
      // instead of as low thuds. The bus limiter guards overlaps.
      case 'launch':
        this.tone(250, 720, 0.18, 'sawtooth', 0.16);
        this.tone(520, 1100, 0.13, 'sine', 0.09, 0.02);
        this.noise(0.08, 0.08, 2400);
        break;
      case 'paddle':
        this.tone(330, 175, 0.09, 'triangle', 0.5);
        this.tone(660, 380, 0.05, 'sine', 0.12, 0.008);
        this.noise(0.025, 0.18, 2000, 'highpass');
        break;
      case 'wall':
        this.tone(340, 240, 0.05, 'square', 0.22);
        this.noise(0.02, 0.12, 3000, 'highpass');
        break;
      case 'brickHit':
        this.tone(480, 330, 0.055, 'square', 0.3);
        this.noise(0.03, 0.18, 3000);
        this.noise(0.015, 0.1, 3500, 'highpass');
        break;
      case 'brickBreak':
        this.tone(640, 150, 0.16, 'triangle', 0.52);
        this.tone(980, 420, 0.09, 'sine', 0.2, 0.015);
        this.noise(0.15, 0.38, 1900);
        this.noise(0.02, 0.14, 3000, 'highpass');
        break;
      case 'metal':
        this.tone(1250, 920, 0.07, 'sine', 0.22);
        this.tone(1860, 1600, 0.05, 'sine', 0.12, 0.01);
        this.noise(0.03, 0.08, 4000, 'highpass');
        break;
      case 'powerup':
        [523.25, 659.25, 783.99].forEach((frequency, index) => {
          this.tone(frequency, frequency * 1.02, 0.11, 'sine', 0.22, index * 0.055);
        });
        break;
      case 'extraLife':
        [659.25, 880, 1174.66].forEach((frequency, index) => {
          this.tone(frequency, frequency, 0.16, 'triangle', 0.24, index * 0.085);
        });
        break;
      case 'ballLost':
        this.tone(360, 65, 0.48, 'sawtooth', 0.3);
        this.noise(0.3, 0.14, 500);
        break;
      case 'laser':
        this.tone(1450, 480, 0.07, 'square', 0.12);
        break;
      case 'sticky':
        this.tone(300, 720, 0.12, 'sine', 0.2);
        break;
      case 'levelComplete':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, index) => {
          this.tone(frequency, frequency, 0.2, 'triangle', 0.22, index * 0.1);
        });
        this.noise(0.18, 0.08, 3200);
        break;
      case 'gameOver':
        [220, 174.61, 130.81, 98].forEach((frequency, index) => {
          this.tone(frequency, frequency * 0.98, 0.32, 'sawtooth', 0.2, index * 0.14);
        });
        break;
      case 'transition':
        this.tone(180, 440, 0.13, 'sine', 0.12);
        break;
      case 'ui':
        this.tone(620, 760, 0.045, 'sine', 0.12);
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
    // Fast 3 ms attack (was 8 ms): impacts need an immediate transient,
    // otherwise most of a 50–90 ms hit sits far below its peak and the
    // sound feels weak and dull even when the peak looks right.
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), start + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.sfxGain);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  noise(duration, volume, filterFrequency, filterType = 'bandpass') {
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
    filter.type = filterType;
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
