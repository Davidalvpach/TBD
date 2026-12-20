// Tu cerebro esconde tu nariz (Motion Reel): pure function of time. window.seek(t) paints frame t.
// Cuts on the measured beat grid (docs/shotlist.md); accents inside a shot sit on the narrator's words.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { headSet } from './sets/head.js';
import { roomSet } from './sets/room.js';
import { eyeSet, EYE } from './sets/eye.js';

const { W, H, E, prog, lerp, clamp, springU, SPRING, wobble, font, rrect, U } = M;
const C = { accent: '#FFC53D', ink: '#16131f', white: '#ffffff', blue: '#7b8cff', red: '#ff4a4a', pink: '#ff8fb1', skin: '#ecac85' };
const DISPLAY = 'Display', UI = 'UI';

const WORDS = window.WORDS;
const norm = (w) => w.toLowerCase().replace(/[^a-záéíóúñü]/g, '');
const at = (w, n = 0) => { let k = 0; for (const x of WORDS) if (norm(x[0]) === w) { if (k++ === n) return x[1]; } throw new Error('word ' + w); };
const T = {
  nariz: at('nariz'), escondiendo: at('escondiendo'), vision: at('visión'), todo: at('todo'), cerebro2: at('cerebro', 1), borra: at('borra'), sirve: at('sirve'),
  unico: at('único'), punto: at('punto'), hueco: at('hueco'), sinvision: at('visión', 1), cerebro3: at('cerebro', 2), rellena: at('rellena'), inventando: at('inventando'),
  sea: at('sea'), realidad: at('realidad'), edicion: at('edición'), sabes: at('sabes'), nariz2: at('nariz', 1), dia: at('día'),
};
const PER = 0.666651, OFF = 0.00237, END = 27;
const TS = (b) => OFF + b * PER, ub = (t) => (t - OFF) / PER;
const CUT = [0, 6.5, 14.5, 16.5, 21.5, 26.5, 33].map(TS);
const WINK = TS(38);

const HITS = [
  [ub(T.nariz), 'arrow + sticker', 'pop', { pitch: 'E6' }],
  [ub(T.escondiendo), 'eraser', 'whoosh', { len: 0.5 }],
  [6.5, 'cut: Nico', 'tok'],
  [ub(T.vision) - 0.1, 'vision cones', 'riser', { len: 0.5 }],
  [ub(T.todo), 'nose glows', 'bell', { pitch: 'A5' }],
  [ub(T.cerebro2), 'brain pops', 'pop', { pitch: 'C6' }],
  [ub(T.borra), 'eraser in panel', 'whoosh', { len: 0.35 }],
  [ub(T.sirve), 'NO TE SIRVE stamp', 'thud'],
  [14.5, 'push into eye', 'riser', { len: 1.2 }],
  [16.5, 'cut: eyeball', 'whoosh', { len: 0.4 }],
  [ub(T.punto), 'blind spot ring', 'blip'],
  [ub(T.hueco), 'hole opens', 'sub'],
  [21.5, 'cut: hole in room', 'tok'],
  [ub(T.cerebro3), 'brain with brush', 'pop', { pitch: 'D6' }],
  [ub(T.rellena), 'brush strokes', 'whoosh', { len: 0.6, from: 2400, to: 900 }],
  [ub(T.inventando), 'INVENTANDO', 'tick'],
  [26.5, 'cut: editor', 'click'],
  [ub(T.sea) + 0.2, 'scissors snip', 'click'],
  [ub(T.realidad) + 0.5, 'REALIDAD crossed', 'tick'],
  [ub(T.edicion), 'EDICIÓN stamp', 'impact'],
  [33, 'cut: Nico front', 'tok'],
  [ub(T.nariz2), 'cross-eyed + sticker', 'boing'],
  [38, 'wink', 'bell', { pitch: 'E6' }],
];

