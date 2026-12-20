// Gatos dormilones (Motion Reel): pure function of time. window.seek(t) paints frame t (see lib/motion.js).
// Cuts sit on the measured beat grid (docs/shotlist.md); accents inside a shot sit on the narrator's words.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { roomSet, kittenSet, savannaSet, duskSet, bedroomSet } from './sets/cats.js';

const { W, H, E, prog, lerp, clamp, springU, SPRING, wobble, font, glyph, layout, rrect, TS, U } = M;
const C = { accent: '#FFC53D', night: '#1b2350', ink: '#16131f', white: '#ffffff', sleep: '#7b8cff' };
const DISPLAY = 'Display', UI = 'UI';

// narrator words: [word, start, end] seconds (ElevenLabs timestamps of audio/vo.wav)
const WORDS = window.WORDS;
const at = (w, n = 0) => { let k = 0; for (const x of WORDS) if (x[0].replace(/[^\wáéíóúñ¿?]/gi, '').toLowerCase().startsWith(w)) { if (k++ === n) return x[1]; } throw new Error('word ' + w); };
const T = {
  tercios: at('tercios'), doce: at('doce'), dieci: at('dieciséis'), dia: at('día'), gatitos: at('gatitos'), mayores: at('mayores'), mas: at('más'),
  quince: at('quince'), diez: at('diez'), dormido: at('dormido'), que: at('qué'), cazadores: at('cazadores'), guardaban: at('guardaban'),
  lanzarse: at('lanzarse'), velocidad: at('velocidad'), justo: at('justo'), amanecer: at('amanecer'), anochecer: at('anochecer'),
  energia2: at('energía', 1), despertarte: at('despertarte'), tres: at('tres'),
};
// cuts on beats
// grid constants from beats.json (needed at module load, before the harness fetches the grid)
const PER = 0.714283, OFF = 0.00145;
const CUT = [0, 5, 10.5, 15, 21, 22, 30.5, 35].map((b) => OFF + b * PER);
const END = 30;
const CUT8B = OFF + 37 * PER;   // reverse angle inside shot 8, on the beat before "despertarte"
const ub = (t) => (t - OFF) / PER;   // beat of a word time, for HITS

// ---------------------------------------------------------------- accents -> synthesized SFX
const HITS = [
  [ub(T.tercios), '2/3 drops', 'thud'],
  [ub(T.tercios) + 0.25, 'ring fills', 'riser', { len: 0.9 }],
  [5, 'cut: clock', 'whoosh', { len: 0.4 }],
  [ub(T.doce), '12 h', 'tick'],
  [ub(T.dieci), '16 h', 'pop', { pitch: 'A5' }],
  [10.2, 'clock shrinks', 'whoosh', { len: 0.35, from: 2400, to: 600 }],
  [ub(T.gatitos), 'label kittens', 'pop', { pitch: 'E6' }],
  [ub(T.mayores), 'label old cats', 'pop', { pitch: 'C6' }],
  [ub(T.mas), '+ horas', 'boing'],
  [15, 'year blocks', 'type', { len: 1.2 }],
  [ub(T.diez), 'ten turn blue', 'swell', { len: 0.8 }],
  [20.5, 'shape cut', 'whoosh', { len: 0.4 }],
  [ub(T.que) + 0.05, 'eye opens', 'blip'],
  [22, 'cut: savanna', 'whoosh', { len: 0.5, from: 600, to: 2400 }],
  [ub(T.cazadores), 'label hunters', 'tok'],
  [ub(T.guardaban), 'battery fills', 'riser', { len: 1.0 }],
  [ub(T.lanzarse), 'pounce', 'whoosh', { len: 0.5 }],
  [ub(T.velocidad), 'landing', 'impact'],
  [30.5, 'cut: dawn', 'swell', { len: 0.7 }],
  [ub(T.amanecer), 'AMANECER', 'whoosh', { len: 0.3, pan: -0.4 }],
  [ub(T.anochecer), 'ANOCHECER', 'whoosh', { len: 0.3, pan: 0.4 }],
  [35, 'cut: 3 a.m.', 'sub'],
  [36.23, 'jump', 'whoosh', { len: 0.45 }],
  [37, 'lands on pillow (cut)', 'thud'],
  [ub(T.despertarte), 'MIAU', 'crash'],
  [ub(T.tres), '3:00', 'bell', { pitch: 'A5' }],
];

