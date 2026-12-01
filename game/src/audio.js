// Sound for Emberkeeper's Vale: every effect is synthesised with WebAudio —
// oscillator + gain envelope + filtered noise, zero audio files, zero network.
// The context is created on the first user gesture; staged screenshots run
// silent (no gesture), which is fine: the game never depends on audio.
let ctx = null;
let master = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol || 0.5, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, filterFreq) {
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 1200;
  const g = c.createGain();
  g.gain.setValueAtTime(vol || 0.4, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(t0);
}

/** Play one named effect. Pitch is randomised ±10% so repetition never sounds mechanical. */
export function playSfx(name) {
  if (!ensure()) return;
  const jitter = () => 0.9 + Math.random() * 0.2;
  switch (name) {
    case 'chop': noise(0.09, 0.5, 900); tone(140 * jitter(), 0.08, 'triangle', 0.35, 90); break;
    case 'mine': noise(0.07, 0.4, 2400); tone(320 * jitter(), 0.06, 'square', 0.18, 180); break;
    case 'pickup': tone(660 * jitter(), 0.09, 'sine', 0.35, 990); break;
    case 'swing': noise(0.12, 0.25, 1800); break;
    case 'kill': tone(220, 0.25, 'sawtooth', 0.3, 55); noise(0.2, 0.35, 700); break;
    case 'hurt': tone(110, 0.3, 'sawtooth', 0.5, 55); noise(0.18, 0.4, 500); break;
    case 'craft': tone(523, 0.12, 'sine', 0.35); setTimeout(() => tone(784, 0.16, 'sine', 0.3), 90); break;
    case 'cook': noise(0.25, 0.3, 800); tone(392, 0.2, 'triangle', 0.25, 330); break;
    case 'eat': tone(440 * jitter(), 0.08, 'sine', 0.3, 620); break;
    case 'deny': tone(160, 0.14, 'square', 0.2, 120); break;
    case 'howl': tone(620, 1.1, 'sine', 0.16, 880); setTimeout(() => tone(880, 0.9, 'sine', 0.12, 620), 350); break;
    case 'whine': tone(700, 0.3, 'sine', 0.2, 420); break;
    case 'dawn': tone(392, 0.25, 'sine', 0.25, 523); setTimeout(() => tone(523, 0.3, 'sine', 0.22, 659), 180); break;
    case 'gameover': tone(220, 0.8, 'sawtooth', 0.3, 55); break;
    default: break;
  }
}

/** Drain the world's queued effect names and play them. */
export function drainSfx(state) {
  if (!state.sfx || state.sfx.length === 0) return;
  const names = state.sfx.splice(0, state.sfx.length);
  for (const n of names) playSfx(n);
}
