// All sound is synthesized with WebAudio: no audio files ship with the game,
// so the engine hum, the wind and the ring chime are original by construction.
// Everything is created lazily on the first user gesture (browsers require it).

let ctx = null;
let engineOsc = null;
let engineGain = null;
let windSrc = null;
let windGain = null;
let windFilter = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  // Engine: two detuned sawtooth oscillators through a low-pass filter.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 62;
  const engineOsc2 = ctx.createOscillator();
  engineOsc2.type = 'sawtooth';
  engineOsc2.frequency.value = 93;
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 320;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter);
  engineOsc2.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(ctx.destination);
  engineOsc.start();
  engineOsc2.start();
  // Wind: looped white noise through a band-pass filter.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  windSrc = ctx.createBufferSource();
  windSrc.buffer = buf;
  windSrc.loop = true;
  windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 480;
  windFilter.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  windSrc.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(ctx.destination);
  windSrc.start();
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

// Called every frame while flying: throttle 0..1, speed m/s, wind 0..1.
export function updateEngine(throttle, speed, wind) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const rpm = 46 + throttle * 52 + speed * 0.12;
  engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
  engineGain.gain.setTargetAtTime(0.028 + throttle * 0.05, t, 0.1);
  windGain.gain.setTargetAtTime(0.012 + (speed / 92) * 0.05 + wind * 0.02, t, 0.15);
  windFilter.frequency.setTargetAtTime(380 + speed * 6, t, 0.15);
}

function blip(freq, dur, type, vol, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function playRing() {
  blip(880, 0.35, 'sine', 0.16);
  blip(1318, 0.5, 'sine', 0.12, 0.07);
}

export function playClick() {
  blip(660, 0.07, 'square', 0.05);
}

export function playWarning() {
  blip(220, 0.16, 'square', 0.07);
  blip(220, 0.16, 'square', 0.07, 0.2);
}

export function playCrash() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(28, t + 0.7);
  g.gain.setValueAtTime(0.22, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.85);
}

export function playLand() {
  blip(523, 0.25, 'sine', 0.12);
  blip(784, 0.4, 'sine', 0.12, 0.12);
}

export function setMuted(m) {
  muted = m;
  if (engineGain) engineGain.gain.value = 0;
  if (windGain) windGain.gain.value = 0;
}