// ---------------------------------------------------------------- helpers
let S = {};
const V3 = (x, y, z) => new G.THREE.Vector3(x, y, z);
function project(set, x, y, z, obj) { const v = V3(x, y, z); if (obj) obj.localToWorld(v); set.camera.updateMatrixWorld(); v.project(set.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }
const logz = (a, b, p) => a * (b / a) ** p;
const lerp3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
function shadowText(ctx, str, x, y, size, color = C.white, weight = 800, family = DISPLAY, sx = 1, sy = 1, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy);
  ctx.font = font(size, weight, family); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.16; ctx.strokeStyle = C.ink; ctx.strokeText(str, 0, 0);
  ctx.fillStyle = color; ctx.fillText(str, 0, 0); ctx.restore();
}
// a sticker label: rounded pill, springs up from below its anchor
function pill(ctx, str, x, y, k, bg = C.accent, fg = C.ink, size = 64) {
  if (k <= 0) return;
  ctx.save(); ctx.font = font(size, 800, DISPLAY); const w = ctx.measureText(str).width + size * 0.9, h = size * 1.45;
  ctx.translate(x, y + (1 - k) * 140); ctx.scale(k, k); ctx.rotate(-0.04);
  rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = C.ink; ctx.save(); ctx.translate(6, 8); ctx.fill(); ctx.restore();
  rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, 0, 4); ctx.restore();
}
function vignette(ctx, a = 0.45) {
  const g = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.25, W / 2, H * 0.5, H * 0.78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const tg = ctx.createLinearGradient(0, 0, 0, H * 0.3); tg.addColorStop(0, 'rgba(0,0,0,.5)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = tg; ctx.fillRect(0, 0, W, H * 0.3);
}
// floating Z's from a sleeping head (seeded, pure)
function zzz(ctx, t, x, y, n = 3) {
  for (let i = 0; i < n; i++) { const p = ((t * 0.45 + i / n) % 1); const s = 46 + i * 14;
    shadowText(ctx, 'Z', x + p * 120 + Math.sin(p * 6 + i) * 18, y - p * 260, s * (0.6 + p * 0.6), '#ffffff', 800, DISPLAY, 1, 1, -0.2); ctx.globalAlpha = 1; }
}

// ---------------------------------------------------------------- captions (word by word, top of frame)
const KEY = new Set(['dos', 'tercios', 'vida', 'durmiendo', 'doce', 'dieciséis', 'horas', 'gatitos', 'mayores', 'quince', 'diez', 'dormido', 'cazadores', 'energía', 'velocidad', 'amanecer', 'anochecer', 'despertarte', 'tres']);
const DISP = { doce: '12', 'dieciséis': '16', quince: '15', 'diez...': '10…' };
const norm = (w) => w.toLowerCase().replace(/[^a-záéíóúñü]/g, '');
const groups = (() => { const toks = WORDS.map(([w, s, e]) => ({ w: (DISP[w] || w).replace('...', '…'), raw: w, s, e })); const out = []; let g = [];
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
// 1. hook: sleeping cat, "2/3" drops, ring fills to two thirds
function shot1(ctx, t, u) {
  const p = t / CUT[1];
  const pos = [logz(7.0, 4.6, p) * 0.36, lerp(3.5, 2.4, E.outCubic(p)), logz(7.0, 4.6, p)];
  G.renderSet(ctx, S.room, t, u, { cam: [pos, [0.3, 0.45, 0.2]] });
  vignette(ctx);
  const [hx, hy] = project(S.room, 0, 0, 0, S.room.cat.head); zzz(ctx, t, hx + 20, hy - 60);
  const k = springU(u, U(T.tercios) - 0.15, SPRING.bouncy); if (k <= 0) return;
  const cx = W / 2, cy = H * 0.68, r = 190 * k;
  shake(ctx, u, U(T.tercios), 0);
  ctx.save(); ctx.lineWidth = 44; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(20,16,40,.55)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, M.TAU); ctx.stroke();
  const f = (2 / 3) * E.inOutCubic(prog(t, T.tercios + 0.1, T.tercios + 1.0));
  if (f > 0) { ctx.strokeStyle = C.sleep; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + M.TAU * f); ctx.stroke(); }
  ctx.restore();
  const q = 0.18 * wobble(t - T.tercios, 2.4, 5);
  shadowText(ctx, '2/3', cx, cy + 6, 150 * k, C.white, 800, DISPLAY, 1 + q, 1 - q);
  pill(ctx, 'DE SU VIDA', cx, cy + 300, springU(u, U(T.tercios + 0.75), SPRING.bouncy), C.white, C.ink, 58);
}
const shake = (ctx, u, u0, amp) => M.shake(ctx, u, u0, amp);

// 2. clock: 24 h dial, 12 then 16 h asleep, shrinks into the next shot
function shot2(ctx, t, u) {
  const p = (t - CUT[1]) / (CUT[2] - CUT[1]);
  G.renderSet(ctx, S.room, t, u, { cam: [[lerp(1.3, 1.0, p), 1.6, lerp(3.4, 3.0, p)], [0.45, 0.55, 0.3]] });
  ctx.fillStyle = 'rgba(12,14,36,.58)'; ctx.fillRect(0, 0, W, H); vignette(ctx, 0.3);
  const exit = prog(t, CUT[2] - 0.32, CUT[2]), sc = exit > 0 ? logz(1, 0.02, E.inCubic(exit)) : 1;
  const enter = springU(u, 5, SPRING.bouncy);
  const cx = W / 2, cy = H * 0.6, r = 270;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(enter * sc, enter * sc); ctx.rotate((1 - enter) * -0.6);
  ctx.lineWidth = 56; ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, M.TAU); ctx.stroke();
  const h12 = 12 * springU(u, U(T.doce - 0.08), SPRING.snappy), h4 = 4 * springU(u, U(T.dieci - 0.08), SPRING.snappy);
  ctx.lineCap = 'butt'; ctx.strokeStyle = C.sleep; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + M.TAU * Math.max(0.001, h12) / 24); ctx.stroke();
  if (h4 > 0.01) { ctx.strokeStyle = C.accent; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2 + M.TAU * h12 / 24, -Math.PI / 2 + M.TAU * (h12 + h4) / 24); ctx.stroke(); }
  ctx.fillStyle = '#fff'; for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + i * M.TAU / 24; ctx.globalAlpha = i % 6 ? 0.4 : 1; ctx.beginPath(); ctx.arc(Math.cos(a) * (r - 70), Math.sin(a) * (r - 70), i % 6 ? 5 : 9, 0, M.TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  // hand sweeps with the fill
  const ha = -Math.PI / 2 + M.TAU * (h12 + h4) / 24; ctx.strokeStyle = '#fff'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ha) * (r - 100), Math.sin(ha) * (r - 100)); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, M.TAU); ctx.fill();
  ctx.restore();
  if (exit < 0.3) {
    const n = t < T.doce - 0.1 ? '24 h' : t < T.dieci - 0.05 ? `${Math.round(h12)} h` : `12–${Math.round(12 + h4)} h`;
    const pk = 0.16 * wobble(t - (t < T.dieci ? T.doce : T.dieci), 2.6, 6);
    shadowText(ctx, n, cx, cy - r - 150, 130, C.white, 800, DISPLAY, 1 + pk, 1 - pk);
    pill(ctx, 'AL DÍA', cx, cy + r + 140, springU(u, U(T.dia - 0.05), SPRING.bouncy), C.accent, C.ink, 60);
  }
}

