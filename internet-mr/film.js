// ¿Qué pasaría si el internet se apagara 48 horas? (Motion Reel): pure function of time.
// Shots cut on the measured beat grid; accents sit on the narrator's words (words.js).
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { headSet } from './sets/head.js';

const { W, H, E, lerp, clamp, prog, springU, SPRING, wobble, font, rrect, hash01 } = M;
const C = { accent: '#FFC53D', ink: '#16131f', white: '#ffffff', red: '#ff4a4a', green: '#3ddc84', blue: '#7b8cff', navy: '#141a3c' };
const DISPLAY = 'Display', UI = 'UI';

const WORDS = window.WORDS;
const norm = (w) => w.toLowerCase().replace(/[^a-záéíóúñü0-9]/g, '');
const at = (w, n = 0) => { let k = 0; for (const x of WORDS) if (norm(x[0]) === w) { if (k++ === n) return x[1]; } throw new Error('word ' + w); };
const T = {
  apagara: at('apagara'), cuarenta: at('cuarenta'), nada: at('nada'), celular: at('celular'),
  tarjetas: at('tarjetas'), pasar: at('pasar'), efectivo: at('efectivo'), cajeros: at('cajeros'), tampoco: at('tampoco'),
  colapsan: at('colapsan'), y2024: at('2024'), falla: at('falla'), miles: at('miles'),
  super: at('súper'), vaciarse: at('vaciarse'), pedidos: at('pedidos'), linea: at('línea'),
  vuelve: at('vuelve'), internet2: at('internet', 1), abrir: at('abrir'), tu: at('tú'),
};
const PER = 0.600001, OFF = 0.00158, END = 37;
const TS = (b) => OFF + b * PER, ub = (t) => (t - OFF) / PER;
const CUTB = [0, 6, 13, 24, 37, 47, 52];
const CUT = CUTB.map(TS);
const HOUR = [null, '00', '01', '06', '24', '48', '48'];
const WHIP = TS(21);

const HITS = [
  [ub(T.apagara), 'unplug + sparks', 'impact'],
  [ub(T.apagara) + 0.1, 'power down', 'sub'],
  [ub(T.cuarenta), '48 HORAS stamp', 'thud'],
  [6, 'cut: HORA 00', 'tok'],
  [ub(T.nada), 'SIN CONEXIÓN', 'blip'],
  [13, 'cut: HORA 01', 'tok'],
  [ub(T.tarjetas), 'card taps', 'whoosh', { len: 0.3 }],
  [ub(T.pasar), 'RECHAZADA', 'impact'],
  [ub(T.efectivo), 'cash rain', 'coins'],
  [21, 'whip to ATM', 'whoosh', { len: 0.35 }],
  [ub(T.tampoco), 'FUERA DE SERVICIO', 'thud'],
  [24, 'cut: HORA 06', 'tok'],
  [ub(T.colapsan), 'board flips', 'type'],
  [ub(T.y2024), 'JULIO 2024', 'pop', { pitch: 'E6' }],
  [ub(T.falla), 'blue screen', 'blip'],
  [ub(T.miles), 'MILES DE VUELOS', 'pop', { pitch: 'A5' }],
  [37, 'cut: HORA 24', 'tok'],
  [ub(T.vaciarse) - 0.7, 'shelves empty', 'whoosh', { len: 1.2 }],
  [ub(T.pedidos), 'truck to cloud', 'click'],
  [ub(T.linea), 'SIN SISTEMA', 'thud'],
  [47, 'cut: HORA 48', 'tok'],
  [ub(T.vuelve), 'plug back in', 'impact'],
  [ub(T.vuelve) + 0.15, 'lights on', 'swell', { len: 0.9 }],
  [ub(T.internet2), 'wifi bars', 'bell', { pitch: 'E6' }],
  [52, 'cut: Nico happy', 'whoosh', { len: 0.3 }],
  [ub(T.abrir), 'phone up', 'pop', { pitch: 'C6' }],
  [ub(T.tu), '¿TÚ QUÉ HARÍAS?', 'boing'],
];

