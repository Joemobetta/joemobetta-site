// Tiny synth for Posy Pegs. No audio files: every sound is made with the
// Web Audio API, so the game stays small and works offline.

const PENTATONIC = [0, 2, 4, 7, 9, 12, 7, 9, 12, 14, 16, 19];

export class Sound {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.master = null;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  /** Call from a user gesture so the browser lets audio start. */
  unlock() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled) this.unlock();
  }

  tone(freq, when = 0, duration = 0.25, { type = 'sine', gain = 0.15, slideTo = null } = {}) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || ctx.state === 'closed') return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  pick() {
    this.tone(640, 0, 0.09, { type: 'triangle', gain: 0.07, slideTo: 860 });
  }

  /** Each move in a row plays the next note of a gentle scale. */
  place(moveNumber = 1) {
    const semitones = PENTATONIC[(Math.max(1, moveNumber) - 1) % PENTATONIC.length];
    const freq = 392 * 2 ** (semitones / 12);
    this.tone(freq, 0, 0.26, { type: 'sine', gain: 0.18 });
    this.tone(freq * 2, 0, 0.12, { type: 'sine', gain: 0.045 });
  }

  groupComplete() {
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      this.tone(freq, i * 0.075, 0.52, { type: 'sine', gain: 0.14 });
    });
    this.tone(1046.5, 0.23, 0.45, { type: 'sine', gain: 0.055 });
  }

  error() {
    this.tone(185, 0, 0.16, { type: 'triangle', gain: 0.11, slideTo: 138 });
  }

  click() {
    this.tone(540, 0, 0.06, { type: 'sine', gain: 0.055 });
  }

  win() {
    const notes = [
      [523.25, 0.0],
      [659.25, 0.11],
      [783.99, 0.22],
      [1046.5, 0.35],
      [1318.51, 0.5],
    ];
    this.tone(261.63, 0, 0.95, { type: 'sine', gain: 0.08 });
    notes.forEach(([freq, when]) => {
      this.tone(freq, when, 0.62, { type: 'sine', gain: 0.15 });
      this.tone(freq * 2, when, 0.22, { type: 'sine', gain: 0.035 });
    });
  }
}