// 3. kittens and old cats sleep even more
function shot3(ctx, t, u) {
  const p = (t - CUT[2]) / (CUT[3] - CUT[2]);
  G.renderSet(ctx, S.kit, t, u, { cam: [[lerp(-0.3, 0.3, E.inOutSine(p)), 2.0, logz(6.4, 5.6, p)], [0, 0.4, 0]] });
  vignette(ctx);
  const [kx, ky] = project(S.kit, -0.9, 0, 0.3), [ox, oy] = project(S.kit, 0.9, 0, -0.2);
  pill(ctx, 'GATITOS', kx, ky + 110, springU(u, U(T.gatitos - 0.05), SPRING.bouncy), C.white, C.ink, 68);
  pill(ctx, 'MAYORES', ox, oy + 110, springU(u, U(T.mayores - 0.05), SPRING.bouncy), C.white, C.ink, 68);
  const k = springU(u, U(T.mas - 0.08), SPRING.wobbly);
  if (k > 0) { const q = 0.22 * wobble(t - T.mas, 2.2, 4); shadowText(ctx, '+ HORAS', W / 2, H * 0.36, 150 * k, C.accent, 800, DISPLAY, 1 + q, 1 - q, -0.05); }
  const [hx, hy] = project(S.kit, 0, 0, 0, S.kit.old.head); zzz(ctx, t + 0.3, hx, hy - 40, 2);
}

