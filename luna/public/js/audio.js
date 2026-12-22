// Sonido hecho por código (Web Audio), sin archivos: barrido, pasos, basura,
// propulsor, meteoritos, avisos y una música ambiental lenta.
let ctx = null, master = null, fx = null, music = null, noiseBuf = null, verb = null;
let on = true;
try { on = localStorage.getItem('luna-sonido') !== 'no'; } catch {}

function init() {
  if (ctx) { ctx.resume?.(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ctx = new AC(); } catch { return; }
  const comp = ctx.createDynamicsCompressor();
  master = ctx.createGain(); master.gain.value = on ? 0.8 : 0;
  master.connect(comp).connect(ctx.destination);
  fx = ctx.createGain(); fx.connect(master);
  music = ctx.createGain(); music.gain.value = 0.5; music.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // eco del casco
  verb = ctx.createConvolver();
  const ir = ctx.createBuffer(2, ctx.sampleRate * 2.4, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
  verb.buffer = ir;
  const vg = ctx.createGain(); vg.gain.value = 0.35;
  verb.connect(vg).connect(master);
  loops();
  chord();
}
function env(g, t, a, peak, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function tone(f, { type = 'sine', dur = 0.25, vol = 0.15, at = 0, to = null, wet = false } = {}) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, 0.008, vol, dur);
  o.connect(g); g.connect(fx); if (wet) g.connect(verb);
  o.start(t); o.stop(t + dur + 0.05);
}
function hiss({ f = 800, q = 1, dur = 0.2, vol = 0.2, type = 'bandpass', to = null, at = 0, wet = false } = {}) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, 0.01, vol, dur);
  s.connect(b).connect(g); g.connect(fx); if (wet) g.connect(verb);
  s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