// ---------------------------------------------------------------- 2D helpers
let S = {};
const ink = (ctx, w = 8) => { ctx.lineWidth = w; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; };
function shadowText(ctx, str, x, y, size, color = C.white, rot = 0, weight = 800) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.font = font(size, weight, DISPLAY); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.16; ctx.strokeStyle = C.ink; ctx.strokeText(str, 0, 0); ctx.fillStyle = color; ctx.fillText(str, 0, 0); ctx.restore();
}
function pill(ctx, str, x, y, k, bg = C.accent, fg = C.ink, size = 64, icon = null, rot = -0.04) {
  if (k <= 0) return;
  ctx.save(); ctx.font = font(size, 800, DISPLAY); const tw = ctx.measureText(str).width, iw = icon ? size * 1.2 : 0, w = tw + iw + size * 0.9, h = size * 1.45;
  ctx.translate(x, y + (1 - k) * 140); ctx.scale(k, k); ctx.rotate(rot);
  rrect(ctx, -w / 2 + 6, -h / 2 + 8, w, h, h / 2); ctx.fillStyle = C.ink; ctx.fill();
  rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  if (icon) icon(ctx, -w / 2 + size * 0.45 + iw / 2, 0, size * 0.95, fg);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, iw / 2, 4); ctx.restore();
}
function stamp(ctx, str, x, y, k, t0, t, color = C.red, size = 110, rot = -0.1) {
  if (k <= 0) return;
  const q = 0.16 * wobble(t - t0, 2.6, 5), s = lerp(2.2, 1, E.outCubic(clamp(k)));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * (1 + q), s * (1 - q)); ctx.font = font(size, 800, DISPLAY);
  const w = ctx.measureText(str).width + size * 0.7, h = size * 1.35;
  rrect(ctx, -w / 2, -h / 2, w, h, 18); ctx.fillStyle = 'rgba(10,8,20,.55)'; ctx.fill();
  ctx.lineWidth = 12; ctx.strokeStyle = color; rrect(ctx, -w / 2, -h / 2, w, h, 18); ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, 0, 6); ctx.restore();
}
function vignette(ctx, a = 0.4) {
  const g = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.25, W / 2, H * 0.5, H * 0.78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const tg = ctx.createLinearGradient(0, 0, 0, H * 0.3); tg.addColorStop(0, 'rgba(0,0,0,.5)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = tg; ctx.fillRect(0, 0, W, H * 0.3);
}
function bg(ctx, top, bot) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
// icons ------------------------------------------------------------
function clockIcon(ctx, x, y, s, color, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.strokeStyle = color; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 40, 0, M.TAU); ctx.stroke();
  const a = t * 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * 26, -Math.cos(a) * 26); ctx.moveTo(0, 0); ctx.lineTo(16, 6); ctx.stroke(); ctx.restore();
}
function planeIcon(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.rotate(-0.6); ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(0, 0, 46, 9, 0, 0, M.TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(10, -44); ctx.lineTo(20, -44); ctx.lineTo(12, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(10, 44); ctx.lineTo(20, 44); ctx.lineTo(12, 4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-40, -2); ctx.lineTo(-46, -20); ctx.lineTo(-38, -20); ctx.lineTo(-30, -2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-40, 2); ctx.lineTo(-46, 20); ctx.lineTo(-38, 20); ctx.lineTo(-30, 2); ctx.closePath(); ctx.fill(); ctx.restore();
}
function wifi(ctx, x, y, s, bars, color, crossed = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.lineCap = 'round';
  [[0, 0], [1, 28], [2, 52], [3, 76]].forEach(([i, r]) => {
    ctx.strokeStyle = bars > i - 0.001 ? color : 'rgba(255,255,255,.18)'; ctx.fillStyle = ctx.strokeStyle;
    if (i === 0) { ctx.beginPath(); ctx.arc(0, 30, 10, 0, M.TAU); ctx.fill(); return; }
    ctx.lineWidth = 13; ctx.beginPath(); ctx.arc(0, 30, r, -Math.PI * 0.78, -Math.PI * 0.22); ctx.stroke();
  });
  if (crossed > 0) { ctx.strokeStyle = C.red; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(-60, -50); ctx.lineTo(-60 + 120 * crossed, -50 + 110 * crossed); ctx.stroke(); }
  ctx.restore();
}
function cloud(ctx, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.fillStyle = color; ink(ctx, 7);
  ctx.beginPath(); ctx.arc(-30, 10, 26, Math.PI * 0.5, Math.PI * 1.5); ctx.arc(-6, -14, 32, Math.PI, 0); ctx.arc(30, 4, 26, Math.PI * 1.4, Math.PI * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
function truck(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ink(ctx, 6);
  rrect(ctx, -60, -40, 80, 60, 8); ctx.fillStyle = C.white; ctx.fill(); ctx.stroke();
  rrect(ctx, 20, -20, 40, 40, 8); ctx.fillStyle = C.accent; ctx.fill(); ctx.stroke();
  [[-36, 24], [36, 24]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a, b, 13, 0, M.TAU); ctx.fillStyle = C.ink; ctx.fill(); }); ctx.restore();
}
function sparks(ctx, x, y, t, t0, n = 14, seed = 3) {
  const p = (t - t0) / 0.45; if (p < 0 || p > 1) return;
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = hash01(i, seed) * M.TAU, sp = 160 + 260 * hash01(i, seed + 1), r0 = sp * E.outCubic(p), r1 = r0 - 50 * (1 - p);
    ctx.strokeStyle = i % 2 ? C.accent : '#fff6c8'; ctx.lineWidth = 8 * (1 - p) + 2;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * Math.max(0, r1), y + Math.sin(a) * Math.max(0, r1)); ctx.lineTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.stroke(); }
  ctx.restore();
}
// the wall socket and the plug; out = 0 plugged in, 1 yanked out
function socketPlug(ctx, x, y, out, t) {
  ctx.save(); ctx.translate(x, y);
  rrect(ctx, -120, -120, 240, 240, 40); ctx.fillStyle = '#e9e4d8'; ctx.fill(); ink(ctx, 10); ctx.stroke();
  [-36, 36].forEach((dx) => { rrect(ctx, dx - 10, -34, 20, 60, 8); ctx.fillStyle = C.ink; ctx.fill(); });
  const px = -lerp(0, 300, out) + Math.sin(t * 30) * 6 * out * (1 - out), py = lerp(0, 120, out * out), rot = -0.5 * out;
  // cable to the left edge
  ctx.strokeStyle = C.ink; ctx.lineWidth = 34; ctx.beginPath(); ctx.moveTo(px - 160, py); ctx.bezierCurveTo(px - 360, py + 40, -W * 0.45, 260, -W * 0.6, 420); ctx.stroke();
  ctx.strokeStyle = '#3a3f70'; ctx.lineWidth = 22; ctx.stroke();
  ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
  if (out > 0.05) { ctx.fillStyle = '#cfd2dc'; [-36, 36].forEach((dx) => { rrect(ctx, dx - 9, -10, 18, 70, 6); ctx.fill(); ink(ctx, 5); ctx.stroke(); }); }
  rrect(ctx, -110, -90, 220, 150, 34); ctx.fillStyle = C.blue; ctx.fill(); ink(ctx, 10); ctx.stroke();
  rrect(ctx, -170, -50, 70, 70, 14); ctx.fillStyle = '#5a66c8'; ctx.fill(); ctx.stroke();
  ctx.restore(); ctx.restore();
}
function phone(ctx, x, y, w, h, rot, k, screen) {
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y + (1 - k) * 900); ctx.rotate(rot);
  rrect(ctx, -w / 2 + 10, -h / 2 + 14, w, h, 60); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
  rrect(ctx, -w / 2, -h / 2, w, h, 60); ctx.fillStyle = '#20222c'; ctx.fill(); ink(ctx, 9); ctx.stroke();
  ctx.save(); rrect(ctx, -w / 2 + 22, -h / 2 + 22, w - 44, h - 44, 42); ctx.clip(); screen(ctx, -w / 2 + 22, -h / 2 + 22, w - 44, h - 44); ctx.restore();
  rrect(ctx, -50, -h / 2 + 36, 100, 22, 11); ctx.fillStyle = '#000'; ctx.fill();
  ctx.restore();
}
function spinner(ctx, x, y, r, t, color = C.white) {
  ctx.save(); ctx.lineCap = 'round'; for (let i = 0; i < 10; i++) { const a = i / 10 * M.TAU + Math.floor(t * 12) / 10 * M.TAU;
    ctx.strokeStyle = color; ctx.globalAlpha = 0.15 + 0.85 * (i / 10); ctx.lineWidth = r * 0.22; ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); }
  ctx.restore();
}
function clockChip(ctx, t, u, i) {
  const h = HOUR[i]; if (!h) return;
  const k = i === 6 ? 1 : springU(u, CUTB[i], SPRING.bouncy), col = i >= 5 ? C.green : C.accent;
  ctx.save(); ctx.translate(W / 2, 590); ctx.scale(k, k);
  ctx.font = font(78, 800, DISPLAY); const label = 'HORA ' + h, tw = ctx.measureText(label).width, w = tw + 160, hh = 120;
  rrect(ctx, -w / 2 + 6, -hh / 2 + 8, w, hh, 30); ctx.fillStyle = C.ink; ctx.fill();
  rrect(ctx, -w / 2, -hh / 2, w, hh, 30); ctx.fillStyle = '#0d0f1e'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
  clockIcon(ctx, -w / 2 + 70, 0, 70, col, t);
  // digits roll up on the cut
  const roll = 1 - E.outCubic(prog(t, CUT[i], CUT[i] + 0.25)), prev = HOUR[i - 1] || '00';
  ctx.save(); rrect(ctx, -w / 2 + 120, -hh / 2 + 8, w - 140, hh - 16, 16); ctx.clip();
  ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, -w / 2 + 125, 4 + roll * hh); if (roll > 0 && i !== 6) ctx.fillText('HORA ' + prev, -w / 2 + 125, 4 + (roll - 1) * hh);
  ctx.restore(); ctx.restore();
}

