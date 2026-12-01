// Ember Breaker — sound: tiny WebAudio synth, no audio files.
// Every effect is one oscillator burst, created on the first user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
  }

  // Call from a key or pointer gesture; browsers only allow audio after one.
  ensure() {
    if (this.ctx) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.ctx = new AudioContext();
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, seconds, type = 'square', volume = 0.05, slideTo = null) {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + seconds);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  paddle() {
    this.tone(220, 0.07, 'square', 0.04, 330);
  }

  brick(combo) {
    // The pitch climbs with the combo: breaking bricks sounds like winning.
    const base = 440 + Math.min(combo, 8) * 40;
    this.tone(base, 0.09, 'square', 0.045, base * 1.5);
  }

  steel() {
    this.tone(140, 0.05, 'square', 0.03);
  }

  powerup() {
    this.tone(520, 0.12, 'sine', 0.05, 880);
  }

  launch() {
    this.tone(330, 0.1, 'sine', 0.04, 660);
  }

  lose() {
    this.tone(320, 0.35, 'sawtooth', 0.05, 90);
  }

  waveClear() {
    this.tone(523, 0.12, 'sine', 0.05);
    this.tone(659, 0.12, 'sine', 0.05);
    this.tone(784, 0.2, 'sine', 0.05);
  }

  gameOver() {
    this.tone(392, 0.25, 'sawtooth', 0.05, 196);
    this.tone(262, 0.4, 'sawtooth', 0.05, 131);
  }
}