// Sonidos continuos: cada uno sube y baja de volumen según lo que haces
const loop = {};
function loops() {
  const mk = (name, f, type, q) => {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0;
    s.connect(b).connect(g).connect(fx); s.start();
    loop[name] = { g, b };
  };
  mk('sweep', 2600, 'bandpass', 0.8);
  mk('jet', 420, 'lowpass', 1);
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), b = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 62; o2.frequency.value = 124; b.type = 'lowpass'; b.frequency.value = 420; g.gain.value = 0;
  o.connect(b); o2.connect(b); b.connect(g).connect(fx); o.start(); o2.start();
  loop.motor = { g, o, o2 };
}
const CHORDS = [[110, 164.8, 220, 277.2], [98, 146.8, 196, 246.9], [87.3, 130.8, 174.6, 261.6], [82.4, 123.5, 196, 246.9]];
let ci = 0;
function chord() {
  if (ctx && ctx.state === 'running' && on) {
    const c = CHORDS[ci++ % CHORDS.length], t = ctx.currentTime;
    for (const f of c)
      for (const det of [-4, 4]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), b = ctx.createBiquadFilter();
        o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; b.type = 'lowpass'; b.frequency.value = 700;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.022, t + 5); g.gain.linearRampToValueAtTime(0, t + 14);
        o.connect(b).connect(g); g.connect(music); g.connect(verb); o.start(t); o.stop(t + 14.2);
      }
    // campanitas sueltas
    for (let i = 0; i < 3; i++) if (Math.random() < 0.6) {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = t + 2 + Math.random() * 8;
      o.frequency.value = c[(Math.random() * 4) | 0] * 4;
      env(g, at, 0.02, 0.016, 2.5); o.connect(g).connect(verb); o.start(at); o.stop(at + 2.6);
    }
  }
  setTimeout(chord, 10000);
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
export const sound = {
  init,
  get on() { return on; },
  toggle() {
    on = !on;
    try { localStorage.setItem('luna-sonido', on ? 'si' : 'no'); } catch {}
    init();
    if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05);
    return on;
  },
  // tool: herramienta · work: 0..1 limpiando en movimiento · jet: 0..1
  frame(tool, work, jet, t) {
    if (!ctx) return;
    const now = ctx.currentTime, hand = tool === 'escoba';
    loop.sweep.g.gain.setTargetAtTime(hand ? work * 0.05 * (0.35 + Math.abs(Math.sin(t * 5)) * 0.65) : work * 0.02, now, 0.04);
    loop.sweep.b.frequency.setTargetAtTime(hand ? 2400 + Math.sin(t * 5) * 700 : 1500, now, 0.04);
    loop.jet.g.gain.setTargetAtTime(jet * 0.3, now, 0.06);
    const m = hand ? 0 : 0.012 + work * 0.03, f = { aspiradora: 118, barredora: 48, dron: 150, laser: 75 }[tool] || 60;
    loop.motor.g.gain.setTargetAtTime(m, now, 0.15);
    loop.motor.o.frequency.setTargetAtTime(f * (1 + work * 0.25), now, 0.2);
    loop.motor.o2.frequency.setTargetAtTime(f * 2.01 * (1 + work * 0.25), now, 0.2);
  },
  step() { hiss({ f: 170, q: 0.8, dur: 0.12, vol: 0.16, type: 'lowpass' }); hiss({ f: 1500, dur: 0.05, vol: 0.018 }); },
  land() { hiss({ f: 130, dur: 0.3, vol: 0.4, type: 'lowpass' }); },
  jump() { hiss({ f: 300, to: 900, dur: 0.18, vol: 0.06 }); },
  pickup(value, combo) {
    const s = SCALE[Math.min(SCALE.length - 1, Math.floor(combo / 2))], f = 440 * 2 ** (s / 12);
    tone(f, { type: 'triangle', dur: 0.16, vol: 0.13 });
    tone(f * 1.5, { type: 'triangle', dur: 0.22, vol: 0.1, at: 0.06 });
    hiss({ f: 3200, q: 4, dur: 0.05, vol: 0.05 });
    if (value >= 250) [1, 1.25, 1.5, 2].forEach((k, i) => tone(f * k, { dur: 0.5, vol: 0.1, at: 0.08 * i, wet: true }));
  },
  frag() { [1318, 1760, 2637].forEach((f, i) => tone(f, { dur: 0.6, vol: 0.07, at: i * 0.05, wet: true })); },
  contract() { [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.45, vol: 0.14, at: i * 0.1, wet: true })); },
  rank() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, { type: 'sawtooth', dur: 0.7, vol: 0.05, at: i * 0.12, wet: true }); tone(f / 2, { dur: 0.8, vol: 0.12, at: i * 0.12, wet: true }); }); },
  buy() { tone(880, { type: 'square', dur: 0.08, vol: 0.05 }); tone(1318, { type: 'square', dur: 0.2, vol: 0.05, at: 0.08 }); },
  click() { tone(1200, { type: 'square', dur: 0.03, vol: 0.02 }); },
  scan() { tone(300, { to: 1500, dur: 0.7, vol: 0.1, wet: true }); tone(1500, { dur: 0.4, vol: 0.05, at: 0.7, wet: true }); },
  warp() { tone(120, { to: 900, dur: 0.6, vol: 0.12, type: 'sawtooth', wet: true }); hiss({ f: 400, to: 4000, dur: 0.6, vol: 0.12, wet: true }); },
  alarm() { for (let i = 0; i < 3; i++) { tone(620, { type: 'square', dur: 0.16, vol: 0.05, at: i * 0.4 }); tone(466, { type: 'square', dur: 0.16, vol: 0.05, at: i * 0.4 + 0.18 }); } },
  whistle(dist, s) { const v = Math.max(0, 1 - dist / 400); if (v) tone(1800, { to: 300, dur: s, vol: 0.05 * v }); },
  impact(dist) {
    const v = Math.max(0, 1 - dist / 500) ** 1.5;
    if (v < 0.01) return;
    tone(90, { to: 28, dur: 0.9, vol: 0.6 * v }); hiss({ f: 700, to: 60, type: 'lowpass', dur: 1.2, vol: 0.6 * v, wet: true });
  },
  radio() { hiss({ f: 1800, q: 2, dur: 0.12, vol: 0.05 }); tone(2475, { dur: 0.2, vol: 0.025, at: 0.1 }); },
};