// ---------------------------------------------------------------- captions
const KEY = new Set(['internet', 'apagara', 'cuarenta', 'ocho', 'horas', 'nada', 'tarjetas', 'efectivo', 'cajeros', 'aeropuertos', 'colapsan', '2024', 'miles', 'vuelos', 'súper', 'vaciarse', 'línea', 'vuelve', 'tiktok', 'harías']);
const groups = (() => { const toks = WORDS.map(([w, s, e]) => ({ w, raw: w, s, e })); const out = []; let g = [];
  toks.forEach((tk, i) => { g.push(tk); if (/[.,:…?]$/.test(tk.w) || g.length >= 3 || (toks[i + 1] && toks[i + 1].s - tk.e > 0.35)) { out.push(g); g = []; } }); if (g.length) out.push(g); return out; })();
function captions(ctx, t) {
  let gi = -1; for (let i = 0; i < groups.length; i++) if (groups[i][0].s - 0.05 <= t) gi = i; if (gi < 0) return;
  const g = groups[gi], last = g[g.length - 1], next = groups[gi + 1]; if (t > last.e + 1.0 && (!next || t < next[0].s - 0.05)) return;
  const shown = g.filter((w) => w.s - 0.05 <= t), cur = shown[shown.length - 1];
  const items = shown.map((w) => { const isCur = w === cur, k = KEY.has(norm(w.raw)), fs = isCur ? 100 : 84; ctx.font = font(fs, isCur || k ? 800 : 500, isCur || k ? DISPLAY : UI); return { w, isCur, k, fs, width: ctx.measureText(w.w).width }; });
  const gap = 30, lines = [[]]; let lw = 0;
  items.forEach((it) => { if (lw + it.width > W * 0.84 && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push(it); lw += it.width + gap; });
  let y = 330; ctx.textBaseline = 'middle';
  lines.forEach((line) => { const tw = line.reduce((a, it) => a + it.width, 0) + gap * (line.length - 1); let x = (W - tw) / 2;
    line.forEach((it) => { const pop = it.isCur ? 1 + 0.12 * Math.max(0, 1 - (t - it.w.s) / 0.14) : 1;
      ctx.save(); ctx.translate(x + it.width / 2, y); ctx.scale(pop, pop); ctx.font = font(it.fs, it.isCur || it.k ? 800 : 500, it.isCur || it.k ? DISPLAY : UI);
      ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(10,8,20,.55)'; ctx.strokeText(it.w.w, 0, 0);
      ctx.fillStyle = it.isCur ? '#fff' : (it.k ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.62)'); ctx.fillText(it.w.w, 0, 0); ctx.restore(); x += it.width + gap; });
    y += 118; });
}

// ---------------------------------------------------------------- shots
// darkness after the unplug: a deterministic flicker, then a steady dim
function blackout(t, t0) { if (t < t0) return 0; const d = t - t0; if (d < 0.5) return hash01(Math.floor(d * 24), 7) > 0.45 ? 0.62 : 0.15; return 0.5; }

// 1. hook: the plug gets yanked, the lights die, "48 HORAS"
function shot1(ctx, t, u) {
  const out = springU(u, ub(T.apagara), SPRING.snappy);
  G.renderSet(ctx, S.head, t, u, { yaw: 0.1 * Math.sin(t * 1.2), expr: { mouth: t > T.apagara + 0.1 ? 1 : 0, brow: t > T.apagara ? 0.9 : 0.2, look: [-0.3 * out, 0.2 * out] }, cam: [[0, 0.1, logz(8.2, 7.4, t / CUT[1])], [0, 1.75, 0]] });
  socketPlug(ctx, W * 0.62, 860, out, t);
  sparks(ctx, W * 0.62 - 60, 860, t, T.apagara);
  const b = blackout(t, T.apagara + 0.05); if (b > 0) { ctx.fillStyle = `rgba(4,4,14,${b})`; ctx.fillRect(0, 0, W, H); }
  vignette(ctx, 0.35);
  stamp(ctx, '48 HORAS', W / 2, 640, prog(t, T.cuarenta - 0.1, T.cuarenta + 0.08), T.cuarenta, t, C.accent, 120, -0.06);
}
const logz = (a, b, p) => a * (b / a) ** clamp(p);

// 2. hora 0: Nico stares at a phone that loads forever
function shot2(ctx, t, u) {
  const p = (t - CUT[1]) / (CUT[2] - CUT[1]), fail = t >= T.nada;
  G.renderSet(ctx, S.head, t, u, { yaw: -0.4, expr: { look: [0.5, -0.5], brow: fail ? 0.9 : -0.2, mouth: fail ? 0.8 : 0 }, cam: [[1.3, 0.5, logz(7.6, 6.8, p)], [0.55, 1.2, 0]] });
  ctx.fillStyle = 'rgba(4,4,14,.45)'; ctx.fillRect(0, 0, W, H);
  const k = springU(u, 6.2, SPRING.snappy), q = 0.06 * wobble(t - T.nada, 3, 6);
  phone(ctx, W * 0.66, 1120, 400, 720, 0.12 + q, k, (c, x, y, w, h) => {
    c.fillStyle = '#10131f'; c.fillRect(x, y, w, h);
    const cx = x + w / 2;
    if (!fail) { spinner(c, cx, y + h * 0.45, 70, t); c.font = font(38, 500, UI); c.fillStyle = 'rgba(255,255,255,.75)'; c.textAlign = 'center'; c.fillText('Cargando…', cx, y + h * 0.66); }
    else { wifi(c, cx, y + h * 0.36, 150, 0, C.white, E.outCubic(prog(t, T.nada, T.nada + 0.2))); c.font = font(44, 800, DISPLAY); c.fillStyle = C.red; c.textAlign = 'center'; c.fillText('SIN', cx, y + h * 0.62); c.fillText('CONEXIÓN', cx, y + h * 0.62 + 54); }
  });
  vignette(ctx, 0.3);
}

// 3. hora 1: card rejected, cash only, the ATM is down too (whip between them)
function terminal(ctx, x, y, t, u) {
  ctx.save(); ctx.translate(x, y);
  const rej = t >= T.pasar, sh = rej ? 18 * wobble(t - T.pasar, 4, 6) : 0; ctx.translate(sh, 0);
  rrect(ctx, -230, -330, 460, 680, 50); ctx.fillStyle = '#2b2f45'; ctx.fill(); ink(ctx, 10); ctx.stroke();
  rrect(ctx, -180, -280, 360, 240, 22); ctx.fillStyle = rej ? '#3a0f14' : '#0f2a22'; ctx.fill(); ink(ctx, 6); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (!rej) { ctx.font = font(40, 800, DISPLAY); ctx.fillStyle = C.green; ctx.fillText('ACERQUE', 0, -190); ctx.fillText('SU TARJETA', 0, -140); }
  else { ctx.font = font(52, 800, DISPLAY); ctx.fillStyle = C.red; ctx.fillText('RECHAZADA', 0, -160);
    ctx.strokeStyle = C.red; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-30, -110 + 10); ctx.lineTo(30, -70 + 10); ctx.moveTo(30, -100); ctx.lineTo(-30, -60); ctx.stroke(); }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { rrect(ctx, -150 + c * 105, 10 + r * 78, 90, 62, 14); ctx.fillStyle = r === 3 ? ['#e05a5a', '#ffc53d', '#3ddc84'][c] : '#4a4f6e'; ctx.fill(); }
  ctx.restore();
  // card taps from the right
  const ck = E.outCubic(prog(t, T.tarjetas - 0.1, T.tarjetas + 0.3)), back = E.outCubic(prog(t, T.pasar - 0.08, T.pasar + 0.3));
  if (ck > 0) { const cx = x + lerp(W, 60, ck) + back * 520, cy = y - 230 + lerp(200, 0, ck) - back * 60;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(lerp(0.5, -0.12, ck) + back * 0.4);
    rrect(ctx, -150, -95, 300, 190, 22); const g = ctx.createLinearGradient(-150, -95, 150, 95); g.addColorStop(0, '#7b8cff'); g.addColorStop(1, '#4a3fb8'); ctx.fillStyle = g; ctx.fill(); ink(ctx, 8); ctx.stroke();
    rrect(ctx, -110, -40, 60, 46, 8); ctx.fillStyle = C.accent; ctx.fill(); ctx.font = font(26, 500, UI); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'left'; ctx.fillText('•••• 4821', -110, 55);
    ctx.restore(); }
}
function cashRain(ctx, t, t0) {
  const d = t - t0; if (d < 0) return;
  for (let i = 0; i < 26; i++) { const st = hash01(i, 11) * 0.7, dd = d - st; if (dd < 0) continue;
    const x = 80 + hash01(i, 12) * (W - 160), y = -120 + dd * 500 + 900 * dd * dd, rot = (hash01(i, 13) - 0.5) * 6 * dd + (hash01(i, 14) - 0.5); if (y > H + 150) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    if (i % 3 === 0) { rrect(ctx, -80, -42, 160, 84, 10); ctx.fillStyle = '#5fbf7a'; ctx.fill(); ink(ctx, 6); ctx.stroke(); ctx.font = font(50, 800, DISPLAY); ctx.fillStyle = '#1f5e33'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 3); }
    else { ctx.beginPath(); ctx.arc(0, 0, 44, 0, M.TAU); ctx.fillStyle = C.accent; ctx.fill(); ink(ctx, 6); ctx.stroke(); ctx.font = font(48, 800, DISPLAY); ctx.fillStyle = '#9a6a00'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 3); }
    ctx.restore(); }
}
function atm(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y);
  rrect(ctx, -280, -420, 560, 860, 40); ctx.fillStyle = '#d9dbe6'; ctx.fill(); ink(ctx, 10); ctx.stroke();
  rrect(ctx, -280, -420, 560, 110, 40); ctx.fillStyle = C.blue; ctx.fill(); ink(ctx, 10); ctx.stroke();
  ctx.font = font(64, 800, DISPLAY); ctx.fillStyle = C.white; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CAJERO', 0, -362);
  const down = t >= T.tampoco;
  rrect(ctx, -220, -270, 440, 330, 22); ctx.fillStyle = down ? '#2a0c10' : '#0f2a22'; ctx.fill(); ink(ctx, 6); ctx.stroke();
  if (!down) { ctx.font = font(46, 800, DISPLAY); ctx.fillStyle = C.green; ctx.fillText('BIENVENIDO', 0, -110); }
  else { const fl = hash01(Math.floor((t - T.tampoco) * 14), 5) > 0.25 || t - T.tampoco > 0.5; if (fl) { ctx.font = font(52, 800, DISPLAY); ctx.fillStyle = C.red; ctx.fillText('FUERA DE', 0, -140); ctx.fillText('SERVICIO', 0, -76); } }
  rrect(ctx, -180, 130, 360, 40, 14); ctx.fillStyle = C.ink; ctx.fill();
  rrect(ctx, -120, 250, 240, 26, 12); ctx.fillStyle = C.ink; ctx.fill();
  ctx.restore();
}
function shot3(ctx, t, u) {
  bg(ctx, '#1b2150', '#0c0f26');
  const w = E.inOutCubic(prog(t, WHIP - 0.18, WHIP + 0.18)), ent = springU(u, 13, SPRING.snappy);
  if (w < 1) { ctx.save(); ctx.translate(-w * W + W / 2, 1190 + (1 - ent) * 900); ctx.scale(1.25, 1.25); ctx.translate(-W / 2, -1080); terminal(ctx, W / 2, 1080, t, u); ctx.restore(); }
  if (w > 0) { ctx.save(); ctx.translate(W / 2 + (1 - w) * W, 1130); ctx.scale(0.88, 0.88); atm(ctx, 0, 0, t); ctx.restore(); }
  cashRain(ctx, t, T.efectivo - 0.05);
  pill(ctx, 'SOLO EFECTIVO', W / 2, 1590 - 120, springU(u, ub(T.efectivo), SPRING.bouncy) * (1 - prog(t, WHIP - 0.2, WHIP)), C.green, C.ink, 62);
  vignette(ctx, 0.35);
}

