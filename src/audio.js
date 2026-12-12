const VOLUME_KEY = 'drunkdelivery-volume';

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.unlocked = false;
    const saved = parseFloat(localStorage.getItem(VOLUME_KEY));
    this.volume = Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : 0.5;

    const unlock = () => {
      if (this.unlocked) return;
      this.init();
    };
    window.addEventListener('keydown', unlock);
    window.addEventListener('mousedown', unlock);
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
    this.unlocked = true;
    if (this.ctx.state === 'suspended') this.ctx.resume();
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