// 4. fifteen years -> ten asleep; block 10 grows into the next shot
function shot4(ctx, t, u) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2f6b'); g.addColorStop(1, '#141634'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const cols = 3, bw = 230, bh = 150, gx = 36, gy = 34, x0 = (W - (cols * bw + (cols - 1) * gx)) / 2, y0 = 640;
  const grow = prog(t, CUT[4] - 0.38, CUT[4]);
  const title = springU(u, 15, SPRING.bouncy);
  if (title > 0 && grow < 0.2) shadowText(ctx, t < T.diez ? '15 AÑOS' : '10 AÑOS', W / 2, 540 + (1 - title) * 80, 110 * title, t < T.diez ? C.white : C.accent);
  for (let i = 0; i < 15; i++) {
    const c = i % cols, r = Math.floor(i / cols); let x = x0 + c * (bw + gx), y = y0 + r * (bh + gy);
    const k = springU(u, 14.85 + i * 0.09, SPRING.bouncy); if (k <= 0) continue;
    const blue = i < 10 && t > T.diez + i * 0.05;
    const yy = y - (1 - k) * 700;
    let w = bw, h = bh, X = x, Y = yy;
    if (grow > 0) { if (i === 9) { const s = logz(1, 24, E.inCubic(grow)); w = bw * s; h = bh * s; X = W / 2 - w / 2 + (x + bw / 2 - W / 2) * (1 - grow); Y = H * 0.55 - h / 2 + (yy + bh / 2 - H * 0.55) * (1 - grow); } else { Y += E.inCubic(grow) * 1400 * (0.6 + M.hash01(i, 5) * 0.6); X += (x + bw / 2 - W / 2) * grow * 0.8; } }
    rrect(ctx, X, Y, w, h, 26); ctx.fillStyle = blue ? C.sleep : 'rgba(255,255,255,.9)'; ctx.fill(); ctx.globalAlpha = 1;
    if (grow < 0.2) { ctx.font = font(64, 800, DISPLAY); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = blue ? '#fff' : C.night; ctx.fillText(blue ? 'Zz' : String(i + 1), X + w / 2, Y + h / 2 + 4); }
  }
  pill(ctx, 'DORMIDO', W / 2, y0 + 5 * (bh + gy) + 70, grow > 0.1 ? 0 : springU(u, U(T.dormido - 0.05), SPRING.bouncy), C.accent, C.ink, 60);
}

// 5. why? one eye opens
function shot5(ctx, t, u) {
  const o = E.outBack(prog(t, T.que + 0.02, T.que + 0.25), 2);
  const p = (t - CUT[4]) / (CUT[5] - CUT[4]);
  G.renderSet(ctx, S.room, t, u, { cam: [[1.35, 1.3, logz(2.5, 2.2, p)], [0.55, 0.62, 0.45]], eyes: [o, 0] });
  vignette(ctx, 0.5);
  const k = springU(u, U(T.que), SPRING.wobbly); if (k > 0) shadowText(ctx, '?', W * 0.8, H * 0.29, 260 * k, C.accent, 800, DISPLAY, 1, 1, 0.18);
}