// ---------------------------------------------------------------- 2D helpers
let S = {};
const V3 = (x, y, z) => new G.THREE.Vector3(x, y, z);
function project(set, v, obj) { const p = v.clone(); if (obj) { obj.updateMatrixWorld(); obj.localToWorld(p); } set.camera.updateMatrixWorld(); p.project(set.camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
const logz = (a, b, p) => a * (b / a) ** p;
function shadowText(ctx, str, x, y, size, color = C.white, sx = 1, sy = 1, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy); ctx.font = font(size, 800, DISPLAY); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.16; ctx.strokeStyle = C.ink; ctx.strokeText(str, 0, 0); ctx.fillStyle = color; ctx.fillText(str, 0, 0); ctx.restore();
}
function pill(ctx, str, x, y, k, bg = C.accent, fg = C.ink, size = 64, icon = false) {
  if (k <= 0) return;
  ctx.save(); ctx.font = font(size, 800, DISPLAY); const tw = ctx.measureText(str).width, iw = icon ? size * 1.3 : 0, w = tw + iw + size * 0.9, h = size * 1.45;
  ctx.translate(x, y + (1 - k) * 140); ctx.scale(k, k); ctx.rotate(-0.04);
  rrect(ctx, -w / 2 + 6, -h / 2 + 8, w, h, h / 2); ctx.fillStyle = C.ink; ctx.fill();
  rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  if (icon) noseIcon(ctx, -w / 2 + size * 0.4 + iw / 2, -2, size * 1.2, fg);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, iw / 2, 4); ctx.restore();
}
// a cartoon nose in profile (the emoji is not in our two faces)
function noseIcon(ctx, x, y, s, color) {
  // front-view doodle nose: a bridge line and the round tip with two nostril curls
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(-6, -46); ctx.quadraticCurveTo(-12, -10, -8, 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-36, 14); ctx.quadraticCurveTo(-42, 38, -20, 38); ctx.quadraticCurveTo(-10, 38, -6, 30); ctx.quadraticCurveTo(0, 44, 6, 30);
  ctx.quadraticCurveTo(10, 38, 20, 38); ctx.quadraticCurveTo(42, 38, 36, 14); ctx.stroke(); ctx.restore();
}
function brainIcon(ctx, x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s / 100, s / 100);
  const lobes = [[-40, -10, 34], [-14, -32, 34], [20, -30, 34], [44, -4, 32], [30, 24, 30], [-4, 26, 32], [-36, 20, 28]];
  ctx.fillStyle = C.ink; lobes.forEach(([lx, ly, r]) => { ctx.beginPath(); ctx.arc(lx + 5, ly + 7, r + 6, 0, M.TAU); ctx.fill(); });
  lobes.forEach(([lx, ly, r]) => { ctx.beginPath(); ctx.arc(lx, ly, r + 4, 0, M.TAU); ctx.fillStyle = C.ink; ctx.fill(); });
  lobes.forEach(([lx, ly, r]) => { ctx.beginPath(); ctx.arc(lx, ly, r, 0, M.TAU); ctx.fillStyle = C.pink; ctx.fill(); });
  ctx.strokeStyle = '#d95a86'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  [[-30, -20, -10, -8], [10, -38, 16, -14], [30, 6, 14, 18], [-24, 14, -6, 4], [2, -6, 2, 28]].forEach(([a, b, c, d]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo((a + c) / 2 + 10, (b + d) / 2 - 10, c, d); ctx.stroke(); });
  ctx.restore();
}
function eraser(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s / 100, s / 100);
  rrect(ctx, -46, -96, 92, 150, 18); ctx.fillStyle = C.ink; ctx.fill();
  rrect(ctx, -40, -90, 80, 90, 12); ctx.fillStyle = '#4a7bd6'; ctx.fill();
  rrect(ctx, -40, -4, 80, 52, 12); ctx.fillStyle = '#ff9fb5'; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-30, -80, 12, 70); ctx.restore();
}
function brush(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s / 100, s / 100);
  rrect(ctx, -10, -150, 20, 120, 8); ctx.fillStyle = '#b9773d'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke();
  rrect(ctx, -16, -36, 32, 22, 4); ctx.fillStyle = '#cfcfd6'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-16, -14); ctx.quadraticCurveTo(-18, 20, 0, 34); ctx.quadraticCurveTo(18, 20, 16, -14); ctx.closePath(); ctx.fillStyle = C.accent; ctx.fill(); ctx.stroke(); ctx.restore();
}
function stamp(ctx, str, x, y, k, t0, t, color = C.red, size = 110, rot = -0.12) {
  if (k <= 0) return;
  const q = 0.16 * wobble(t - t0, 2.6, 5), s = lerp(2.2, 1, E.outCubic(clamp(k)));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * (1 + q), s * (1 - q)); ctx.font = font(size, 800, DISPLAY);
  const w = ctx.measureText(str).width + size * 0.7, h = size * 1.35;
  ctx.lineWidth = 12; ctx.strokeStyle = color; rrect(ctx, -w / 2, -h / 2, w, h, 18); ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, 0, 6); ctx.restore();
}
function vignette(ctx, a = 0.4) {
  const g = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.25, W / 2, H * 0.5, H * 0.78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const tg = ctx.createLinearGradient(0, 0, 0, H * 0.3); tg.addColorStop(0, 'rgba(0,0,0,.5)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = tg; ctx.fillRect(0, 0, W, H * 0.3);
}
// your own nose seen from behind your eyes: a soft skin-coloured bridge rising from the bottom, clipped by an eraser edge
function ghostNoses(ctx, x0, y0, w, h, alpha, eraseX = -1e9) {
  if (alpha <= 0) return;
  ctx.save(); ctx.beginPath(); ctx.rect(Math.max(x0, eraseX), y0, w, h); ctx.clip();
  ctx.filter = `blur(${Math.round(w * 0.02)}px)`;
  const cx = x0 + w / 2, top = y0 + h * 0.7, bot = y0 + h * 1.02;
  const g = ctx.createLinearGradient(x0 + w * 0.25, 0, x0 + w * 0.75, 0);
  g.addColorStop(0, `rgba(190,120,90,${0.9 * alpha})`); g.addColorStop(0.5, `rgba(245,190,150,${0.88 * alpha})`); g.addColorStop(1, `rgba(170,105,80,${0.9 * alpha})`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - w * 0.05, top); ctx.quadraticCurveTo(cx, top - h * 0.02, cx + w * 0.05, top);
  ctx.bezierCurveTo(cx + w * 0.12, top + h * 0.12, cx + w * 0.3, bot - h * 0.06, cx + w * 0.34, bot); ctx.lineTo(cx - w * 0.34, bot);
  ctx.bezierCurveTo(cx - w * 0.3, bot - h * 0.06, cx - w * 0.12, top + h * 0.12, cx - w * 0.05, top); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- captions
const KEY = new Set(['nariz', 'cerebro', 'escondiendo', 'visión', 'borra', 'nada', 'punto', 'ciego', 'hueco', 'rellena', 'inventando', 'realidad', 'edición', 'día']);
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
// 1. POV hook: your own nose at the bottom of the frame, then erased
function shot1(ctx, t, u) {
  G.renderSet(ctx, S.room, t, u, { push: 0.3 * E.outCubic(t / CUT[1]) });
  const ex = t < T.escondiendo ? -1e9 : lerp(-200, W + 200, E.inOutCubic(prog(t, T.escondiendo, T.escondiendo + 0.6)));
  ghostNoses(ctx, 0, 0, W, H, 1, ex);
  vignette(ctx, 0.3);
  const k = springU(u, ub(T.nariz - 0.05), SPRING.bouncy) * (1 - prog(t, T.escondiendo - 0.1, T.escondiendo + 0.1));
  if (k > 0) {
    const bob = Math.sin(t * 9) * 10;
    ctx.save(); ctx.translate(W / 2, H * 0.6 + bob); ctx.scale(k, k); ctx.fillStyle = C.accent; ctx.strokeStyle = C.ink; ctx.lineWidth = 10; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-40, -120); ctx.lineTo(40, -120); ctx.lineTo(40, -20); ctx.lineTo(90, -20); ctx.lineTo(0, 70); ctx.lineTo(-90, -20); ctx.lineTo(-40, -20); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    pill(ctx, 'AHÍ ESTÁ', W / 2, H * 0.47, k, C.accent, C.ink, 76, true);
  }
  if (t >= T.escondiendo && t < T.escondiendo + 0.7) { const p = prog(t, T.escondiendo, T.escondiendo + 0.6); eraser(ctx, lerp(-200, W + 200, E.inOutCubic(p)), H * 0.86 + Math.sin(p * 30) * 25, 260, 0.5); }
}

// 2. Nico 3/4 with vision cones; a mini "what you see" panel gets the nose erased
function shot2(ctx, t, u) {
  const p = (t - CUT[1]) / (CUT[2] - CUT[1]);
  const cones = springU(u, ub(T.vision - 0.1), SPRING.snappy), glow = 1.2 * springU(u, ub(T.todo), SPRING.snappy) * (1 - prog(t, T.borra, T.borra + 0.25));
  const look = E.inOutCubic(prog(t, T.todo, T.todo + 0.4)) * (1 - E.inOutCubic(prog(t, T.sirve + 0.3, T.sirve + 0.7)));
  ctx.save(); M.shake(ctx, u, ub(T.sirve), 22);
  G.renderSet(ctx, S.head, t, u, { yaw: -0.55, cones, glow, expr: { look: [0.25 * look, -0.9 * look], cross: 0.5 * look, brow: 0.6 * look }, cam: [[1.5, 1.0, logz(8.2, 7.2, p)], [0.1, 1.0, 0]] });
  ctx.restore();
  vignette(ctx, 0.3);
  pill(ctx, 'CAMPO DE VISIÓN', W / 2, H * 0.84, springU(u, ub(T.vision - 0.05), SPRING.bouncy) * (1 - prog(t, T.cerebro2 - 0.2, T.cerebro2)), C.white, C.ink, 56);
  // inset panel: what Nico sees
  const pk = springU(u, ub(T.cerebro2 - 0.15), SPRING.bouncy); if (pk <= 0) return;
  const pw = 600, ph = 520, px = W - pw - 70, py = 520;
  ctx.save(); ctx.translate(px + pw / 2, py + ph / 2); ctx.scale(pk, pk); ctx.rotate(0.03); ctx.translate(-(px + pw / 2), -(py + ph / 2));
  rrect(ctx, px - 14 + 8, py - 14 + 10, pw + 28, ph + 28, 34); ctx.fillStyle = C.ink; ctx.fill();
  rrect(ctx, px - 14, py - 14, pw + 28, ph + 28, 34); ctx.fillStyle = C.white; ctx.fill();
  ctx.save(); rrect(ctx, px, py, pw, ph, 24); ctx.clip();
  // the room squeezed into the panel: renderSet honours the transform
  ctx.save(); ctx.translate(px, py); const sc = pw / W; ctx.scale(sc, sc); ctx.translate(0, -(H - ph / sc) / 2);
  G.renderSet(ctx, S.room, t, u, {}); ctx.restore();
  const ex = t < T.borra ? -1e9 : lerp(px - 60, px + pw + 60, E.inOutCubic(prog(t, T.borra, T.borra + 0.45)));
  ghostNoses(ctx, px, py, pw, ph, 1, ex);
  if (t >= T.borra && t < T.borra + 0.5) eraser(ctx, ex, py + ph * 0.9, 150, 0.5);
  ctx.restore();
  ctx.font = font(40, 800, DISPLAY); ctx.textAlign = 'center'; ctx.fillStyle = C.ink; rrect(ctx, px + pw / 2 - 150, py - 44, 300, 64, 32); ctx.fill(); ctx.fillStyle = C.white; ctx.fillText('LO QUE VES', px + pw / 2, py - 10);
  ctx.restore();
  brainIcon(ctx, px + 40, py + 30, 170 * springU(u, ub(T.cerebro2), SPRING.wobbly), -0.2 + Math.sin(t * 4) * 0.08);
  stamp(ctx, 'NO TE SIRVE', W / 2, H * 0.8, prog(t, T.sirve - 0.1, T.sirve + 0.08), T.sirve, t, C.red, 96);
}

// 3. push into Nico's eye (log zoom), iris fills the frame
function shot3(ctx, t, u) {
  const p = E.inCubic((t - CUT[2]) / (CUT[3] - CUT[2]));
  const z = logz(5.2, 0.62, p);
  G.renderSet(ctx, S.head, t, u, { yaw: 0, expr: { brow: 0.2 }, cam: [[lerp(0, 0.34, p), lerp(0.1, 0.2, p), z], [lerp(0, 0.34, Math.min(1, p * 1.6)), lerp(-0.1, 0.2, Math.min(1, p * 1.6)), 0]] });
  vignette(ctx, 0.35);
  const k = springU(u, ub(T.unico - 0.5), SPRING.bouncy) * (1 - prog(t, CUT[3] - 0.3, CUT[3] - 0.1));
  if (k > 0) shadowText(ctx, 'Y HAY MÁS…', W / 2, H * 0.78, 110 * k, C.accent);
}

// 4. cut-away eyeball: rays, the blind spot, the hole
function shot4(ctx, t, u) {
  const p = (t - CUT[3]) / (CUT[4] - CUT[3]);
  const start = springU(u, 16.5, SPRING.gentle);
  const ring = springU(u, ub(T.punto - 0.05), SPRING.bouncy);
  G.renderSet(ctx, S.eye, t, u, { yaw: lerp(-0.35, 0.25, E.inOutSine(p)), discGlow: ring * (0.6 + 0.4 * Math.sin(t * 10)), cam: [[0.2, 0.2, logz(6.0, 5.2, p) / Math.max(0.9, start)], [0.05, 0.0, 0]] });
  vignette(ctx, 0.35);
  const P = (v) => project(S.eye, V3(...v), S.eye.eye);
  // light rays through the lens to the back of the eye
  const rk = prog(t, CUT[3] + 0.15, CUT[3] + 0.9);
  [-0.55, -0.2, 0.2, 0.55].forEach((x0, i) => {
    const a = P([x0, 2.6, 0]), b = P([x0 * 0.3, 0.62, 0]), hitBlind = i === 0, c = P(hitBlind ? EYE.disc : [-x0 * 0.4, -0.95, 0]);
    const k = clamp(rk * 1.6 - i * 0.15); if (k <= 0) return;
    ctx.save(); ctx.strokeStyle = hitBlind ? C.accent : 'rgba(255,255,255,.9)'; ctx.lineWidth = hitBlind ? 10 : 7; ctx.lineCap = 'round'; ctx.setLineDash(hitBlind ? [] : [26, 14]);
    ctx.beginPath(); ctx.moveTo(...a); const k1 = clamp(k * 2); ctx.lineTo(lerp(a[0], b[0], k1), lerp(a[1], b[1], k1));
    if (k > 0.5) { const k2 = clamp(k * 2 - 1); ctx.lineTo(lerp(b[0], c[0], k2), lerp(b[1], c[1], k2)); } ctx.stroke(); ctx.restore();
  });
  const [dx, dy] = P(EYE.disc);
  if (ring > 0) {
    const r = 70 + 14 * Math.sin(t * 8);
    ctx.save(); ctx.lineWidth = 10; ctx.strokeStyle = C.accent; ctx.beginPath(); ctx.arc(dx, dy, r * ring, 0, M.TAU); ctx.stroke(); ctx.restore();
    const hk = springU(u, ub(T.hueco - 0.05), SPRING.snappy);
    if (hk > 0) { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(dx, dy, 58 * hk, 0, M.TAU); ctx.fill(); }
    pill(ctx, 'PUNTO CIEGO', W / 2, H * 0.78, ring, C.accent, C.ink, 70);
    pill(ctx, 'SIN VISIÓN', W / 2, H * 0.78 + 130, springU(u, ub(T.hueco), SPRING.bouncy), '#000', C.white, 60);
  }
}

// 5. the hole in your view, painted in by the brain
const HOLE = { x: W * 0.52, y: H * 0.62, r: 250 };
let holeCv = null;
function shot5(ctx, t, u) {
  const p = (t - CUT[4]) / (CUT[5] - CUT[4]);
  G.renderSet(ctx, S.room, t, u, { push: 0.3 + 0.2 * p });
  const paint = E.inOutSine(prog(t, T.rellena - 0.05, T.rellena + 1.3));
  if (!holeCv) { holeCv = document.createElement('canvas'); holeCv.width = W; holeCv.height = H; }
  const h = holeCv.getContext('2d'); h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, W, H);
  const open = springU(u, 21.5, SPRING.snappy);
  h.fillStyle = '#000'; h.beginPath(); h.arc(HOLE.x, HOLE.y, HOLE.r * open, 0, M.TAU); h.fill();
  // brush path: zig-zag strokes across the hole, erased from the mask as the brush moves
  const path = []; for (let i = 0; i <= 6; i++) { const yy = HOLE.y - HOLE.r + (i + 0.5) * (2 * HOLE.r / 7); path.push([HOLE.x + (i % 2 ? 1 : -1) * HOLE.r * 1.1, yy]); }
  const n = (path.length - 1) * paint; let tip = path[0];
  if (paint > 0) { h.globalCompositeOperation = 'destination-out'; h.lineWidth = 2 * HOLE.r / 7 + 30; h.lineCap = 'round'; h.lineJoin = 'round'; h.beginPath(); h.moveTo(...path[0]);
    for (let i = 1; i <= Math.ceil(n); i++) { const k = Math.min(1, n - (i - 1)); const a = path[i - 1], b = path[i]; tip = [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; h.lineTo(...tip); } h.stroke(); h.globalCompositeOperation = 'source-over'; }
  ctx.drawImage(holeCv, 0, 0);
  // the painted part is "invented": a faint warm tint inside the old hole
  if (paint > 0) { ctx.save(); ctx.beginPath(); ctx.arc(HOLE.x, HOLE.y, HOLE.r, 0, M.TAU); ctx.clip(); ctx.fillStyle = 'rgba(255,197,61,.16)'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.setLineDash([22, 16]); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(HOLE.x, HOLE.y, HOLE.r, 0, M.TAU); ctx.stroke(); ctx.restore(); }
  vignette(ctx, 0.3);
  const bk = springU(u, ub(T.cerebro3 - 0.1), SPRING.bouncy);
  if (bk > 0) {
    const bx = paint > 0 ? tip[0] : lerp(W + 200, HOLE.x + HOLE.r, bk), by = paint > 0 ? tip[1] : HOLE.y - HOLE.r;
    brush(ctx, bx, by, 170, 0.5 + Math.sin(t * 12) * 0.1 * (paint > 0 && paint < 1 ? 1 : 0));
    brainIcon(ctx, bx + 120, by - 190, 150, Math.sin(t * 5) * 0.12);
  }
  pill(ctx, 'INVENTANDO', W / 2, H * 0.86, springU(u, ub(T.inventando - 0.05), SPRING.bouncy), C.accent, C.ink, 68);
}

// 6. editor timeline: your view is an edit
function shot6(ctx, t, u) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#20244a'); g.addColorStop(1, '#0f1128'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const k0 = springU(u, 26.5, SPRING.snappy);
  // viewer
  const vx = 90, vy = 520, vw = W - 180, vh = 640;
  ctx.save(); ctx.translate(0, (1 - k0) * -300);
  rrect(ctx, vx - 12, vy - 12, vw + 24, vh + 24, 26); ctx.fillStyle = '#3a3f70'; ctx.fill();
  ctx.save(); rrect(ctx, vx, vy, vw, vh, 18); ctx.clip(); ctx.translate(vx, vy); const sc = vw / W; ctx.scale(sc, sc); ctx.translate(0, -(H - vh / sc) / 2);
  G.renderSet(ctx, S.room, t, u, { push: 0.5 }); ctx.restore();
  ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(vx + 40, vy + 40, 14 * (0.6 + 0.4 * Math.sin(t * 6)), 0, M.TAU); ctx.fill();
  ctx.restore();
  // timeline track with clips; the nose clip gets snipped out and falls
  const ty = 1290, th = 150, k1 = springU(u, 26.7, SPRING.snappy);
  ctx.save(); ctx.translate(0, (1 - k1) * 400);
  ctx.fillStyle = '#2a2e5a'; rrect(ctx, 50, ty - 30, W - 100, th + 60, 20); ctx.fill();
  const clips = [['#7fb7a4', 170], ['#e0645a', 150], ['NOSE', 150], ['#ffc53d', 170], ['#7b8cff', 160]];
  const snip = T.sea + 0.25, fall = prog(t, snip, snip + 0.9); let x = 80;
  clips.forEach(([c, w]) => {
    let X = x, Y = ty;
    if (c === 'NOSE' && t > snip) { Y += E.inQuad(fall) * 900; X += fall * 120; }
    ctx.save(); if (c === 'NOSE' && t > snip) { ctx.translate(X + w / 2, Y + th / 2); ctx.rotate(fall * 0.9); ctx.translate(-(X + w / 2), -(Y + th / 2)); }
    rrect(ctx, X, Y, w - 12, th, 14); ctx.fillStyle = c === 'NOSE' ? C.skin : c; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke();
    if (c === 'NOSE') noseIcon(ctx, X + (w - 12) / 2, Y + th / 2, 110, C.ink);
    ctx.restore(); x += w;
  });
  // playhead
  const ph = 80 + (W - 160) * ((t - CUT[5]) / (CUT[6] - CUT[5])); ctx.fillStyle = C.accent; ctx.fillRect(ph - 4, ty - 50, 8, th + 100);
  // scissors
  if (t > snip - 0.4 && t < snip + 0.5) { const sk = prog(t, snip - 0.4, snip), ox = 80 + 170 + 150 + 148; const open = Math.abs(Math.sin(sk * Math.PI * 2)) * 0.5;
    ctx.save(); ctx.translate(lerp(ox + 200, ox, E.outCubic(sk)), ty - 40); ctx.rotate(Math.PI / 2); ctx.strokeStyle = C.ink; ctx.lineWidth = 8; ctx.fillStyle = '#d7d7e0';
    [-1, 1].forEach((s) => { ctx.save(); ctx.rotate(s * open); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, s * 8); ctx.lineTo(0, s * 22); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(-40, s * 30, 26, 0, M.TAU); ctx.stroke(); ctx.restore(); }); ctx.restore(); }
  ctx.restore();
  // REALIDAD crossed out, EDICIÓN stamped
  const rk = springU(u, ub(T.realidad - 0.05), SPRING.bouncy);
  if (rk > 0 && t < T.edicion + 0.1) { shadowText(ctx, 'REALIDAD', W / 2, 840, 130 * rk, C.white); const ck = prog(t, T.realidad + 0.5, T.realidad + 0.75);
    if (ck > 0) { ctx.save(); ctx.strokeStyle = C.red; ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(W / 2 - 340, 870); ctx.lineTo(W / 2 - 340 + 680 * ck, 815); ctx.stroke(); ctx.restore(); } }
  stamp(ctx, 'EDICIÓN', W / 2, 840, prog(t, T.edicion - 0.1, T.edicion + 0.08), T.edicion, t, C.accent, 150, -0.08);
}

