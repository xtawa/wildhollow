// Wildhollow sound: every sound is synthesized with WebAudio — short tones and
// filtered noise bursts, no audio files. The context is created on the first
// user gesture, so the game never plays before the player starts it.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.windGain = null;
  }

  // Safe to call any time; does nothing until a gesture has unlocked audio.
  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;
        this.master.connect(this.ctx.destination);
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || !this.master) return;
    try {
      const t0 = this.ctx.currentTime + (delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  noise(dur, filterFreq, vol, type, delay) {
    if (!this.ctx || !this.master) return;
    try {
      const t0 = this.ctx.currentTime + (delay || 0);
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type || 'bandpass';
      filter.frequency.value = filterFreq || 1200;
      const gain = this.ctx.createGain();
      gain.gain.value = vol || 0.25;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t0);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  swing() {
    this.noise(0.16, 2400, 0.16, 'bandpass');
  }

  hit() {
    this.noise(0.09, 500, 0.3, 'lowpass');
    this.tone(140, 0.1, 'triangle', 0.22, 70);
  }

  chop() {
    this.noise(0.08, 900, 0.28, 'bandpass');
    this.tone(180, 0.08, 'triangle', 0.18, 90);
  }

  gatherStart() {
    this.tone(520, 0.07, 'sine', 0.12);
  }

  pickup() {
    this.tone(660, 0.09, 'sine', 0.14);
    this.tone(880, 0.12, 'sine', 0.12, 0, 0.07);
  }

  bite() {
    this.noise(0.12, 300, 0.4, 'lowpass');
    this.tone(90, 0.16, 'sawtooth', 0.22, 45);
  }

  trap() {
    this.noise(0.1, 1800, 0.3, 'highpass');
    this.tone(220, 0.12, 'square', 0.12, 110);
  }

  wolfDie() {
    this.tone(320, 0.35, 'sawtooth', 0.14, 70);
    this.noise(0.2, 400, 0.2, 'lowpass');
  }

  howl() {
    this.tone(520, 1.1, 'sine', 0.07, 260);
    this.tone(660, 0.9, 'sine', 0.04, 330, 0.15);
  }

  eat() {
    this.noise(0.06, 700, 0.25, 'bandpass');
    this.noise(0.06, 500, 0.22, 'bandpass', 0.12);
    this.tone(300, 0.1, 'sine', 0.1, 200, 0.2);
  }

  build() {
    this.tone(160, 0.12, 'triangle', 0.25, 80);
    this.noise(0.08, 600, 0.2, 'bandpass', 0.05);
  }

  deny() {
    this.tone(180, 0.14, 'square', 0.1, 120);
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.35, 'sine', 0.16, 0, i * 0.14));
  }

  lose() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => this.tone(n, 0.4, 'triangle', 0.14, 0, i * 0.16));
  }

  // A soft looping wind bed under the whole game.
  startWind() {
    if (!this.ctx || !this.master || this.windGain) return;
    try {
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.97 + white * 0.03;
        data[i] = last * 2.4;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.05;
      src.connect(filter);
      filter.connect(this.windGain);
      this.windGain.connect(this.master);
      src.start();
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }
}