// 4. hora 6: departures board flips to CANCELADO; July 2024 outage; thousands of flights
const FLIGHTS = [['CDMX', '07:15'], ['MADRID', '07:40'], ['BOGOTÁ', '08:05'], ['LIMA', '08:30'], ['MIAMI', '09:10'], ['B. AIRES', '09:45']];
function board(ctx, t) {
  const x0 = 60, y0 = 700, w = W - 120, rowH = 112;
  rrect(ctx, x0, y0 - 130, w, 130 + rowH * FLIGHTS.length + 30, 30); ctx.fillStyle = '#0b0c14'; ctx.fill(); ink(ctx, 10); ctx.stroke();
  planeIcon(ctx, x0 + 80, y0 - 64, 80, C.accent); ctx.font = font(64, 800, DISPLAY); ctx.fillStyle = C.accent; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('SALIDAS', x0 + 140, y0 - 60);
  FLIGHTS.forEach(([city, hr], i) => {
    const y = y0 + i * rowH + 60, tf = T.colapsan - 0.25 + i * 0.16, flip = prog(t, tf, tf + 0.12), cancelled = t >= tf + 0.06;
    ctx.fillStyle = i % 2 ? '#151726' : '#1b1d30'; ctx.fillRect(x0 + 16, y - rowH / 2 + 6, w - 32, rowH - 12);
    ctx.font = font(50, 800, DISPLAY); ctx.fillStyle = C.white; ctx.textAlign = 'left'; ctx.fillText(city, x0 + 40, y + 4);
    ctx.font = font(44, 500, UI); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(hr, x0 + 390, y + 4);
    const sy = Math.abs(Math.cos(flip * Math.PI)); ctx.save(); ctx.translate(x0 + w - 200, y); ctx.scale(1, flip > 0 && flip < 1 ? sy : 1);
    rrect(ctx, -170, -40, 340, 80, 12); ctx.fillStyle = cancelled ? C.red : '#1e5c3a'; ctx.fill();
    ctx.font = font(40, 800, DISPLAY); ctx.fillStyle = cancelled ? C.white : C.green; ctx.textAlign = 'center'; ctx.fillText(cancelled ? 'CANCELADO' : 'A TIEMPO', 0, 3); ctx.restore();
  });
}
function laptop(ctx, x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  rrect(ctx, -230, -170, 460, 300, 22); ctx.fillStyle = '#2b2f45'; ctx.fill(); ink(ctx, 9); ctx.stroke();
  rrect(ctx, -205, -146, 410, 252, 10); ctx.fillStyle = '#1f6fd6'; ctx.fill();
  ctx.font = font(90, 800, DISPLAY); ctx.fillStyle = C.white; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(':(', -170, -60);
  ctx.font = font(30, 500, UI); ctx.fillText('Se produjo un error', -170, 30); ctx.fillRect(-170, 66, 200, 10);
  ctx.beginPath(); ctx.moveTo(-290, 130); ctx.lineTo(290, 130); ctx.lineTo(250, 170); ctx.lineTo(-250, 170); ctx.closePath(); ctx.fillStyle = '#c9ccd8'; ctx.fill(); ink(ctx, 9); ctx.stroke();
  ctx.restore();
}
function shot4(ctx, t, u) {
  bg(ctx, '#1d2350', '#0b0e25');
  const back = E.inOutCubic(prog(t, T.y2024 - 0.1, T.y2024 + 0.35)), s = lerp(1, 0.6, back);
  const ent = springU(u, 24, SPRING.snappy);
  ctx.save(); ctx.translate(W / 2, 1050 + (1 - ent) * 900 + back * 330); ctx.scale(s, s); ctx.translate(-W / 2, -1050); board(ctx, t); ctx.restore();
  pill(ctx, 'JULIO 2024', W / 2, 760, springU(u, ub(T.y2024), SPRING.bouncy), C.accent, C.ink, 70);
  const lk = springU(u, ub(T.falla - 0.05), SPRING.bouncy);
  if (lk > 0) laptop(ctx, W / 2, 1000 + (1 - lk) * 200, 0.9 * lk, t);
  pill(ctx, 'MILES DE VUELOS', W / 2, 1490 - 60, springU(u, ub(T.miles - 0.05), SPRING.bouncy), C.red, C.white, 64, planeIcon, 0.03);
  vignette(ctx, 0.35);
}

