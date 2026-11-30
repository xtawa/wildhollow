// Small synthesised sounds, WebAudio only, no files. The context is created on the first user
// gesture (browsers block audio before one) and every call after that is a no-op when sound is
// unavailable, so the game never depends on it.

let context = null;
let muted = false;

function ensureContext() {
  if (context) return context;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
  } catch {
    context = null;
  }
  return context;
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
}

function tone(frequency, duration, type, volume, slideTo) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  } catch {
    // Sound is decoration: a failure here never stops the game.
  }
}

function noise(duration, volume, lowpass) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  } catch {
    // Sound is decoration: a failure here never stops the game.
  }
}

/** A wooden chop: a short knock and a crack. */
export function playChop() {
  noise(0.08, 0.2, 900);
  tone(180, 0.09, 'triangle', 0.14, 90);
}

/** A soft pickup blip. */
export function playPickup() {
  tone(660, 0.08, 'sine', 0.1, 880);
}

/** The axe whoosh. */
export function playSwing() {
  noise(0.14, 0.08, 2400);
}

/** A hurt thud when a wolf bites or the player is hit. */
export function playHit() {
  tone(110, 0.18, 'sawtooth', 0.16, 55);
  noise(0.12, 0.14, 500);
}

/** Eating: two soft pops. */
export function playEat() {
  tone(420, 0.07, 'sine', 0.1, 520);
  setTimeout(() => tone(520, 0.07, 'sine', 0.1, 640), 90);
}

/** Building: a wooden thunk and a warm chord. */
export function playBuild() {
  noise(0.1, 0.18, 700);
  tone(262, 0.22, 'triangle', 0.1);
  tone(392, 0.22, 'triangle', 0.08);
}

/** A low wolf growl as night falls. */
export function playGrowl() {
  tone(70, 0.7, 'sawtooth', 0.1, 48);
  tone(93, 0.7, 'sawtooth', 0.07, 62);
}

/** Dawn's little major lift. */
export function playDawn() {
  tone(392, 0.16, 'sine', 0.1);
  setTimeout(() => tone(523, 0.2, 'sine', 0.1), 120);
  setTimeout(() => tone(659, 0.28, 'sine', 0.1), 240);
}

/** The win fanfare. */
export function playWin() {
  [523, 659, 784, 1047].forEach((frequency, i) => {
    setTimeout(() => tone(frequency, 0.3, 'triangle', 0.12), i * 140);
  });
}

/** A low falling line for game over. */
export function playLose() {
  [392, 330, 262, 196].forEach((frequency, i) => {
    setTimeout(() => tone(frequency, 0.32, 'sawtooth', 0.08), i * 170);
  });
}