// 7. Nico stares at his own nose, cross-eyed; sticker; wink
function shot7(ctx, t, u) {
  const p = (t - CUT[6]) / (END - CUT[6]);
  const cross = E.outBack(prog(t, T.nariz2 - 0.1, T.nariz2 + 0.25), 2) * (1 - E.inOutCubic(prog(t, WINK - 0.35, WINK - 0.05)));
  const wink = M.bump(t, WINK + 0.25, 0.35);
  G.renderSet(ctx, S.head, t, u, { yaw: 0.05 * Math.sin(t * 1.3), glow: 1.3 * cross, expr: { cross, look: [0, -0.8 * cross], brow: 0.8 * cross + 0.3 * wink, blinkR: wink, mouth: cross > 0.5 && t < T.dia ? 1 : 0 }, cam: [[0, 0.0, logz(5.4, 4.3, p)], [0, -0.25, 0]] });
  vignette(ctx, 0.35);
  const sk = springU(u, ub(T.nariz2 - 0.05), SPRING.wobbly);
  if (sk > 0) { const q = 0.1 * wobble(t - T.nariz2, 2.2, 4); ctx.save(); ctx.translate(W / 2, H * 0.8); ctx.scale(1 + q, 1 - q); pill(ctx, '¿YA LA VES?', 0, 0, sk, C.accent, C.ink, 86, true); ctx.restore(); }
}

const SHOTS = [shot1, shot2, shot3, shot4, shot5, shot6, shot7];

M.film({
  fonts: [font(100, 800, DISPLAY), font(84, 500, UI)],
  hits: HITS,
  shutter: 0.5,
  samples: (t) => (Math.abs(t - T.sirve) < 0.6 || Math.abs(t - T.escondiendo - 0.3) < 0.5 || (t > CUT[2] && t < CUT[3]) || Math.abs(t - T.edicion) < 0.5 ? 4 : 2),
  async init() {
    await G.initGL({ exposure: 1.05 });
    S = { head: headSet(), room: roomSet(), eye: eyeSet() };
  },
  draw(ctx, u, t) {
    let i = 0; for (let k = 0; k < CUT.length; k++) if (t >= CUT[k]) i = k;
    SHOTS[i](ctx, t, u);
  },
  post(ctx, u, t) {
    captions(ctx, t);
    const f = prog(t, END - 0.35, END); if (f > 0) { ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(0, 0, W, H); }
  },
});