// 5. hora 24: shelves empty; the orders live online
const PRODUCTS = (() => { const a = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) a.push({ r, i, kind: Math.floor(hash01(r * 6 + i, 21) * 3), col: ['#e05a5a', '#ffc53d', '#3ddc84', '#7b8cff', '#ff8fb1', '#f39b3c'][Math.floor(hash01(r * 6 + i, 22) * 6)] }); return a; })();
function product(ctx, p) {
  ink(ctx, 6); ctx.fillStyle = p.col;
  if (p.kind === 0) { rrect(ctx, -38, -110, 76, 110, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(-26, -76, 52, 24); }
  else if (p.kind === 1) { ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-26, -70); ctx.quadraticCurveTo(-26, -92, -10, -100); ctx.lineTo(-10, -126); ctx.lineTo(10, -126); ctx.lineTo(10, -100); ctx.quadraticCurveTo(26, -92, 26, -70); ctx.lineTo(26, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else { rrect(ctx, -34, -84, 68, 84, 14); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-34, -56, 68, 20); }
}
function shot5(ctx, t, u) {
  bg(ctx, '#2a2f55', '#12152f');
  const ent = springU(u, 37, SPRING.snappy);
  ctx.save(); ctx.translate(0, (1 - ent) * 800);
  const sx0 = 90, sx1 = W - 90, shelves = [860, 1110, 1360];
  rrect(ctx, sx0 - 30, 640, sx1 - sx0 + 60, 780, 20); ctx.fillStyle = '#3b2a22'; ctx.fill(); ink(ctx, 10); ctx.stroke();
  ctx.fillStyle = '#e8dccb'; ctx.fillRect(sx0, 660, sx1 - sx0, 740);
  PRODUCTS.forEach((p) => {
    const tg = T.vaciarse - 0.5 + hash01(p.r * 6 + p.i, 23) * 1.3, d = t - tg;
    const x = sx0 + 80 + p.i * ((sx1 - sx0 - 160) / 5), y = shelves[p.r];
    if (d > 0.6) return;
    ctx.save(); if (d > 0) { const dir = hash01(p.r * 6 + p.i, 24) > 0.5 ? 1 : -1; ctx.translate(x + dir * 900 * d * d + dir * 200 * d, y - 500 * d + 1200 * d * d); ctx.rotate(dir * 5 * d); } else ctx.translate(x, y);
    product(ctx, p); ctx.restore();
  });
  shelves.forEach((y) => { ctx.fillStyle = '#c9a77c'; ctx.fillRect(sx0 - 10, y, sx1 - sx0 + 20, 26); ink(ctx, 6); ctx.strokeRect(sx0 - 10, y, sx1 - sx0 + 20, 26); });
  ctx.restore();
  // order chain: truck -> cloud
  const ok = springU(u, ub(T.pedidos - 0.05), SPRING.bouncy);
  if (ok > 0) {
    const cut = t >= T.linea, y = 1500 - 40;
    ctx.save(); ctx.globalAlpha = 1; ctx.setLineDash([22, 16]); ctx.lineDashOffset = -t * 120; ctx.strokeStyle = cut ? C.red : C.white; ctx.lineWidth = 9;
    const gap = cut ? 60 * E.outCubic(prog(t, T.linea, T.linea + 0.2)) : 0;
    ctx.beginPath(); ctx.moveTo(300, y); ctx.lineTo(W / 2 - gap, y); ctx.moveTo(W / 2 + gap, y); ctx.lineTo(W - 330, y); ctx.stroke(); ctx.restore();
    truck(ctx, 200, y, 140 * ok); cloud(ctx, W - 210, y, 170 * ok, cut ? '#9aa0b8' : C.white);
    if (cut) { const xk = E.outBack(prog(t, T.linea, T.linea + 0.2)); ctx.save(); ctx.translate(W - 210, y - 10); ctx.scale(xk, xk); ctx.strokeStyle = C.red; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-36, -36); ctx.lineTo(36, 36); ctx.moveTo(36, -36); ctx.lineTo(-36, 36); ctx.stroke(); ctx.restore(); }
  }
  pill(ctx, 'SIN SISTEMA', W / 2, 1150, springU(u, ub(T.linea), SPRING.bouncy), C.red, C.white, 62);
  vignette(ctx, 0.35);
}

