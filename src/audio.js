/**
 * Lightweight Web Audio API sound synthesizer for Robot Car.
 * Zero external audio files required; unlocks automatically on first user gesture.
 */
class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = "sine", volume = 0.08, endFreq = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playClick() {
    this.playTone(580, 0.055, "triangle", 0.06, 720);
  }

  playMove() {
    this.playTone(140, 0.14, "sawtooth", 0.04, 195);
  }

  playTurn() {
    this.playTone(260, 0.09, "sine", 0.05, 340);
  }

  playCheckpoint() {
    this.playTone(523, 0.09, "triangle", 0.08);
    setTimeout(() => this.playTone(659, 0.14, "triangle", 0.08), 75);
  }

  playCollision() {
    this.playTone(130, 0.22, "sawtooth", 0.11, 55);
  }

  playTick(urgent = false) {
    this.playTone(urgent ? 880 : 480, 0.06, "square", urgent ? 0.05 : 0.03);
  }

  playVictory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.18, "triangle", 0.09), i * 100);
    });
  }

  playFail() {
    this.playTone(280, 0.18, "sawtooth", 0.07, 200);
    setTimeout(() => this.playTone(180, 0.28, "sawtooth", 0.08, 120), 160);
  }
}

export const sfx = new SoundManager();