// 6. hunter: energy battery fills, pounce, landing shake + dust
function shot6(ctx, t, u) {
  const p = (t - CUT[5]) / (CUT[6] - CUT[5]);
  const jump = E.inOutSine(prog(t, T.lanzarse, T.velocidad)), land = t - T.velocidad;
  ctx.save(); M.shake(ctx, u, U(T.velocidad), 34);
  const camX = lerp(-0.2, 0.45, E.inOutSine(p)), camZ = logz(7.9, 5.8, p);
  const creep = E.inOutSine(prog(t, CUT[5], T.lanzarse - 0.15));
  G.renderSet(ctx, S.sav, t, u, { creep, jump: t < T.lanzarse ? 0 : jump, land, cam: [[camX, 1.25, camZ], [lerp(-0.1, 0.85, E.inOutSine(prog(t, T.lanzarse - 0.3, T.velocidad + 0.5))), 0.55, 0]] });
  ctx.restore();
  vignette(ctx, 0.35);
  // speed lines during the pounce
  if (jump > 0 && jump < 1) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineCap = 'round'; for (let i = 0; i < 9; i++) { const y = H * 0.42 + (M.hash01(i, 4) - 0.5) * 520, x = W * (0.1 + M.hash01(i, 7) * 0.5) - jump * 300, l = 140 + M.hash01(i, 9) * 160; ctx.lineWidth = 6 + M.hash01(i, 2) * 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - l, y); ctx.stroke(); } ctx.restore(); }
  pill(ctx, 'CAZADORES', W / 2, H * 0.72, t < T.guardaban - 0.1 ? springU(u, U(T.cazadores - 0.05), SPRING.bouncy) : Math.max(0, 1 - prog(t, T.guardaban - 0.1, T.guardaban + 0.1)), C.white, C.ink, 62);
  // battery
  const bk = springU(u, U(T.guardaban - 0.1), SPRING.bouncy) * (1 - prog(t, T.lanzarse + 0.05, T.lanzarse + 0.3));
  if (bk > 0) {
    const fillk = E.inOutCubic(prog(t, T.guardaban, T.lanzarse - 0.05)) * (1 - prog(t, T.lanzarse, T.lanzarse + 0.1));
    const bx = W / 2, by = H * 0.72, bw = 420, bh = 130;
    ctx.save(); ctx.translate(bx, by + (1 - bk) * 160); ctx.scale(bk, bk);
    rrect(ctx, -bw / 2 + 8, -bh / 2 + 10, bw, bh, 26); ctx.fillStyle = C.ink; ctx.fill();
    rrect(ctx, -bw / 2, -bh / 2, bw, bh, 26); ctx.fillStyle = '#fff'; ctx.fill();
    rrect(ctx, bw / 2 + 4, -26, 22, 52, 8); ctx.fill();
    const inner = (bw - 32) * fillk; if (inner > 2) { rrect(ctx, -bw / 2 + 16, -bh / 2 + 16, inner, bh - 32, 16); ctx.fillStyle = fillk > 0.95 ? C.accent : '#7fdc6a'; ctx.fill(); }
    ctx.font = font(56, 800, DISPLAY); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.ink; ctx.fillText('ENERGÍA', 0, 4);
    ctx.restore();
  }
  if (land > 0) { const k = springU(u, U(T.velocidad), SPRING.wobbly), q = 0.2 * wobble(land, 2.4, 4); if (t < T.justo + 0.6) shadowText(ctx, '¡ZAS!', W / 2, H * 0.66, 170 * k, C.accent, 800, DISPLAY, 1 + q, 1 - q, -0.08); }
}