// 6. hora 48: plug goes back in, lights on, wifi fills
function shot6(ctx, t, u) {
  const back = springU(u, ub(T.vuelve - 0.08), SPRING.snappy), on = t >= T.vuelve + 0.05;
  G.renderSet(ctx, S.head, t, u, { yaw: -0.05, expr: { brow: on ? 0.7 : -0.3, mouth: 0, look: [0.3, 0.3] }, cam: [[0, 0.1, logz(8.2, 7.4, (t - CUT[5]) / 3)], [0, 1.75, 0]] });
  socketPlug(ctx, W * 0.62, 860, 1 - back, t);
  sparks(ctx, W * 0.62 - 60, 860, t, T.vuelve, 16, 9);
  const dark = on ? (t - T.vuelve < 0.3 && hash01(Math.floor((t - T.vuelve) * 24), 4) > 0.6 ? 0.35 : 0) : 0.5;
  if (dark > 0) { ctx.fillStyle = `rgba(4,4,14,${dark})`; ctx.fillRect(0, 0, W, H); }
  const bars = 3 * E.outCubic(prog(t, T.internet2, T.internet2 + 0.45));
  if (t > T.internet2 - 0.1) wifi(ctx, W * 0.3, 760, 170 * springU(u, ub(T.internet2 - 0.1), SPRING.bouncy), bars, C.green);
  vignette(ctx, 0.3);
}

