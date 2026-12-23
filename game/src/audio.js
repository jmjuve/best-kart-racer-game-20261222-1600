// All sound is synthesised live: engine hum, marimba-flavoured race
// loop, and one-shot effects. No audio files, nothing to download.
let ctx = null, master = null, engineOsc = null, engineGain = null;
let muted = false, musicTimer = 0, noteStep = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 620;
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(master);
  engineOsc.start();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, freqFrom, freqTo) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(freqFrom, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(freqTo, ctx.currentTime + dur);
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start();
}

export const sfx = {
  pickup() { tone(880, 0.12, 'triangle', 0.18); tone(1318, 0.16, 'triangle', 0.16, null, 0.07); },
  mango() { tone(1174, 0.09, 'sine', 0.13); tone(1568, 0.12, 'sine', 0.11, null, 0.05); },
  boost() { noiseBurst(0.55, 0.22, 420, 2400); tone(220, 0.5, 'sawtooth', 0.06, 660); },
  rocket() { noiseBurst(0.7, 0.18, 900, 3200); },
  hit() { tone(392, 0.5, 'square', 0.12, 98); noiseBurst(0.35, 0.16, 1400, 300); },
  shieldPop() { tone(1568, 0.22, 'sine', 0.16, 784); },
  slick() { tone(300, 0.28, 'sine', 0.13, 140); },
  count(final) { tone(final ? 1046 : 587, final ? 0.55 : 0.22, 'square', 0.14); },
  lap() { tone(784, 0.14, 'triangle', 0.16); tone(1046, 0.2, 'triangle', 0.16, null, 0.11); },
  finish() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.42, 'triangle', 0.18, null, i * 0.13)); },
  click() { tone(740, 0.07, 'triangle', 0.12); },
};

// Pentatonic loop, island-market flavour, kept quiet under the engine.
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
const MELODY = [4, -1, 5, 4, 2, -1, 4, -1, 7, 5, 4, 2, 1, -1, 2, -1,
                4, -1, 5, 7, 5, 4, 2, 4, 1, 2, -1, -1, 0, -1, -1, -1];

export function stepAudio(dt, playerSpeed, racing) {
  if (!ctx) return;
  if (engineGain) {
    const target = racing && !muted ? 0.028 + Math.min(0.05, Math.abs(playerSpeed) / 9000) : 0;
    engineGain.gain.value += (target - engineGain.gain.value) * Math.min(1, dt * 6);
    engineOsc.frequency.value = 62 + Math.abs(playerSpeed) * 0.34;
  }
  if (!racing || muted) return;
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 0.21;
    const note = MELODY[noteStep % MELODY.length];
    if (note >= 0) tone(SCALE[note], 0.34, 'triangle', 0.055);
    if (noteStep % 8 === 0) tone(SCALE[0] / 2, 0.8, 'sine', 0.07);
    if (noteStep % 4 === 2) noiseBurst(0.05, 0.028, 6000, 7000);
    noteStep++;
  }
}