// 7. dawn and dusk on the fence
function shot7(ctx, t, u) {
  const p = (t - CUT[6]) / (CUT[7] - CUT[6]);
  const ph = kfPh(t), act = Math.max(M.bump(t, T.amanecer + 0.3, 0.9), M.bump(t, T.anochecer + 0.3, 0.9));
  G.renderSet(ctx, S.dusk, t, u, { ph, act, cam: [[lerp(-0.7, 0.7, E.inOutSine(p)), 1.9, logz(6.6, 5.8, p)], [0, 2.0, 0]] });
  vignette(ctx, 0.35);
  const ka = springU(u, U(T.amanecer - 0.06), SPRING.snappy), kn = springU(u, U(T.anochecer - 0.06), SPRING.snappy);
  if (ka > 0) shadowText(ctx, 'AMANECER', lerp(-400, W * 0.5, ka), H * 0.66, 116, C.accent);
  if (kn > 0) shadowText(ctx, 'ANOCHECER', lerp(W + 400, W * 0.5, kn), H * 0.66 + 150, 116, '#9fb0ff');
}
const kfPh = (t) => M.kf(t, [[CUT[6], 0.02], [T.amanecer + 0.2, 0.12], [T.anochecer - 0.3, 0.86], [CUT[7], 0.98]]);

// 8. 3 a.m.: jump onto the bed, MIAU, person wakes
function shot8(ctx, t, u) {
  const p = (t - CUT[7]) / (END - CUT[7]);
  const t0 = CUT8B - 0.55, jump = E.inOutSine(prog(t, t0, t0 + 0.55)), land = t - (t0 + 0.55);
  const meow = t - T.despertarte;
  ctx.save(); M.shake(ctx, u, U(T.despertarte), 26);
  G.renderSet(ctx, S.bed, t, u, { jump, land, meow, wake: E.outBack(prog(t, T.despertarte + 0.15, T.despertarte + 0.45), 2), cam: t < CUT8B ? [[logz(6.2, 5.2, p), lerp(3.6, 3.1, p), lerp(2.6, 2.0, p)], [0.6, 1.0, -0.1]] : (() => { const q = (t - CUT8B) / (END - CUT8B); return [[logz(1.9, 1.6, q), lerp(3.0, 2.85, q), lerp(-0.75, -0.9, q)], [-0.45, 1.15, -1.45]]; })() });
  ctx.restore();
  vignette(ctx, 0.4);
  if (meow > 0) { const k = springU(u, U(T.despertarte), SPRING.wobbly), q = 0.22 * wobble(meow, 2.2, 3.5); shadowText(ctx, '¡MIAU!', W * 0.62, H * 0.27, 170 * k, C.accent, 800, DISPLAY, 1 + q, 1 - q, 0.1); }
  const kc = springU(u, U(T.tres - 0.05), SPRING.bouncy);
  if (kc > 0) { const q = 0.12 * wobble(t - T.tres, 2, 4); pill(ctx, '3:00 a. m.', W / 2, H * 0.8, kc, '#ff4a4a', '#fff', 70 * (1 + q)); }
}

const SHOTS = [shot1, shot2, shot3, shot4, shot5, shot6, shot7, shot8];

M.film({
  fonts: [font(100, 800, DISPLAY), font(84, 500, UI)],
  hits: HITS,
  shutter: 0.5,
  // SwiftShader renders 3-D in software: few sub-frames where motion is slow, more on the fast moments
  samples: (t) => (Math.abs(t - T.velocidad) < 0.9 || Math.abs(t - T.despertarte) < 0.9 || Math.abs(t - T.tercios) < 0.4 ? 4 : 2),
  async init() {
    await G.initGL({ exposure: 1.05 });
    S = { room: roomSet(), kit: kittenSet(), sav: savannaSet(), dusk: duskSet(), bed: bedroomSet() };
  },
  draw(ctx, u, t) {
    let i = 0; for (let k = 0; k < CUT.length; k++) if (t >= CUT[k]) i = k;
    SHOTS[i](ctx, t, u);
  },
  // captions after the motion-blur average, so a word change never ghosts two words on top of each other
  post(ctx, u, t) {
    captions(ctx, t);
    // end: a short dip to black on the last 0.35 s so the loop restart reads
    const f = prog(t, END - 0.35, END); if (f > 0) { ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(0, 0, W, H); }
  },
});
