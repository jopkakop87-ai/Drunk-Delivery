const VOLUME_KEY = 'drunkdelivery-volume';

const BGM_BASS = [
  110.0, 110.0, 164.81, 220.0, 110.0, 164.81, 130.81, 98.0,
  87.31, 87.31, 130.81, 174.61, 87.31, 130.81, 110.0, 87.31,
  130.81, 130.81, 196.0, 261.63, 130.81, 196.0, 164.81, 130.81,
  98.0, 98.0, 146.83, 196.0, 98.0, 146.83, 123.47, 146.83,
];
const BGM_LEAD = [523.25, 659.25, 783.99, 880.0, 659.25, 523.25, 783.99, 1046.5];
const BGM_KICK = new Set([0, 7, 8, 15, 16, 23, 24, 31]);
const BGM_SNARE = new Set([4, 12, 20, 28]);
const BGM_HAT = [2, 6, 10, 14, 18, 22, 26, 30];

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.unlocked = false;
    const saved = parseFloat(localStorage.getItem(VOLUME_KEY));
    this.volume = Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : 0.5;

    this.musicEnabled = GameAudio.loadMusicSetting();
    this.bgmBus = null;
    this.bgmPlaying = false;
    this.bgmPaused = false;
    this._bgmStep = 0;
    this._bgmNextTime = 0;
    this._bgmTimer = null;
    this._musicBoostUntil = 0;
    this._menuPause = false;
    this.gameOverScreen = false;
    this.menuMode = false;

    const unlock = () => {
      if (this.unlocked) return;
      this.init();
    };
    window.addEventListener('keydown', unlock);
    window.addEventListener('mousedown', unlock);
    window.addEventListener('touchstart', unlock);
  }

  static loadMusicSetting() {
    try {
      const all = JSON.parse(localStorage.getItem('drunkdelivery-settings')) || {};
      if (typeof all.backgroundMusic === 'boolean') return all.backgroundMusic;
    } catch (e) {}
    return true;
  }

  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    localStorage.setItem(VOLUME_KEY, String(this.volume));
    if (this.master) this.master.gain.value = this.volume;
  }

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.bgmBus = this.ctx.createGain();
    this.bgmBus.gain.value = 0.55;
    this.bgmBus.connect(this.master);
    this.unlocked = true;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.musicEnabled) this.startMusic();
  }

  setMusicEnabled(on) {
    this.musicEnabled = !!on;
    try {
      const all = JSON.parse(localStorage.getItem('drunkdelivery-settings')) || {};
      all.backgroundMusic = this.musicEnabled;
      localStorage.setItem('drunkdelivery-settings', JSON.stringify(all));
    } catch (e) {}
    if (!this.unlocked) return;
    if (this.musicEnabled && !this.bgmPlaying && !this._menuPause) this.startMusic();
    else if (!this.musicEnabled) this.stopMusic(true);
  }

  setMenuMode(on) {
    this.menuMode = !!on;
    if (!this.unlocked) return;
    if (this.menuMode && this.musicEnabled) {
      this._menuPause = false;
      if (!this.bgmPlaying) this.startMusic();
    } else if (!this.menuMode && !this.gameOverScreen && this.musicEnabled && !this.bgmPlaying) {
      this.startMusic();
    }
  }

  startMusic() {
    if (!this.ready || this.bgmPlaying || !this.musicEnabled || this._menuPause) return;
    this.bgmPlaying = true;
    this.bgmPaused = false;
    const t0 = this.ctx.currentTime + 0.1;
    this.bgmBus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.bgmBus.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.bgmBus.gain.linearRampToValueAtTime(0.55, t0 + 0.6);
    this._bgmStep = 0;
    this._bgmNextTime = t0;
    const schedule = () => {
      if (!this.bgmPlaying) return;
      while (this._bgmNextTime < this.ctx.currentTime + 0.35) {
        this._scheduleBgmStep(this._bgmStep, this._bgmNextTime);
        const boost = performance.now() < this._musicBoostUntil ? 1.25 : 1;
        const bpm = 138 * boost;
        this._bgmNextTime += (60 / bpm) / 2;
        this._bgmStep = (this._bgmStep + 1) % 32;
      }
    };
    schedule();
    this._bgmTimer = setInterval(schedule, 90);
  }

  stopMusic(fast) {
    if (!this.bgmPlaying) return;
    this.bgmPlaying = false;
    if (this._bgmTimer) { clearInterval(this._bgmTimer); this._bgmTimer = null; }
    const fade = fast ? 0.25 : 0.8;
    if (this.ready && this.bgmBus) {
      const now = this.ctx.currentTime;
      this.bgmBus.gain.cancelScheduledValues(now);
      this.bgmBus.gain.setValueAtTime(Math.max(0.0001, this.bgmBus.gain.value), now);
      this.bgmBus.gain.linearRampToValueAtTime(0.0001, now + fade);
    }
  }

  pauseMusic() {
    if (!this.bgmPlaying || this._menuPause) return;
    this._menuPause = true;
    this.stopMusic(false);
  }

  resumeMusic() {
    if (!this._menuPause) return;
    this._menuPause = false;
    if (this.musicEnabled && !this.gameOverScreen) this.startMusic();
  }

  setGameOverScreen(on) {
    this.gameOverScreen = !!on;
    if (on) {
      if (this.bgmPlaying) this.stopMusic(false);
      else this._menuPause = true;
    } else if (!this._menuPause && this.musicEnabled && !this.bgmPlaying) {
      this.startMusic();
    }
  }

  boostMusic(seconds) {
    this._musicBoostUntil = Math.max(this._musicBoostUntil, performance.now() + seconds * 1000);
  }

  _scheduleBgmStep(step, t) {
    if (!this.bgmBus) return;
    const bus = this.bgmBus;
    const bassFreq = BGM_BASS[step];
    if (bassFreq && step % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(bassFreq / 2, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t);
      osc.connect(filter).connect(gain).connect(bus);
      osc.start(t);
      osc.stop(t + 0.3);
    }

    if (step % 4 === 2) {
      const leadFreq = BGM_LEAD[(step / 4 | 0) % BGM_LEAD.length];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(leadFreq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain).connect(bus);
      osc.start(t);
      osc.stop(t + 0.4);
    }

    if (BGM_KICK.has(step)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      gain.gain.setValueAtTime(0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(bus);
      osc.start(t);
      osc.stop(t + 0.22);
    }

    if (BGM_SNARE.has(step)) {
      const len = Math.floor(this.ctx.sampleRate * 0.1);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1400, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(filter).connect(gain).connect(bus);
      src.start(t);
    }

    if (BGM_HAT.includes(step)) {
      const len = Math.floor(this.ctx.sampleRate * 0.04);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(6000, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      src.connect(filter).connect(gain).connect(bus);
      src.start(t);
    }
  }

  get ready() {
    return this.unlocked && this.ctx && this.ctx.state !== 'closed';
  }

  tone(freq, dur, opts = {}) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + (opts.delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.slideTo), t0 + dur);
    }
    const vol = opts.volume ?? 0.3;
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, opts = {}) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + (opts.delay || 0);
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = opts.filterType || 'lowpass';
    filter.frequency.setValueAtTime(opts.freq || 800, t0);
    if (opts.slideTo) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(1, opts.slideTo), t0 + dur);
    }
    const gain = this.ctx.createGain();
    const vol = opts.volume ?? 0.3;
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  step() {
    this.noise(0.09, { freq: 320, slideTo: 120, volume: 0.16 });
    this.tone(75, 0.08, { type: 'sine', volume: 0.12, slideTo: 50 });
  }

  bananaSlide() {
    this.noise(0.35, { filterType: 'highpass', freq: 900, volume: 0.14 });
    this.tone(1600, 0.45, { type: 'sine', slideTo: 280, volume: 0.22 });
    this.tone(1200, 0.3, { type: 'triangle', delay: 0.1, slideTo: 200, volume: 0.14 });
  }

  pizzaThud() {
    this.tone(95, 0.22, { type: 'sine', slideTo: 38, volume: 0.5 });
    this.noise(0.16, { freq: 500, slideTo: 90, volume: 0.3 });
    this.tone(60, 0.3, { type: 'triangle', delay: 0.02, slideTo: 30, volume: 0.3 });
  }

  energyPickup() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => this.tone(f, 0.12, { type: 'square', delay: i * 0.06, volume: 0.12 }));
  }

  coinSound() {
    this.tone(1568, 0.09, { type: 'sine', volume: 0.14 });
    this.tone(2093, 0.12, { type: 'triangle', delay: 0.07, volume: 0.16 });
  }

  pigeonFlap() {
    this.noise(0.08, { filterType: 'bandpass', freq: 500, volume: 0.1 });
  }

  winMelody() {
    const notes = [
      [523, 0], [659, 0.14], [784, 0.28], [1046, 0.42],
      [784, 0.62], [1046, 0.76], [1318, 0.94],
    ];
    for (const [f, d] of notes) {
      this.tone(f, 0.22, { type: 'triangle', delay: d, volume: 0.25 });
      this.tone(f / 2, 0.22, { type: 'sine', delay: d, volume: 0.12 });
    }
  }

  loseSound() {
    const notes = [392, 349, 311, 262];
    notes.forEach((f, i) => this.tone(f, 0.3, { type: 'sawtooth', delay: i * 0.22, volume: 0.1 }));
  }
}