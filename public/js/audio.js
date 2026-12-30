// Procedural Web Audio API sound effects (zero external assets needed)
class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.scanPitch = 0;
    this.scanResetTimer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, endFreq, duration, type = 'sine', volume = 0.14, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  pop() {
    this._tone(340, 620, 0.09, 'triangle', 0.15);
  }

  drop() {
    this._tone(420, 220, 0.09, 'triangle', 0.12);
  }

  restock() {
    this._tone(520, 680, 0.08, 'triangle', 0.12, 0);
    this._tone(680, 860, 0.08, 'triangle', 0.1, 0.05);
  }

  dash() {
    this._tone(240, 560, 0.14, 'sine', 0.08);
    this._tone(160, 90, 0.12, 'triangle', 0.06, 0.02);
  }

  beep() {
    const semi = Math.min(8, this.scanPitch);
    const freq = 980 * Math.pow(1.06, semi);
    this._tone(freq, freq * 1.03, 0.08, 'square', 0.065);
    this.scanPitch = Math.min(8, this.scanPitch + 1);
    clearTimeout(this.scanResetTimer);
    this.scanResetTimer = setTimeout(() => { this.scanPitch = 0; }, 1200);
  }

  cash() {
    this._tone(784, 784, 0.09, 'triangle', 0.14, 0);
    this._tone(1046, 1046, 0.12, 'triangle', 0.15, 0.06);
    this._tone(1318, 1340, 0.2, 'sine', 0.12, 0.12);
  }

  mop() {
    this._tone(300, 480, 0.08, 'sine', 0.08, 0);
    this._tone(460, 280, 0.08, 'sine', 0.07, 0.06);
  }

  slip() {
    this._tone(520, 180, 0.22, 'sawtooth', 0.08);
  }

  angry() {
    this._tone(220, 150, 0.2, 'sawtooth', 0.09, 0);
    this._tone(175, 120, 0.25, 'sawtooth', 0.08, 0.14);
  }

  rushBell() {
    this._tone(880, 880, 0.14, 'triangle', 0.16, 0);
    this._tone(1174, 1174, 0.14, 'triangle', 0.16, 0.14);
    this._tone(880, 880, 0.14, 'triangle', 0.16, 0.28);
    this._tone(1318, 1318, 0.3, 'triangle', 0.18, 0.42);
  }

  upgrade() {
    this._tone(523, 523, 0.09, 'triangle', 0.14, 0);
    this._tone(659, 659, 0.09, 'triangle', 0.14, 0.07);
    this._tone(784, 784, 0.09, 'triangle', 0.14, 0.14);
    this._tone(1046, 1060, 0.24, 'triangle', 0.16, 0.21);
  }

  dayEnd() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      this._tone(n, n, i === 3 ? 0.38 : 0.14, 'triangle', 0.15, i * 0.11);
    });
  }
}

export const sfx = new SoundFX();