// 7. Nico happy with his phone: an endless feed; the question to the viewer
function feed(c, x, y, w, h, t) {
  const cols = ['#ff8fb1', '#7b8cff', '#ffc53d', '#3ddc84'], sc = (t * 0.9) % 1, idx = Math.floor(t * 0.9);
  for (let k = 0; k < 2; k++) { const yy = y - (sc > 0.8 ? E.inOutCubic((sc - 0.8) / 0.2) : 0) * h + k * h; c.fillStyle = cols[(idx + k) % 4]; c.fillRect(x, yy, w, h);
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(x + w / 2 - 34, yy + h / 2 - 44); c.lineTo(x + w / 2 + 46, yy + h / 2); c.lineTo(x + w / 2 - 34, yy + h / 2 + 44); c.closePath(); c.fill(); }
  for (let i = 0; i < 6; i++) { const p = ((t * 0.8 + i / 6) % 1), hx = x + w - 70 + Math.sin(i * 2 + t * 3) * 20, hy = y + h - 80 - p * h * 0.7;
    c.save(); c.globalAlpha = 1 - p; c.translate(hx, hy); c.scale(0.9, 0.9); c.fillStyle = C.red; c.beginPath(); c.moveTo(0, 18); c.bezierCurveTo(-36, -8, -18, -34, 0, -16); c.bezierCurveTo(18, -34, 36, -8, 0, 18); c.fill(); c.restore(); }
}
function shot7(ctx, t, u) {
  const p = (t - CUT[6]) / (END - CUT[6]);
  G.renderSet(ctx, S.head, t, u, { yaw: 0.05 * Math.sin(t * 1.4), expr: { look: [0, -0.6], brow: 0.5, mouth: 0, blinkL: M.bump(t, 35.9, 0.12), blinkR: M.bump(t, 35.9, 0.12) }, cam: [[0, 0.2, logz(6.4, 5.8, p)], [0, 0.35, 0]] });
  const k = springU(u, ub(T.abrir - 0.05), SPRING.bouncy);
  phone(ctx, W * 0.72, 1520, 380, 660, 0.16, k, (c, x, y, w, h) => feed(c, x, y, w, h, t));
  // phone light on the face
  if (k > 0) { const g = ctx.createRadialGradient(W * 0.62, 1200, 50, W * 0.62, 1200, 600); g.addColorStop(0, `rgba(140,160,255,${0.18 * k})`); g.addColorStop(1, 'rgba(140,160,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  vignette(ctx, 0.3);
  const sk = springU(u, ub(T.tu - 0.05), SPRING.wobbly);
  if (sk > 0) { const q = 0.1 * wobble(t - T.tu, 2.2, 4); ctx.save(); ctx.translate(W / 2, 720); ctx.scale(1 + q, 1 - q); pill(ctx, '¿TÚ QUÉ HARÍAS?', 0, 0, sk, C.accent, C.ink, 80, null, -0.05); ctx.restore(); }
}

const SHOTS = [shot1, shot2, shot3, shot4, shot5, shot6, shot7];

M.film({
  fonts: [font(100, 800, DISPLAY), font(84, 500, UI)],
  hits: HITS,
  shutter: 0.5,
  samples: (t) => (Math.abs(t - T.apagara) < 0.5 || Math.abs(t - WHIP) < 0.4 || Math.abs(t - T.pasar) < 0.4 || Math.abs(t - T.vuelve) < 0.5 || (t > T.efectivo && t < T.efectivo + 1.4) || (t > T.vaciarse - 0.6 && t < T.vaciarse + 1.0) ? 4 : 2),
  async init() {
    await G.initGL({ exposure: 1.05 });
    S = { head: headSet() };
  },
  draw(ctx, u, t) {
    let i = 0; for (let k = 0; k < CUT.length; k++) if (t >= CUT[k]) i = k;
    SHOTS[i](ctx, t, u);
    clockChip(ctx, t, u, i);
  },
  post(ctx, u, t) {
    captions(ctx, t);
    const f = prog(t, END - 0.35, END); if (f > 0) { ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(0, 0, W, H); }
  },
});
