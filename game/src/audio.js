// audio.js — synthesized sound for Lanterns of the Hollow Deep.
// No audio files: every effect is a few WebAudio oscillators/noise bursts
// shaped into lantern chimes, crystal hits and cave rumbles. Created lazily
// on the first user gesture so browsers never block it; mutable from the HUD.
'use strict';

const Sound = {
  ctx: null,
  master: null,
  muted: false,
  unlocked: false, // set by the first real click/key press

  /** Create the context on first use (call from a click/key handler). */
  ensure() {
    if (!this.unlocked) return false;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch (err) {
      return false;
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },

  /** One oscillator note with a soft exponential decay. */
  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },

  /** Short filtered noise burst (hits, shatters, whooshes). */
  noise(dur, vol, filterFreq, delay) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.25, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  },

  click() { this.tone(880, 0.06, 'triangle', 0.12); },
  select() { this.tone(660, 0.08, 'sine', 0.14, 990); },
  playCard() { this.noise(0.14, 0.16, 2400); this.tone(520, 0.12, 'triangle', 0.12, 780); },
  hit() { this.noise(0.16, 0.32, 700); this.tone(160, 0.18, 'square', 0.14, 70); },
  bigHit() { this.noise(0.3, 0.4, 450); this.tone(110, 0.35, 'square', 0.2, 45); },
  block() { this.tone(1240, 0.16, 'sine', 0.16, 880); this.noise(0.08, 0.1, 3600); },
  hurt() { this.tone(300, 0.22, 'sawtooth', 0.16, 140); },
  poison() { this.tone(420, 0.25, 'sine', 0.13, 180); this.noise(0.2, 0.08, 900); },
  buff() { this.tone(440, 0.14, 'triangle', 0.14); this.tone(660, 0.18, 'triangle', 0.14, null, 0.09); },
  coin() { this.tone(1560, 0.09, 'square', 0.08); this.tone(2090, 0.16, 'square', 0.08, null, 0.07); },
  heal() { this.tone(523, 0.2, 'sine', 0.14); this.tone(784, 0.28, 'sine', 0.14, null, 0.12); },
  draw() { this.noise(0.07, 0.07, 3000); },
  death() { this.tone(520, 0.5, 'triangle', 0.18, 90); this.noise(0.4, 0.14, 500); },
  victory() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, null, i * 0.13));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.16, null, i * 0.18));
  },
  bossRoar() { this.tone(82, 0.8, 'sawtooth', 0.24, 55); this.noise(0.7, 0.2, 300); },
};
