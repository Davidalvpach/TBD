// ¿Aceptarías un millón por vivir un año en un centro comercial? (Motion Reel): pure function of time.
// Cuts and accents sit on the narrator's words (words.js); the lofi bed is measured in beats.json.
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { headSet } from './sets/head.js';

const { W, H, E, lerp, clamp, prog, SPRING, wobble, font, rrect, hash01 } = M;
const C = { accent: '#FFC53D', ink: '#16131f', white: '#ffffff', red: '#ff4a4a', green: '#3ddc84', blue: '#7b8cff', navy: '#141a3c', gold: '#f5b82e', purple: '#8a5cf5' };
const DISPLAY = 'Display', UI = 'UI';

const WORDS = window.WORDS;
const norm = (w) => w.toLowerCase().replace(/[^a-záéíóúñü0-9]/g, '');
const at = (w, n = 0) => { let k = 0; for (const x of WORDS) if (norm(x[0]) === w) { if (k++ === n) return x[1]; } throw new Error('word ' + w); };
const T = {
  repente: at('repente'), llama: at('llama'), mrbeast: at('mrbeast'), ofrece: at('ofrece'), millon: at('millón'), dolares: at('dólares'),
  ano: at('año'), centro: at('centro'), vacio: at('vacío'), baja: at('baja'), escuela: at('escuela'), renunciar: at('renunciar'), trabajo: at('trabajo'),
  sales: at('sales'), antes: at('antes'), pierdes: at('pierdes'), sueno: at('sueño'), camas: at('camas'), comida: at('comida'), gratis: at('gratis'),
  todo2: at('todo', 1), sexto: at('sexto'), sol: at('sol'), nadie: at('nadie'), contar: at('contar'), dia365: at('día', 1), n365: at('365'),
  aguantaste: at('aguantaste'), millon2: at('millón', 1), salir: at('salir'), sol2: at('sol', 1), cambio: at('cambió'), tu: at('tú'),
  amigos: at('amigos'), historias: at('historias'), pareja: at('pareja'), espero: at('esperó'), casa: at('casa'), dinero: at('dinero'),
  hacienda: at('hacienda'), ganaste: at('ganaste'), perdiste: at('perdiste'), ano2: at('año', 1), acept: at('aceptarías'),
};
const PER = 0.666691, OFF = 0.00073, END = 55.4;
const ub = (t) => (t - OFF) / PER;
const CUT = [0, 5.6, 11.22, 15.1, 19.1, 24.14, 29.5, 33.9, 40.18, 44.86, 50.3];
const FOOD = T.comida - 0.08, SKATE = T.todo2 - 0.08, FREEZE = T.ano2 + 0.05;
const sp = (t, t0, cfg = SPRING.snappy) => (t < t0 ? 0 : M.spring(t - t0, cfg));

const HITS = [
  [ub(T.repente), 'phone buzz', 'blip', { pitch: 'E6' }],
  [ub(T.llama), 'ring', 'blip', { pitch: 'A6' }],
  [ub(T.mrbeast), 'wake up', 'boing'],
  [ub(CUT[1]), 'cut: envelope', 'whoosh', { len: 0.3 }],
  [ub(T.millon), '$1,000,000', 'bell', { pitch: 'E6' }],
  [ub(T.dolares), 'cash rain', 'coins'],
  [ub(T.centro), 'mall reveal', 'swell', { len: 0.8 }],
  [ub(CUT[2]), 'cut: papers', 'click'],
  [ub(T.baja), 'BAJA form', 'whoosh', { len: 0.3 }],
  [ub(T.escuela), 'stamp', 'thud'],
  [ub(T.renunciar), 'RENUNCIA letter', 'whoosh', { len: 0.3 }],
  [ub(T.trabajo), 'badge drop', 'tok', { pitch: 'C5' }],
  [ub(CUT[3]) + 0.1, 'sign drops', 'thud'],
  [ub(T.pierdes), 'PIERDES TODO', 'impact'],
  [ub(CUT[4]), 'cut: MES 1', 'pop', { pitch: 'C6' }],
  [ub(T.camas), 'bed bounce', 'boing'],
  [ub(FOOD), 'whip to food court', 'whoosh', { len: 0.3 }],
  [ub(T.gratis), 'GRATIS', 'pop', { pitch: 'E6' }],
  [ub(SKATE), 'whip to skating', 'whoosh', { len: 0.35 }],
  [ub(CUT[5]), 'cut: MES 6', 'sub', { len: 0.8 }],
  [ub(T.sol), 'sun crossed', 'tok', { pitch: 'A4' }],
  [ub(T.nadie), 'call drops', 'blip', { pitch: 'C5' }],
  [ub(T.contar), 'tally marks', 'type', { len: 1.2 }],
  [ub(CUT[6]), 'cut: DÍA 365 alarm', 'impact'],
  [ub(T.aguantaste), 'confetti', 'crash', { len: 1.2 }],
  [ub(T.aguantaste) + 0.05, 'cash', 'coins'],
  [ub(T.millon2), 'ES TUYO', 'bell', { pitch: 'G6' }],
  [ub(T.salir) - 0.1, 'doors open', 'swell', { len: 0.6 }],
  [ub(T.sol2), 'sun glare', 'riser', { len: 0.5 }],
  [ub(T.cambio), 'street changed', 'pop', { pitch: 'A5' }],
  [ub(T.cambio) + 0.4, 'notifications', 'blip', { pitch: 'E6' }],
  [ub(CUT[8]), 'cut: group chat', 'click'],
  [ub(T.historias), 'photo', 'tick'],
  [ub(T.pareja), 'partner photo', 'thud', { pitch: 'C3' }],
  [ub(T.espero), 'phone lowers', 'whoosh', { len: 0.4 }],
  [ub(T.casa), 'mom hug', 'pop', { pitch: 'G5' }],
  [ub(T.dinero), 'balance counts', 'tick'],
  [ub(T.dinero) + 0.9, 'balance lands', 'bell', { pitch: 'C6' }],
  [ub(T.hacienda), 'Hacienda bite', 'thud'],
  [ub(T.ganaste), '+ $1,000,000', 'pop', { pitch: 'E6' }],
  [ub(T.perdiste), '- 1 AÑO', 'pop', { pitch: 'A4', to: 'E4' }],
  [ub(FREEZE), 'freeze frame', 'click'],
  [ub(T.acept - 0.3), '¿TÚ LO ACEPTARÍAS?', 'impact'],
];

// ---------------------------------------------------------------- 2D helpers
let S = {};
const ink = (ctx, w = 8) => { ctx.lineWidth = w; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; };
function pill(ctx, str, x, y, k, bg = C.accent, fg = C.ink, size = 64, rot = -0.04) {
  if (k <= 0) return;
  ctx.save(); ctx.font = font(size, 800, DISPLAY); const tw = ctx.measureText(str).width, w = tw + size * 0.9, h = size * 1.45;
  ctx.translate(x, y + (1 - k) * 140); ctx.scale(k, k); ctx.rotate(rot);
  rrect(ctx, -w / 2 + 6, -h / 2 + 8, w, h, h / 2); ctx.fillStyle = C.ink; ctx.fill();
  rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, 0, 4); ctx.restore();
}
function stamp(ctx, str, x, y, k, t0, t, color = C.red, size = 110, rot = -0.1) {
  if (k <= 0) return;
  const q = 0.16 * wobble(t - t0, 2.6, 5), s = lerp(2.2, 1, E.outCubic(clamp(k)));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * (1 + q), s * (1 - q)); ctx.font = font(size, 800, DISPLAY);
  const w = ctx.measureText(str).width + size * 0.7, h = size * 1.35;
  ctx.globalAlpha = clamp(k * 3);
  ctx.lineWidth = 12; ctx.strokeStyle = color; rrect(ctx, -w / 2, -h / 2, w, h, 18); ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, 0, 6); ctx.restore();
}
function vignette(ctx, a = 0.4) {
  const g = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.25, W / 2, H * 0.5, H * 0.78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const tg = ctx.createLinearGradient(0, 0, 0, H * 0.32); tg.addColorStop(0, 'rgba(0,0,0,.55)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = tg; ctx.fillRect(0, 0, W, H * 0.32);
}
function bg(ctx, top, bot) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function dim(ctx, a, col = '4,4,14') { if (a > 0) { ctx.fillStyle = `rgba(${col},${a})`; ctx.fillRect(0, 0, W, H); } }
const logz = (a, b, p) => a * (b / a) ** clamp(p);
// Nico standing in the foreground (head low in frame, props in the middle band)
const NEAR = (z = 8.2) => [[0, 0.1, z], [0, 1.75, 0]];
function nico(ctx, t, o) { G.renderSet(ctx, S.head, t, 0, Object.assign({ nobg: true, cam: NEAR() }, o)); }

function phone(ctx, x, y, w, h, rot, k, screen) {
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y + (1 - k) * 900); ctx.rotate(rot);
  rrect(ctx, -w / 2 + 10, -h / 2 + 14, w, h, w * 0.15); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
  rrect(ctx, -w / 2, -h / 2, w, h, w * 0.15); ctx.fillStyle = '#20222c'; ctx.fill(); ink(ctx, 9); ctx.stroke();
  ctx.save(); rrect(ctx, -w / 2 + 20, -h / 2 + 20, w - 40, h - 40, w * 0.11); ctx.clip(); screen(ctx, -w / 2 + 20, -h / 2 + 20, w - 40, h - 40); ctx.restore();
  rrect(ctx, -w * 0.12, -h / 2 + 32, w * 0.24, 20, 10); ctx.fillStyle = '#000'; ctx.fill();
  ctx.restore();
}
function cashRain(ctx, t, t0, n = 26, seed = 11) {
  const d = t - t0; if (d < 0) return;
  for (let i = 0; i < n; i++) { const st = hash01(i, seed) * 0.7, dd = d - st; if (dd < 0) continue;
    const x = 80 + hash01(i, seed + 1) * (W - 160), y = -120 + dd * 500 + 900 * dd * dd, rot = (hash01(i, seed + 2) - 0.5) * 6 * dd + (hash01(i, seed + 3) - 0.5); if (y > H + 150) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.6 + 0.4 * Math.abs(Math.cos(dd * 7 + i)));
    rrect(ctx, -80, -42, 160, 84, 10); ctx.fillStyle = '#5fbf7a'; ctx.fill(); ink(ctx, 6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, M.TAU); ctx.fillStyle = '#8fdba2'; ctx.fill();
    ctx.font = font(40, 800, DISPLAY); ctx.fillStyle = '#1f5e33'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 3);
    ctx.restore(); }
}
function confetti(ctx, t, t0, n = 70) {
  const d = t - t0; if (d < 0 || d > 3) return;
  const cols = [C.accent, C.red, C.green, C.blue, '#ff8fb1', '#ffffff'];
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (hash01(i, 41) - 0.5) * 2.2, v = 900 + 900 * hash01(i, 42);
    const x = W / 2 + Math.cos(a) * v * d, y = 1250 + Math.sin(a) * v * d + 1100 * d * d; if (y > H + 40) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(d * 9 * (hash01(i, 43) - 0.5) * 2); ctx.scale(1, Math.cos(d * 12 + i));
    ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-14, -8, 28, 16); ctx.restore(); }
}
function heart(ctx, x, y, s, col = C.red) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 18); ctx.bezierCurveTo(-36, -8, -18, -34, 0, -16); ctx.bezierCurveTo(18, -34, 36, -8, 0, 18); ctx.fill(); ctx.restore();
}
function sun(ctx, x, y, r, t, col = '#ffd54a') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.6); ctx.fillStyle = col;
  for (let i = 0; i < 10; i++) { ctx.rotate(M.TAU / 10); ctx.beginPath(); ctx.moveTo(-r * 0.16, -r * 1.2); ctx.lineTo(0, -r * 1.6); ctx.lineTo(r * 0.16, -r * 1.2); ctx.closePath(); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, M.TAU); ctx.fill(); ctx.restore();
}
function chip(ctx, t, label, t0, col = C.accent, prev = null) {
  const k = sp(t, t0, SPRING.bouncy); if (k <= 0) return;
  ctx.save(); ctx.translate(W / 2, 590); ctx.scale(k, k);
  ctx.font = font(76, 800, DISPLAY); const tw = ctx.measureText(label).width, w = tw + 90, hh = 118;
  rrect(ctx, -w / 2 + 6, -hh / 2 + 8, w, hh, 30); ctx.fillStyle = C.ink; ctx.fill();
  rrect(ctx, -w / 2, -hh / 2, w, hh, 30); ctx.fillStyle = '#0d0f1e'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
  const roll = prev ? 1 - E.outCubic(prog(t, t0 + 0.25, t0 + 0.5)) : 0;
  ctx.save(); rrect(ctx, -w / 2 + 8, -hh / 2 + 8, w - 16, hh - 16, 20); ctx.clip();
  ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 4 + roll * hh); if (roll > 0) ctx.fillText(prev, 0, 4 + (roll - 1) * hh);
  ctx.restore(); ctx.restore();
}

// ---------------------------------------------------------------- the mall (one-point perspective, 2D)
const VX = W / 2, VY = 1080;
const SHOPS = ['ROPA', 'CINE', 'TENIS', 'JUGUETES', 'MUEBLES', 'CAFÉ', 'LIBROS', 'PIZZA', 'GAMER'];
const SHOPCOL = ['#ff7a6b', '#7b8cff', '#3ddc84', '#ffc53d', '#ff8fb1', '#c98b5a', '#5ad1e6', '#f39b3c', '#b07bff'];
// o: { lit: 0..1 lights on, shut: shutters down, pan: horizontal scroll (px), skylight: sky colour }
function mall(ctx, t, o = {}) {
  const lit = o.lit ?? 1, pan = o.pan || 0;
  const P = (side, k, off) => [VX + pan * k + side * 540 * k, VY + off * k];
  // ceiling + skylight
  bg(ctx, '#f2e6d3', '#e3d3bb');
  const kf = 0.444;
  ctx.fillStyle = '#d8c6a8'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(...P(1, kf, -1080)); ctx.lineTo(...P(-1, kf, -1080)); ctx.closePath(); ctx.fill();
  // skylight strip
  ctx.fillStyle = o.sky || '#9fd8ff'; ctx.beginPath(); ctx.moveTo(VX + pan - 200, 0); ctx.lineTo(VX + pan + 200, 0); ctx.lineTo(VX + pan * kf + 200 * kf, VY - 1080 * kf); ctx.lineTo(VX + pan * kf - 200 * kf, VY - 1080 * kf); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(22,19,31,.35)'; ctx.lineWidth = 5; for (let i = 1; i < 6; i++) { const k = lerp(1, kf, i / 6); ctx.beginPath(); ctx.moveTo(VX + pan * k - 200 * k, VY - 1080 * k); ctx.lineTo(VX + pan * k + 200 * k, VY - 1080 * k); ctx.stroke(); }
  // floor with tiles
  ctx.fillStyle = '#cdb89a'; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W, H); ctx.lineTo(...P(1, kf, 840)); ctx.lineTo(...P(-1, kf, 840)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(80,60,40,.25)'; ctx.lineWidth = 3;
  for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(VX + pan + i * 180, H); ctx.lineTo(VX + pan * kf + i * 180 * kf, VY + 840 * kf); ctx.stroke(); }
  for (let i = 1; i < 8; i++) { const z = 1 + i * 0.18, k = 1 / z; ctx.beginPath(); ctx.moveTo(0, VY + 840 * k); ctx.lineTo(W, VY + 840 * k); ctx.stroke(); }
  // far wall: three levels of shops
  const fx0 = VX + pan * kf - 540 * kf, fw = 1080 * kf, fy0 = VY - 1080 * kf, fh = 1920 * kf;
  ctx.fillStyle = '#efe2cc'; ctx.fillRect(fx0, fy0, fw, fh);
  for (let lv = 0; lv < 3; lv++) for (let s = 0; s < 3; s++) {
    const x = fx0 + 14 + s * (fw - 28) / 3, y = fy0 + fh - (lv + 1) * fh / 3 + 18, w = (fw - 28) / 3 - 10, h = fh / 3 - 30, id = (lv * 3 + s + 4) % 9;
    shopFront(ctx, x, y, w, h, id, o.shut, lit, t);
  }
  // side walls
  [-1, 1].forEach((side) => {
    ctx.fillStyle = '#eadbc2'; ctx.beginPath(); ctx.moveTo(...P(side, 1, -1080)); ctx.lineTo(...P(side, kf, -1080)); ctx.lineTo(...P(side, kf, 840)); ctx.lineTo(...P(side, 1, 840)); ctx.closePath(); ctx.fill();
    const zs = [1, 1.38, 1.8, 2.25];
    for (let lv = 0; lv < 3; lv++) {
      const offB = 840 - lv * 640, offT = offB - 640;
      for (let s = 0; s < 3; s++) {
        const k0 = 1 / zs[s], k1 = 1 / zs[s + 1], id = (lv * 3 + s + (side > 0 ? 1 : 5)) % 9;
        const q = [P(side, k0, offT + 120), P(side, k1, offT + 120), P(side, k1, offB - 20), P(side, k0, offB - 20)];
        quadShop(ctx, q, id, o.shut, lit, t, side, P(side, k0, offT + 30), P(side, k1, offT + 30));
      }
      // balcony rail
      if (lv < 2) { const a = P(side, 1, offT + 10), b = P(side, kf, offT + 10); ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 18 * 1; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a[0], a[1] - 60); ctx.lineTo(b[0], b[1] - 60 * kf); ctx.stroke(); }
    }
  });
  // hanging lamps
  for (let i = 0; i < 4; i++) { const z = 1.15 + i * 0.35, k = 1 / z, [x, y] = P(0, k, -760); const on = lit > 0.5 || (o.flicker && hash01(Math.floor(t * 10) + i * 7, 3) > 0.7);
    ctx.strokeStyle = '#6b5a48'; ctx.lineWidth = 4 * k; ctx.beginPath(); ctx.moveTo(x, VY - 1080 * k); ctx.lineTo(x, y); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 46 * k, Math.PI, 0); ctx.fillStyle = '#5a4a3a'; ctx.fill();
    if (on) { const g = ctx.createRadialGradient(x, y + 10 * k, 0, x, y + 10 * k, 260 * k); g.addColorStop(0, 'rgba(255,236,170,.55)'); g.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = g; ctx.fillRect(x - 300 * k, y - 300 * k, 600 * k, 600 * k); } }
  dim(ctx, (1 - lit) * 0.62, '6,8,24');
}
function shopFront(ctx, x, y, w, h, id, shut, lit, t) {
  ctx.fillStyle = SHOPCOL[id]; ctx.fillRect(x, y, w, h * 0.2);
  ctx.font = font(Math.max(10, h * 0.13), 800, DISPLAY); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(SHOPS[id], x + w / 2, y + h * 0.1 + 1);
  ctx.fillStyle = shut ? '#9a9aa6' : (lit > 0.5 ? '#bfe6f2' : '#4a5a70'); ctx.fillRect(x + 4, y + h * 0.24, w - 8, h * 0.76);
  if (shut) { ctx.strokeStyle = 'rgba(60,60,70,.5)'; ctx.lineWidth = 2; for (let i = 1; i < 8; i++) { const yy = y + h * 0.24 + i * h * 0.095; ctx.beginPath(); ctx.moveTo(x + 4, yy); ctx.lineTo(x + w - 4, yy); ctx.stroke(); } }
}
function quadShop(ctx, q, id, shut, lit, t, side, s0, s1) {
  const poly = (pts, fill) => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  // sign band
  poly([s0, s1, q[1], q[0]], SHOPCOL[id]);
  // glass / shutter
  const inset = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  const g = [inset(q[0], q[1], 0.05), inset(q[1], q[0], 0.05), inset(q[2], q[3], 0.05), inset(q[3], q[2], 0.05)];
  poly(g, shut ? '#9a9aa6' : (lit > 0.5 ? '#bfe6f2' : '#4a5a70'));
  if (shut) { ctx.strokeStyle = 'rgba(60,60,70,.45)'; ctx.lineWidth = 3; for (let i = 1; i < 9; i++) { const a = inset(g[0], g[3], i / 9), b = inset(g[1], g[2], i / 9); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); } }
  else { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 8; const a = inset(g[0], g[1], 0.3), b = inset(g[3], g[2], 0.15); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(lerp(a[0], b[0], 0.6), lerp(a[1], b[1], 0.6)); ctx.stroke(); }
  // shop name on the sign band (skewed with the wall)
  const cx = (s0[0] + s1[0] + q[0][0] + q[1][0]) / 4, cy = (s0[1] + s1[1] + q[0][1] + q[1][1]) / 4, hh = Math.abs(q[0][1] - s0[1]);
  ctx.save(); ctx.translate(cx, cy); ctx.transform(1, (s1[1] - s0[1]) / (s1[0] - s0[0] || 1), 0, 1, 0, 0);
  ctx.font = font(Math.max(10, hh * 0.55), 800, DISPLAY); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const maxw = Math.abs(s1[0] - s0[0]) * 0.86, tw = ctx.measureText(SHOPS[id]).width; if (tw > maxw) ctx.scale(maxw / tw, 1); ctx.fillText(SHOPS[id], 0, 2); ctx.restore();
}

// ---------------------------------------------------------------- captions
const KEY = new Set(['mrbeast', 'millón', 'dólares', 'año', 'centro', 'comercial', 'vacío', 'baja', 'renunciar', 'pierdes', 'todo', 'sueño', 'gratis', 'sexto', 'nadie', 'días', '365', 'aguantaste', 'tuyo', 'sol', 'cambió', 'amigos', 'pareja', 'esperó', 'casa', 'hacienda', 'ganaste', 'perdiste', 'aceptarías']);
const groups = (() => { const toks = WORDS.map(([w, s, e]) => ({ w, raw: w, s, e })); const out = []; let g = [];
  toks.forEach((tk, i) => { g.push(tk); if (/[.,:…?!]$/.test(tk.w) || g.length >= 3 || (toks[i + 1] && toks[i + 1].s - tk.e > 0.35)) { out.push(g); g = []; } }); if (g.length) out.push(g); return out; })();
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
      ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(10,8,20,.6)'; ctx.strokeText(it.w.w, 0, 0);
      ctx.fillStyle = it.isCur ? '#fff' : (it.k ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.62)'); ctx.fillText(it.w.w, 0, 0); ctx.restore(); x += it.width + gap; });
    y += 118; });
}

// ---------------------------------------------------------------- shots
// 1. hook: asleep on his notes after the late shift; an unknown number calls
function shot1(ctx, t) {
  const awake = sp(t, T.mrbeast - 0.05, SPRING.bouncy), ring = t >= T.repente;
  bg(ctx, '#1a2150', '#0c1030');
  // window with moon, wall clock
  rrect(ctx, 90, 640, 330, 380, 16); ctx.fillStyle = '#0a1238'; ctx.fill(); ink(ctx, 10); ctx.stroke();
  ctx.beginPath(); ctx.arc(300, 740, 46, 0, M.TAU); ctx.fillStyle = '#f6efc8'; ctx.fill(); ctx.beginPath(); ctx.arc(322, 726, 42, 0, M.TAU); ctx.fillStyle = '#0a1238'; ctx.fill();
  for (let i = 0; i < 6; i++) { ctx.fillStyle = '#f6efc8'; ctx.fillRect(130 + hash01(i, 5) * 250, 670 + hash01(i, 6) * 300, 5, 5); }
  ctx.strokeStyle = C.ink; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(255, 640); ctx.lineTo(255, 1020); ctx.moveTo(90, 830); ctx.lineTo(420, 830); ctx.stroke();
  // desk lamp glow
  const g = ctx.createRadialGradient(560, 1300, 50, 560, 1300, 900); g.addColorStop(0, 'rgba(255,214,140,.35)'); g.addColorStop(1, 'rgba(255,214,140,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Nico: head down on the desk, then snaps up
  const pitch = lerp(0.55, -0.12, awake), z = logz(8.4, 7.6, t / CUT[1]);
  nico(ctx, t, { pitch, yaw: lerp(0.15, -0.25, awake), shirt: '#d8463c', collar: '#b5372f', badge: true, key: 2.0, hemi: 0.8, rimColor: '#ffd28a',
    expr: { blinkL: awake > 0.3 ? 0 : 1, blinkR: awake > 0.3 ? 0 : 1, brow: awake > 0.3 ? 0.95 : 0, mouth: awake > 0.3 ? 1 : 0, look: [0.6 * awake, 0.4 * awake] },
    cam: [[0, 0.1, z], [0, 1.75, 0]] });
  // desk + notes in front
  ctx.fillStyle = '#7a5236'; ctx.fillRect(0, 1700, W, 220); ink(ctx, 10); ctx.beginPath(); ctx.moveTo(0, 1700); ctx.lineTo(W, 1700); ctx.stroke();
  [[180, 1760, -0.12], [420, 1785, 0.06], [760, 1770, -0.04]].forEach(([x, y, r], i) => { ctx.save(); ctx.translate(x, y); ctx.rotate(r);
    ctx.fillStyle = '#fbf7ea'; ctx.fillRect(-150, -60, 300, 200); ink(ctx, 6); ctx.strokeRect(-150, -60, 300, 200);
    ctx.strokeStyle = 'rgba(60,80,160,.5)'; ctx.lineWidth = 4; for (let l = 0; l < 5; l++) { ctx.beginPath(); ctx.moveTo(-120, -30 + l * 30); ctx.lineTo(120 - hash01(l + i * 5, 9) * 80, -30 + l * 30); ctx.stroke(); } ctx.restore(); });
  // Zzz while asleep
  if (awake < 0.2) for (let i = 0; i < 3; i++) { const p = ((t * 0.6 + i / 3) % 1); ctx.save(); ctx.globalAlpha = Math.sin(p * Math.PI) * (1 - awake * 5); ctx.font = font(60 + i * 10, 800, DISPLAY); ctx.fillStyle = '#cfd6ff'; ctx.textAlign = 'center'; ctx.fillText('z', 700 + p * 120 + i * 20, 1150 - p * 260); ctx.restore(); }
  // phone on its stand: buzzes, then rings with "Número desconocido"
  const buzz = ring ? 7 * Math.sin(t * 90) * (Math.sin(t * 9) > 0 ? 1 : 0.2) : 0, pk = sp(t, 0.3, SPRING.gentle);
  phone(ctx, 780 + buzz, 960, 330, 600, 0.06, pk, (c, x, y, w, h) => {
    c.fillStyle = ring ? '#14243a' : '#0b0d16'; c.fillRect(x, y, w, h);
    if (!ring) { c.font = font(64, 800, DISPLAY); c.fillStyle = 'rgba(255,255,255,.8)'; c.textAlign = 'center'; c.fillText('2:47', x + w / 2, y + h * 0.3); return; }
    const cx = x + w / 2; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) { const p = ((t - T.repente) * 1.2 + i / 3) % 1; c.beginPath(); c.arc(cx, y + h * 0.3, 60 + p * 90, 0, M.TAU); c.strokeStyle = `rgba(61,220,132,${0.6 * (1 - p)})`; c.lineWidth = 6; c.stroke(); }
    c.beginPath(); c.arc(cx, y + h * 0.3, 62, 0, M.TAU); c.fillStyle = '#3a4a66'; c.fill();
    c.font = font(80, 800, DISPLAY); c.fillStyle = '#fff'; c.fillText('?', cx, y + h * 0.3 + 4);
    c.font = font(34, 800, DISPLAY); c.fillText('Número', cx, y + h * 0.53); c.fillText('desconocido', cx, y + h * 0.53 + 42);
    c.font = font(24, 500, UI); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillText('llamada entrante', cx, y + h * 0.53 + 84);
    [[-1, C.red], [1, C.green]].forEach(([s, col]) => { c.beginPath(); c.arc(cx + s * 70, y + h * 0.86, 38, 0, M.TAU); c.fillStyle = col; c.fill(); });
  });
  vignette(ctx, 0.35);
}

// 2. the offer: a golden envelope, a million, then the empty mall behind it
function envelope(ctx, x, y, s, open, card, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const w = 600, h = 390;
  // back
  rrect(ctx, -w / 2, -h / 2, w, h, 18); ctx.fillStyle = '#d99a1e'; ctx.fill(); ink(ctx, 9); ctx.stroke();
  if (open > 0.5) {
  // flap: folds up (scaleY from 1 to -1)
  const fy = Math.cos(open * Math.PI);
  ctx.save(); ctx.translate(0, -h / 2 + 6); ctx.scale(1, fy); ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(0, 230); ctx.lineTo(w / 2, 0); ctx.closePath(); ctx.fillStyle = fy > 0 ? '#ffc53d' : '#e8a020'; ctx.fill(); ink(ctx, 9 / Math.max(0.3, Math.abs(fy))); ctx.stroke(); ctx.restore();
  }
  // card rising out
  if (card > 0) { const cy = -card * 250; ctx.save(); ctx.beginPath(); ctx.rect(-w / 2 - 50, -h / 2 - 520, w + 100, h / 2 + 520 + 60); ctx.clip();
    rrect(ctx, -w / 2 + 30, -h / 2 + 20 + cy, w - 60, h - 30, 16); ctx.fillStyle = '#fffaf0'; ctx.fill(); ink(ctx, 7); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = font(104, 800, DISPLAY); ctx.fillStyle = '#1f7a3e'; ctx.fillText('$1,000,000', 0, -h / 2 + 140 + cy);
    ctx.font = font(36, 500, UI); ctx.fillStyle = C.ink; ctx.fillText('por vivir 1 año aquí', 0, -h / 2 + 230 + cy); ctx.restore(); }
  // front pocket
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2 + 10); ctx.lineTo(0, 30); ctx.lineTo(w / 2, -h / 2 + 10); ctx.lineTo(w / 2, h / 2 - 18); ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - 18, h / 2); ctx.lineTo(-w / 2 + 18, h / 2); ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - 18); ctx.closePath();
  const gg = ctx.createLinearGradient(0, -h / 2, 0, h / 2); gg.addColorStop(0, '#ffd35a'); gg.addColorStop(1, '#f0a81e'); ctx.fillStyle = gg; ctx.fill(); ink(ctx, 9); ctx.stroke();
  if (open <= 0.5) {
  // flap: folds up (scaleY from 1 to -1)
  const fy = Math.cos(open * Math.PI);
  ctx.save(); ctx.translate(0, -h / 2 + 6); ctx.scale(1, fy); ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(0, 230); ctx.lineTo(w / 2, 0); ctx.closePath(); ctx.fillStyle = fy > 0 ? '#ffc53d' : '#e8a020'; ctx.fill(); ink(ctx, 9 / Math.max(0.3, Math.abs(fy))); ctx.stroke(); ctx.restore();
  }
  // wax seal
  if (open < 0.5) { ctx.beginPath(); ctx.arc(0, -h / 2 + 6 + 230 * fy, 44, 0, M.TAU); ctx.fillStyle = C.red; ctx.fill(); ink(ctx, 6); ctx.stroke(); ctx.font = font(50, 800, DISPLAY); ctx.fillStyle = '#ffd0c8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, -h / 2 + 10 + 230 * fy); }
  ctx.restore();
}
function shot2(ctx, t) {
  const reveal = E.inOutCubic(prog(t, T.centro - 0.15, T.centro + 0.45));
  bg(ctx, '#2b1d5c', '#120c30');
  // light rays behind the envelope
  ctx.save(); ctx.translate(W / 2, 900); ctx.rotate(t * 0.25); for (let i = 0; i < 12; i++) { ctx.rotate(M.TAU / 12); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-90, -1300); ctx.lineTo(90, -1300); ctx.closePath(); ctx.fillStyle = 'rgba(255,197,61,.08)'; ctx.fill(); } ctx.restore();
  if (reveal > 0) { ctx.save(); ctx.globalAlpha = reveal; mall(ctx, t, { lit: 1, shut: true }); ctx.restore(); }
  const amazed = t > T.millon;
  nico(ctx, t, { yaw: 0.05 * Math.sin(t * 1.3), pitch: -0.1, expr: { look: [0, 0.7], brow: amazed ? 0.9 : 0.4, mouth: amazed && t < T.centro ? 1 : 0 }, cam: [[0, 0.1, logz(8.0, 7.4, (t - CUT[1]) / 5.6)], [0, 1.75, 0]], rimColor: '#ffcf6b' });
  const ek = sp(t, CUT[1] - 0.05, SPRING.bouncy), open = E.inOutCubic(prog(t, T.ofrece, T.ofrece + 0.35)), card = E.outBack(prog(t, T.millon - 0.25, T.millon + 0.15));
  const ey = lerp(1010, 900, reveal), es = lerp(1, 0.78, reveal) * ek, q = 0.05 * wobble(t - T.millon, 2.5, 5);
  envelope(ctx, W / 2, ey + (1 - ek) * 600, es * (1 + q), open, card, t);
  cashRain(ctx, t, T.dolares - 0.05, 16, 11);
  pill(ctx, '1 AÑO', W * 0.76, 1130, sp(t, T.ano - 0.05, SPRING.bouncy) * (1 - prog(t, T.centro, T.centro + 0.2)), C.accent, C.ink, 64, 0.06);
  pill(ctx, 'VACÍO', W * 0.24, 1180, sp(t, T.vacio - 0.05, SPRING.bouncy), '#ffffff', C.ink, 60, -0.06);
  vignette(ctx, 0.3);
}

// 3. the price: a leave-of-absence form for school and a resignation letter for work
function paper(ctx, x, y, w, h, rot, k, draw) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(lerp(1.3, 1, k), lerp(1.3, 1, k)); ctx.globalAlpha = clamp(k * 2);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-w / 2 + 14, -h / 2 + 18, w, h);
  ctx.fillStyle = '#fffdf6'; ctx.fillRect(-w / 2, -h / 2, w, h); ink(ctx, 7); ctx.strokeRect(-w / 2, -h / 2, w, h);
  draw(ctx, w, h); ctx.restore();
}
function lines(ctx, w, y0, n, seed, step = 38) { ctx.strokeStyle = 'rgba(22,19,31,.28)'; ctx.lineWidth = 8; ctx.lineCap = 'round'; for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.moveTo(-w / 2 + 50, y0 + i * step); ctx.lineTo(w / 2 - 50 - hash01(i, seed) * 120, y0 + i * step); ctx.stroke(); } }
function signature(ctx, x, y, p, seed) {
  if (p <= 0) return; ctx.save(); ctx.strokeStyle = '#2140a8'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath();
  const n = 40; for (let i = 0; i <= n * p; i++) { const u = i / n, xx = x - 110 + u * 220, yy = y + Math.sin(u * 22 + seed) * 22 * (1 - u * 0.5) + Math.cos(u * 9) * 8; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); ctx.restore();
}
function shot3(ctx, t) {
  bg(ctx, '#3a2a55', '#1a1236');
  // desk surface
  ctx.fillStyle = '#7a5236'; ctx.fillRect(0, 640, W, H - 640); ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 4; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(0, 700 + i * 110 + Math.sin(i) * 20); ctx.bezierCurveTo(300, 690 + i * 110, 700, 730 + i * 110, W, 700 + i * 110); ctx.stroke(); }
  const k1 = sp(t, CUT[2] + 0.12, SPRING.snappy), k2 = sp(t, T.renunciar - 0.2, SPRING.snappy);
  paper(ctx, 330 - (1 - k1) * 500, 1080, 500, 680, -0.08, k1, (c, w, h) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = C.blue; c.beginPath(); c.arc(0, -h / 2 + 80, 40, 0, M.TAU); c.fill();
    c.font = font(26, 500, UI); c.fillStyle = C.ink; c.fillText('UNIVERSIDAD', 0, -h / 2 + 150);
    c.font = font(50, 800, DISPLAY); c.fillText('BAJA', 0, -h / 2 + 215); c.fillText('TEMPORAL', 0, -h / 2 + 270);
    lines(c, w, -h / 2 + 340, 5, 3); signature(c, 60, h / 2 - 70, prog(t, T.baja + 0.2, T.escuela + 0.2), 1);
  });
  stamp(ctx, 'BAJA', 300, 1260, prog(t, T.escuela - 0.08, T.escuela + 0.06), T.escuela, t, C.red, 80, -0.25);
  paper(ctx, 760 + (1 - k2) * 500, 1260, 480, 640, 0.07, k2, (c, w, h) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(54, 800, DISPLAY); c.fillStyle = C.ink; c.fillText('RENUNCIA', 0, -h / 2 + 90);
    c.font = font(26, 500, UI); c.fillText('A quien corresponda:', 0, -h / 2 + 160);
    lines(c, w, -h / 2 + 220, 6, 7); c.font = font(26, 500, UI); c.fillText('Atte.', -120, h / 2 - 110);
    signature(c, 40, h / 2 - 70, prog(t, T.renunciar + 0.3, T.trabajo + 0.3), 4);
  });
  // the work name badge drops on top
  const bk = prog(t, T.trabajo - 0.15, T.trabajo + 0.05);
  if (bk > 0) { const by = lerp(-200, 1560, E.inQuad(bk)), sq = 0.12 * wobble(t - T.trabajo - 0.05, 3, 6);
    ctx.save(); ctx.translate(560, by); ctx.rotate(-0.18); ctx.scale(1 + sq, 1 - sq);
    rrect(ctx, -140, -80, 280, 160, 18); ctx.fillStyle = '#d8463c'; ctx.fill(); ink(ctx, 7); ctx.stroke();
    rrect(ctx, -120, -30, 240, 90, 10); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.font = font(48, 800, DISPLAY); ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('NICO', 0, 18);
    ctx.font = font(24, 800, DISPLAY); ctx.fillStyle = '#fff'; ctx.fillText('STAFF', 0, -55); ctx.restore(); }
  vignette(ctx, 0.35);
}

// 4. the rule: one red sign drops; leave a day early and you lose everything
function shot4(ctx, t) {
  mall(ctx, t, { lit: 0.7, shut: true });
  dim(ctx, 0.25, '40,0,10');
  nico(ctx, t, { yaw: -0.05, pitch: -0.15, expr: { look: [0, 0.8], brow: t > T.pierdes ? -0.8 : -0.3, mouth: t > T.pierdes ? 1 : 0, blinkL: M.bump(t, 16.4, 0.1), blinkR: M.bump(t, 16.4, 0.1) }, cam: [[0, 0.1, logz(8.2, 7.2, (t - CUT[3]) / 4)], [0, 1.75, 0]] });
  const drop = sp(t, CUT[3] + 0.05, SPRING.wobbly), y = lerp(-500, 930, drop), lose = t >= T.pierdes, sh = lose ? 14 * wobble(t - T.pierdes, 5, 6) : 0;
  ctx.save(); ctx.translate(W / 2 + sh, y); ctx.rotate(0.03 * wobble(t - CUT[3] - 0.3, 1.2, 2));
  ctx.strokeStyle = '#555'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-260, -260); ctx.lineTo(-260, -1400); ctx.moveTo(260, -260); ctx.lineTo(260, -1400); ctx.stroke();
  rrect(ctx, -420, -270, 840, 540, 30); ctx.fillStyle = '#c62828'; ctx.fill(); ink(ctx, 12); ctx.stroke();
  rrect(ctx, -390, -240, 780, 480, 20); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = font(44, 800, DISPLAY); ctx.fillText('REGLA ÚNICA', 0, -175);
  ctx.font = font(62, 800, DISPLAY); ctx.fillText('SI SALES', 0, -85); ctx.fillText('1 DÍA ANTES', 0, -15);
  ctx.font = font(44, 500, UI); ctx.fillStyle = '#ffd0d0'; ctx.fillText('=', 0, 50);
  if (lose) { const k = E.outBack(prog(t, T.pierdes, T.pierdes + 0.2)); ctx.save(); ctx.translate(0, 140); ctx.scale(k, k); ctx.font = font(78, 800, DISPLAY); ctx.fillStyle = C.accent; ctx.fillText('PIERDES TODO', 0, 0); ctx.restore(); }
  ctx.restore();
  stamp(ctx, '$0', W * 0.8, 1300, prog(t, T.pierdes + 0.25, T.pierdes + 0.4), T.pierdes + 0.3, t, C.red, 120, 0.12);
  vignette(ctx, 0.4);
}

// 5. month 1: a dream. Sleeping in the furniture store, free food, skating the halls
function shot5(ctx, t) {
  const w1 = E.inOutCubic(prog(t, FOOD - 0.18, FOOD + 0.18)), w2 = E.inOutCubic(prog(t, SKATE - 0.18, SKATE + 0.18));
  // bed (top-down): whip left into the food court
  if (w1 < 1) {
    ctx.save(); ctx.translate(-w1 * W, 0);
    ctx.fillStyle = '#b98a5e'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = 'rgba(0,0,0,.1)'; ctx.lineWidth = 6; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(i * 90, 0); ctx.lineTo(i * 90, H); ctx.stroke(); }
    const bounce = 30 * wobble(t - T.camas, 2.4, 4);
    ctx.save(); ctx.translate(0, bounce);
    rrect(ctx, 60, 760, W - 120, 1000, 40); ctx.fillStyle = '#5a3a28'; ctx.fill(); ink(ctx, 10); ctx.stroke();
    rrect(ctx, 90, 790, W - 180, 940, 30); ctx.fillStyle = '#f4efe6'; ctx.fill();
    rrect(ctx, 50, 840, 480, 540, 60); ctx.fillStyle = '#ffffff'; ctx.fill(); ink(ctx, 6); ctx.stroke();
    ctx.restore();
    ctx.restore();
    // Nico lying on the pillow (head roll 90deg = seen from above)
    const ox = -w1 * W;
    G.renderSet(ctx, S.head, t, 0, { nobg: true, roll: Math.PI / 2 + 0.05 * Math.sin(t * 1.5), pos: [0, 0, 0], expr: { blinkL: 1, blinkR: 1, brow: 0.3, mouth: 0 }, cam: [[1.25 - ox / 188, 0.8, 14], [1.25 - ox / 188, 0.8, 0]], key: 2.2 });
    ctx.save(); ctx.translate(ox, bounce);
    // blanket over the body
    rrect(ctx, 545, 800, W - 635, 920, 40); ctx.fillStyle = C.blue; ctx.fill(); ink(ctx, 8); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 10; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(590, 880 + i * 170); ctx.lineTo(W - 140, 880 + i * 170); ctx.stroke(); }
    rrect(ctx, 545, 800, 80, 920, 30); ctx.fillStyle = '#ffffff'; ctx.fill(); ink(ctx, 6); ctx.stroke();
    // price tag on a string
    ctx.save(); ctx.translate(W - 200, 1640); ctx.rotate(0.15 * Math.sin(t * 2)); ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(0, 0); ctx.stroke();
    rrect(ctx, -110, 0, 220, 110, 14); ctx.fillStyle = C.accent; ctx.fill(); ink(ctx, 6); ctx.stroke(); ctx.font = font(30, 800, DISPLAY); ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('EXHIBICIÓN', 0, 34); ctx.font = font(40, 800, DISPLAY); ctx.fillText('$0', 0, 78); ctx.restore();
    // zzz
    for (let i = 0; i < 3; i++) { const p = ((t * 0.7 + i / 3) % 1); ctx.save(); ctx.globalAlpha = Math.sin(p * Math.PI); ctx.font = font(64 + i * 10, 800, DISPLAY); ctx.fillStyle = '#ffffff'; ctx.lineWidth = 8; ctx.strokeStyle = C.ink; ctx.textAlign = 'center'; const zx = 430 + p * 140, zy = 920 - p * 180; ctx.strokeText('z', zx, zy); ctx.fillText('z', zx, zy); ctx.restore(); }
    ctx.restore();
  }
  // food court + skating share the mall; the skate whip pans the whole hall
  if (w1 > 0) {
    ctx.save(); ctx.translate((1 - w1) * W, 0);
    const pan = -(t > SKATE ? (t - SKATE) * 900 : 0);
    mall(ctx, t, { lit: 1, shut: false, pan: (((pan + 800) % 1600) + 1600) % 1600 - 800 });
    if (w2 < 1) {
      // food court: Nico with food orbiting
      nico(ctx, t, { yaw: 0.1 * Math.sin(t * 3), expr: { mouth: 1, brow: 0.8, look: [0.3 * Math.sin(t * 4), 0.4] }, cam: NEAR(7.6), pos: [-w2 * 4, 0, 0] });
      const items = ['burger', 'pizza', 'soda', 'fries', 'donut'];
      items.forEach((it, i) => { const a = t * 1.8 + i * M.TAU / items.length, k = sp(t, FOOD + i * 0.06, SPRING.bouncy); const x = W / 2 + Math.cos(a) * 420 - w2 * W, y = 960 + Math.sin(a) * 70; food(ctx, it, x, y, 120 * k); });
      pill(ctx, 'GRATIS', W / 2 - w2 * W, 760, sp(t, T.gratis - 0.05, SPRING.bouncy), C.green, C.ink, 70, -0.05);
    }
    if (w2 > 0) {
      // skating: head + torso glide, speed lines, a skateboard under him
      const ox = (1 - w2) * W, glide = Math.sin((t - SKATE) * 2.2) * 0.5;
      G.renderSet(ctx, S.head, t, 0, { nobg: true, roll: -0.18, yaw: -0.4, pitch: -0.05, pos: [glide + ox / 200, 0.4 + 0.08 * Math.abs(Math.sin(t * 6)), 0], expr: { mouth: 0, brow: 0.7, look: [-0.6, 0.1] }, cam: [[0, 0.2, 10.5], [0, 0.4, 0]] });
      const [bx, by] = S.head.proj([0, -2.05, 0]);
      ctx.save(); ctx.translate(bx, by + 18); ctx.rotate(-0.05);
      rrect(ctx, -230, -24, 460, 48, 24); ctx.fillStyle = '#ff7a6b'; ctx.fill(); ink(ctx, 7); ctx.stroke();
      [-150, 150].forEach((dx) => { ctx.beginPath(); ctx.arc(dx, 40, 28, 0, M.TAU); ctx.fillStyle = C.ink; ctx.fill(); ctx.beginPath(); ctx.arc(dx, 40, 12, 0, M.TAU); ctx.fillStyle = '#ddd'; ctx.fill(); });
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineCap = 'round'; ctx.lineWidth = 10; for (let i = 0; i < 6; i++) { const yy = 950 + i * 150, xx = bx + 330 + ((t * 1600 + i * 300) % 500); ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 160, yy); ctx.stroke(); }
      pill(ctx, 'TODO PARA TI', W / 2, 760, sp(t, T.todo2, SPRING.bouncy), C.accent, C.ink, 66, 0.04);
    }
    ctx.restore();
  }
  vignette(ctx, 0.3);
  chip(ctx, t, 'MES 1', CUT[4], C.accent);
}
function food(ctx, kind, x, y, s) {
  if (s <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ink(ctx, 6);
  if (kind === 'burger') { ctx.fillStyle = '#e8a64a'; ctx.beginPath(); ctx.arc(0, -6, 52, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#3ddc84'; ctx.fillRect(-56, -6, 112, 12); ctx.fillStyle = '#6b3a22'; rrect(ctx, -54, 6, 108, 22, 10); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8a64a'; rrect(ctx, -52, 28, 104, 22, 10); ctx.fill(); ctx.stroke(); }
  else if (kind === 'pizza') { ctx.fillStyle = '#ffc53d'; ctx.beginPath(); ctx.moveTo(0, 55); ctx.lineTo(-50, -45); ctx.quadraticCurveTo(0, -65, 50, -45); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.red; [[-12, -20], [14, -10], [0, 18]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a, b, 9, 0, M.TAU); ctx.fill(); }); }
  else if (kind === 'soda') { ctx.fillStyle = C.red; ctx.beginPath(); ctx.moveTo(-34, -40); ctx.lineTo(34, -40); ctx.lineTo(26, 55); ctx.lineTo(-26, 55); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(-36, -50, 72, 12); ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(8, -50); ctx.lineTo(20, -80); ctx.stroke(); }
  else if (kind === 'fries') { ctx.fillStyle = '#ffd54a'; for (let i = -2; i <= 2; i++) { ctx.fillRect(i * 13 - 5, -55 + Math.abs(i) * 6, 10, 50); } ctx.fillStyle = C.red; ctx.beginPath(); ctx.moveTo(-40, -10); ctx.lineTo(40, -10); ctx.lineTo(30, 55); ctx.lineTo(-30, 55); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else { ctx.fillStyle = '#ff8fb1'; ctx.beginPath(); ctx.arc(0, 0, 48, 0, M.TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#b98a5e'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, M.TAU); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

// 6. month 6: lights half off, no sun, nobody; the call drops; tally marks on the wall
function shot6(ctx, t) {
  mall(ctx, t, { lit: 0.15, shut: true, flicker: true, sky: '#1a2240' });
  const sad = { blinkL: 0.45 + M.bump(t, 27.9, 0.12) * 0.55, blinkR: 0.45 + M.bump(t, 27.9, 0.12) * 0.55, brow: -0.6, mouth: 0, look: [-0.2, -0.3] };
  nico(ctx, t, { yaw: -0.15, pitch: 0.12, expr: sad, cam: [[0.3, 0.1, logz(8.6, 7.6, (t - CUT[5]) / 5.4)], [0, 1.75, 0]], key: 1.3, hemi: 0.55, rim: 2.6, rimColor: '#6d84ff' });
  // the sun, crossed out (in the skylight)
  const sk = sp(t, T.sol - 0.1, SPRING.bouncy) * (1 - prog(t, T.nadie - 0.3, T.nadie));
  if (sk > 0) { ctx.save(); ctx.translate(W / 2, 800); ctx.scale(sk, sk); sun(ctx, 0, 0, 80, t, '#ffd54a'); const x = E.outCubic(prog(t, T.sol + 0.1, T.sol + 0.3)); ctx.strokeStyle = C.red; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-150, -150); ctx.lineTo(-150 + 300 * x, -150 + 300 * x); ctx.stroke(); ctx.restore(); }
  // the video call with mom cuts out
  const pk = sp(t, T.nadie - 0.35, SPRING.snappy) * (1 - E.inCubic(prog(t, T.contar - 0.5, T.contar - 0.1)));
  phone(ctx, W * 0.5, 960, 340, 560, -0.05, pk, (c, x, y, w, h) => {
    const lost = t > T.nadie + 0.35;
    c.fillStyle = lost ? '#0b0d16' : '#2a3a5c'; c.fillRect(x, y, w, h);
    const cx = x + w / 2; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (!lost || hash01(Math.floor(t * 20), 3) > 0.8) { c.beginPath(); c.arc(cx, y + h * 0.38, 80, 0, M.TAU); c.fillStyle = '#f3bf9a'; c.fill(); c.fillStyle = '#8a8a96'; c.beginPath(); c.arc(cx, y + h * 0.38 - 70, 50, 0, M.TAU); c.fill(); c.fillStyle = C.ink; [-26, 26].forEach((d) => { c.beginPath(); c.arc(cx + d, y + h * 0.38, 8, 0, M.TAU); c.fill(); }); }
    c.font = font(34, 800, DISPLAY); c.fillStyle = '#fff'; c.fillText('Mamá', cx, y + h * 0.66);
    c.font = font(26, 800, DISPLAY); c.fillStyle = lost ? C.red : 'rgba(255,255,255,.6)'; c.fillText(lost ? 'Sin señal' : 'conectando…', cx, y + h * 0.74);
  });
  // tally marks scratched onto the shutter
  const tk = prog(t, T.contar - 0.3, T.contar);
  if (tk > 0) {
    ctx.save(); ctx.globalAlpha = tk; rrect(ctx, 110, 650, W - 220, 560, 24); ctx.fillStyle = 'rgba(20,22,40,.82)'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.stroke(); ctx.restore();
    const n = Math.floor(lerp(0, 182, E.outCubic(prog(t, T.contar, T.dia365 - 0.15)))), per = 36;
    ctx.save(); ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < Math.min(n, 180); i++) { const gidx = Math.floor(i / 5), j = i % 5, gx = 170 + (gidx % 9) * 85, gy = 700 + Math.floor(gidx / 9) * 115;
      if (gy > 1140) break; if (j < 4) { ctx.beginPath(); ctx.moveTo(gx + j * 14, gy); ctx.lineTo(gx + j * 14 + hash01(i, 2) * 4, gy + 70); ctx.stroke(); } else { ctx.beginPath(); ctx.moveTo(gx - 8, gy + 58); ctx.lineTo(gx + 56, gy + 10); ctx.stroke(); } }
    ctx.restore();
    ctx.font = font(50, 800, DISPLAY); ctx.fillStyle = '#9fb0ff'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; if (n > 0) ctx.fillText('DÍA ' + n, W - 150, 1170);
  }
  vignette(ctx, 0.5);
  chip(ctx, t, 'MES 6', CUT[5], '#9fb0ff', 'MES 1');
}

// 7. day 365: the alarm, confetti, the doors open: the million is yours
function shot7(ctx, t) {
  const on = E.outCubic(prog(t, T.aguantaste - 0.05, T.aguantaste + 0.25));
  mall(ctx, t, { lit: lerp(0.15, 1, on), shut: on < 0.5, flicker: on < 0.5, sky: on > 0.5 ? '#9fd8ff' : '#1a2240' });
  if (on > 0) { const g = ctx.createRadialGradient(W / 2, 1000, 50, W / 2, 1000, 900); g.addColorStop(0, `rgba(255,236,170,${0.35 * on})`); g.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  const joy = t > T.aguantaste, sq = 0.06 * wobble(t - T.aguantaste, 2.2, 3);
  nico(ctx, t, { yaw: joy ? 0.15 * Math.sin(t * 5) : 0, pitch: joy ? -0.15 : 0, expr: { mouth: joy ? 1 : 0, brow: joy ? 1 : 0.6, look: joy ? [0, 0.4] : [0, 0.8], blinkL: joy ? 0 : 0.2, blinkR: joy ? 0 : 0.2 }, cam: [[0, 0.1, logz(8.2, 7.0, (t - CUT[6]) / 4.4) * (1 - sq)], [0, 1.75, 0]], key: lerp(1.4, 2.6, on), hemi: lerp(0.6, 1.1, on) });
  // the alarm clock rings, then the big counter flips to 365
  const ak = sp(t, CUT[6], SPRING.bouncy) * (1 - prog(t, T.aguantaste - 0.1, T.aguantaste + 0.1));
  if (ak > 0) { const r = 0.12 * Math.sin(t * 60); ctx.save(); ctx.translate(W / 2, 900); ctx.scale(ak, ak); ctx.rotate(r);
    [-1, 1].forEach((s) => { ctx.beginPath(); ctx.arc(s * 105, -120, 58, 0, M.TAU); ctx.fillStyle = C.accent; ctx.fill(); ink(ctx, 8); ctx.stroke(); });
    ctx.beginPath(); ctx.arc(0, 0, 170, 0, M.TAU); ctx.fillStyle = C.red; ctx.fill(); ink(ctx, 10); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 136, 0, M.TAU); ctx.fillStyle = '#fff'; ctx.fill();
    const n = t < T.n365 + 0.3 ? 364 : 365; ctx.font = font(110, 800, DISPLAY); ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), 0, 8); ctx.restore();
    ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.lineCap = 'round'; const wv = 0.5 + 0.5 * Math.sin(t * 30);
    [-1, 1].forEach((sd) => [-0.5, 0, 0.5].forEach((a) => { const r0 = 220 + wv * 10, r1 = 270 + wv * 20, an = (sd < 0 ? Math.PI : 0) + a * sd; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(an) * r0 * ak, 900 + Math.sin(an) * r0 * ak); ctx.lineTo(W / 2 + Math.cos(an) * r1 * ak, 900 + Math.sin(an) * r1 * ak); ctx.stroke(); })); ctx.restore(); }
  confetti(ctx, t, T.aguantaste);
  cashRain(ctx, t, T.aguantaste + 0.05, 20, 51);
  // the check
  const ck = sp(t, T.millon2 - 0.1, SPRING.bouncy);
  if (ck > 0) { ctx.save(); ctx.translate(W / 2, 920 + (1 - ck) * 400); ctx.rotate(-0.05); ctx.scale(ck, ck);
    rrect(ctx, -400, -150, 800, 300, 20); ctx.fillStyle = '#eaffef'; ctx.fill(); ink(ctx, 10); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = font(28, 500, UI); ctx.fillStyle = C.ink; ctx.fillText('Páguese a: NICO', -360, -100);
    ctx.font = font(108, 800, DISPLAY); ctx.fillStyle = '#1f7a3e'; ctx.textAlign = 'center'; ctx.fillText('$1,000,000', 0, 10);
    ctx.font = font(30, 800, DISPLAY); ctx.fillStyle = C.ink; ctx.fillText('UN MILLÓN DE DÓLARES', 0, 95); ctx.restore(); }
  vignette(ctx, 0.3);
  chip(ctx, t, 'DÍA 365', CUT[6], C.green, 'DÍA 364');
}

// 8. outside: the sun hurts, the street changed, the phone floods; you weren't there
function street(ctx, t, changed) {
  bg(ctx, '#8fd3ff', '#d7f0ff');
  // buildings
  const B = [[0, 760, 260, '#e9a76b', 'PAPELERÍA', 'SE RENTA'], [250, 640, 300, '#c98b5a', 'TACOS', 'TACOS'], [540, 820, 260, '#7b8cff', 'CAFÉ', 'NUEVO'], [790, 700, 290, '#e98ba0', 'ROPA', 'ROPA']];
  B.forEach(([x, top, w, col, a, b], i) => {
    ctx.fillStyle = col; ctx.fillRect(x, top, w, 1450 - top); ink(ctx, 8); ctx.strokeRect(x, top, w, 1450 - top);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { ctx.fillStyle = '#d8f1ff'; ctx.fillRect(x + 40 + c * (w / 2 - 20), top + 50 + r * 150, w / 2 - 70, 100); }
    const sw = changed > 0 && a !== b ? changed : 0, label = sw > 0.5 ? b : a;
    ctx.save(); ctx.translate(x + w / 2, 1340); ctx.scale(1, Math.abs(Math.cos(sw * Math.PI)));
    rrect(ctx, -w / 2 + 20, -45, w - 40, 90, 12); ctx.fillStyle = label === 'SE RENTA' ? C.red : label === 'NUEVO' ? C.green : '#fffaf0'; ctx.fill(); ink(ctx, 6); ctx.stroke();
    ctx.font = font(label.length > 7 ? 34 : 42, 800, DISPLAY); ctx.fillStyle = label === 'SE RENTA' || label === 'NUEVO' ? '#fff' : C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 3); ctx.restore();
  });
  // a crane on a new tower
  if (changed > 0) { const k = E.outBack(changed); ctx.save(); ctx.translate(700, 820); ctx.scale(k, k); ctx.strokeStyle = C.accent; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -320); ctx.lineTo(-260, -320); ctx.moveTo(0, -320); ctx.lineTo(90, -320); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(-200, -320); ctx.lineTo(-200, -230); ctx.stroke(); ctx.restore(); }
  // sidewalk
  ctx.fillStyle = '#b8b8c4'; ctx.fillRect(0, 1450, W, H - 1450); ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 5; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * 160, 1450); ctx.lineTo(i * 160 - 80, H); ctx.stroke(); }
}
function shot8(ctx, t) {
  const doors = E.inOutCubic(prog(t, T.salir - 0.15, T.salir + 0.45));
  const changed = E.outCubic(prog(t, T.cambio - 0.05, T.cambio + 0.3)), lonely = E.inOutCubic(prog(t, T.tu - 0.2, T.tu + 0.6));
  street(ctx, t, changed);
  const glare = prog(t, T.sol2 - 0.3, T.sol2 + 0.1) * (1 - 0.6 * prog(t, T.sol2 + 0.8, T.sol2 + 1.4));
  sun(ctx, 870, 720, 90 + 40 * glare, t, '#ffe27a');
  const squint = clamp(glare * 1.4) * 0.78;
  nico(ctx, t, { yaw: lerp(0.2, -0.1, changed), pitch: lerp(0, 0.1, lonely), expr: { blinkL: squint, blinkR: squint, brow: lonely > 0.3 ? -0.6 : (changed > 0.5 ? 0.8 : -0.3 * glare), mouth: changed > 0.5 && lonely < 0.3 ? 1 : 0, look: changed > 0.5 ? [0.5, 0.3] : [0.3, 0.5] }, cam: [[0, 0.1, logz(8.2, 7.3, (t - CUT[7]) / 6.2)], [0, 1.75, 0]], key: 2.8, hemi: 1.2, rimColor: '#fff1c4' });
  // sun glare wash
  if (glare > 0) { const g = ctx.createRadialGradient(870, 720, 50, 870, 720, 1400); g.addColorStop(0, `rgba(255,250,220,${0.85 * glare})`); g.addColorStop(1, `rgba(255,250,220,${0.25 * glare})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  // notifications flood
  const nk = prog(t, T.cambio + 0.4, T.cambio + 1.2);
  for (let i = 0; i < 4; i++) { const k = sp(t, T.cambio + 0.4 + i * 0.16, SPRING.bouncy) * (1 - lonely); if (k <= 0) continue;
    ctx.save(); ctx.translate(W / 2 + (i % 2 ? 60 : -60), 720 + i * 115); ctx.scale(k, k);
    rrect(ctx, -330, -46, 660, 92, 24); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill(); ink(ctx, 5); ctx.stroke();
    ctx.beginPath(); ctx.arc(-280, 0, 26, 0, M.TAU); ctx.fillStyle = [C.green, C.blue, C.red, C.accent][i]; ctx.fill();
    ctx.font = font(32, 800, DISPLAY); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(['247 mensajes nuevos', 'Actualización pendiente', 'Tu plan cambió de precio', '12 cumpleaños perdidos'][i], -236, 2); ctx.restore(); }
  // the doors slide open into the light
  if (doors < 1) {
    const g = 1 - doors;
    ctx.save(); ctx.globalAlpha = clamp(g * 1.6); ctx.fillStyle = '#fffbe8'; ctx.fillRect(0, 0, W, H); ctx.restore();
    [-1, 1].forEach((s) => { const x = W / 2 + s * (doors * W * 0.55); ctx.fillStyle = 'rgba(160,200,220,.9)'; ctx.fillRect(s < 0 ? x - W / 2 : x, 0, W / 2, H); ink(ctx, 12); ctx.strokeRect(s < 0 ? x - W / 2 : x, 0, W / 2, H);
      ctx.fillStyle = '#6b5a48'; ctx.fillRect(s < 0 ? x - 60 : x + 40, 1000, 20, 260); });
  }
  dim(ctx, lonely * 0.35, '20,24,50');
  vignette(ctx, 0.3);
}

// 9. the group chat: photos you're not in; your partner with someone else
function friend(c, x, y, s, col, hair = 0) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = col; rrect(c, -34, 20, 68, 80, 24); c.fill();
  c.fillStyle = '#f3bf9a'; c.beginPath(); c.arc(0, 0, 28, 0, M.TAU); c.fill();
  c.fillStyle = hair ? '#3a2416' : '#2a1a10'; if (hair) { c.beginPath(); c.arc(0, -4, 31, Math.PI, 0); c.fill(); c.fillRect(-31, -4, 14, 50); c.fillRect(17, -4, 14, 50); } else { c.beginPath(); c.arc(0, -8, 28, Math.PI, 0); c.fill(); }
  c.fillStyle = C.ink; [-10, 10].forEach((d) => { c.beginPath(); c.arc(d, 2, 4, 0, M.TAU); c.fill(); }); c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.arc(0, 8, 10, 0.2, Math.PI - 0.2); c.stroke();
  c.restore();
}
function photo(c, x, y, w, h, scene, t) {
  c.save(); rrect(c, x, y, w, h, 18); c.clip();
  if (scene === 'beach') { c.fillStyle = '#8fd3ff'; c.fillRect(x, y, w, h); c.fillStyle = '#4aa8e0'; c.fillRect(x, y + h * 0.55, w, h * 0.2); c.fillStyle = '#f0d9a0'; c.fillRect(x, y + h * 0.72, w, h); sun(c, x + w - 60, y + 50, 26, 0); [C.red, C.green, C.blue].forEach((col, i) => friend(c, x + w * (0.25 + i * 0.25), y + h * 0.55, 1.1, col)); }
  else if (scene === 'grad') { c.fillStyle = '#3a2a6a'; c.fillRect(x, y, w, h); [C.blue, '#ff8fb1', C.green].forEach((col, i) => { friend(c, x + w * (0.25 + i * 0.25), y + h * 0.5, 1.1, '#1a1a2a', i === 1); c.fillStyle = C.ink; c.fillRect(x + w * (0.25 + i * 0.25) - 34, y + h * 0.5 - 44, 68, 12); }); for (let i = 0; i < 10; i++) { c.fillStyle = [C.accent, C.red, C.green][i % 3]; c.fillRect(x + hash01(i, 8) * w, y + hash01(i, 9) * h * 0.4, 10, 6); } }
  else { c.fillStyle = '#ffd0dc'; c.fillRect(x, y, w, h); friend(c, x + w * 0.38, y + h * 0.55, 1.5, '#b07bff', 1); friend(c, x + w * 0.64, y + h * 0.55, 1.5, '#3a5a8a'); heart(c, x + w * 0.51, y + h * 0.2, 34 + 4 * Math.sin(t * 8)); heart(c, x + w * 0.2, y + h * 0.3, 18, '#ff6b8a'); heart(c, x + w * 0.82, y + h * 0.25, 22, '#ff6b8a'); }
  c.restore();
}
function shot9(ctx, t) {
  bg(ctx, '#1d2350', '#0b0e25');
  const down = E.inOutCubic(prog(t, T.espero - 0.1, T.espero + 0.5));
  nico(ctx, t, { yaw: -0.05, pitch: 0.15, expr: { blinkL: 0.35, blinkR: 0.35, brow: -0.7, mouth: 0, look: [0, -0.6] }, cam: NEAR(7.8), key: 1.6, rim: 2.4 });
  const pk = sp(t, CUT[8] - 0.05, SPRING.snappy);
  phone(ctx, W / 2, lerp(1130, 2050, down), 760, 1240, 0.02, pk, (c, x, y, w, h) => {
    c.fillStyle = '#ece5dd'; c.fillRect(x, y, w, h);
    c.fillStyle = '#1f6f5c'; c.fillRect(x, y, w, 130); c.beginPath(); c.arc(x + 70, y + 75, 34, 0, M.TAU); c.fillStyle = '#9fd8c8'; c.fill();
    c.font = font(38, 800, DISPLAY); c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Los de siempre', x + 125, y + 62);
    c.font = font(24, 500, UI); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText('Ana, Beto, Caro, Dani…', x + 125, y + 98);
    // the feed scrolls up as messages arrive
    const scroll = E.inOutCubic(prog(t, T.historias, T.pareja - 0.1)) * 520;
    c.save(); c.beginPath(); c.rect(x, y + 130, w, h - 130); c.clip(); c.translate(0, -scroll);
    const bub = (by, bw, bh, left, draw) => { c.fillStyle = left ? '#fff' : '#d9fdd3'; rrect(c, left ? x + 30 : x + w - 30 - bw, by, bw, bh, 22); c.fill(); draw(left ? x + 30 : x + w - 30 - bw, by); };
    bub(y + 170, 520, 380, true, (bx, by) => { photo(c, bx + 14, by + 14, 492, 300, 'beach', t); c.font = font(28, 500, UI); c.fillStyle = C.ink; c.fillText('El viaje a la playa', bx + 22, by + 350); });
    bub(y + 580, 380, 80, false, (bx, by) => { c.font = font(30, 500, UI); c.fillStyle = C.ink; c.fillText('jajaja qué noche', bx + 24, by + 42); });
    bub(y + 690, 520, 380, true, (bx, by) => { photo(c, bx + 14, by + 14, 492, 300, 'grad', t); c.font = font(28, 500, UI); c.fillStyle = C.ink; c.fillText('¡Nos graduamos!', bx + 22, by + 350); });
    // partner's post
    const pp = sp(t, T.pareja - 0.1, SPRING.bouncy);
    if (pp > 0) { c.save(); c.translate(x + w / 2, y + 1300); c.scale(pp, pp); c.translate(-(x + w / 2), -(y + 1300));
      bub(y + 1100, 580, 420, true, (bx, by) => { photo(c, bx + 14, by + 14, 552, 330, 'couple', t); c.font = font(28, 800, DISPLAY); c.fillStyle = C.ink; c.fillText('Andrea', bx + 22, by + 385); c.font = font(26, 500, UI); c.fillStyle = 'rgba(22,19,31,.6)'; c.fillText('Nueva etapa', bx + 160, by + 385); });
      c.restore(); }
    c.restore();
  });
  pill(ctx, 'NO ESTÁS', W * 0.72, 760, sp(t, T.historias + 0.4, SPRING.bouncy) * (1 - prog(t, T.pareja - 0.2, T.pareja)), C.red, C.white, 56, 0.05);
  vignette(ctx, 0.35);
}

// 10. home: mom's hug; a lifetime of money, minus Hacienda's bite
function shot10(ctx, t) {
  bg(ctx, '#ffd9a8', '#f2a96b');
  // the living room: window, a frame, a plant
  rrect(ctx, 640, 640, 360, 420, 16); ctx.fillStyle = '#bfe6ff'; ctx.fill(); ink(ctx, 10); ctx.stroke(); ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(820, 640); ctx.lineTo(820, 1060); ctx.stroke();
  rrect(ctx, 110, 700, 220, 170, 10); ctx.fillStyle = '#fff'; ctx.fill(); ink(ctx, 8); ctx.stroke(); friend(ctx, 220, 780, 0.9, C.blue);
  ctx.fillStyle = '#e0864a'; ctx.fillRect(0, 1500, W, H);
  const mk = sp(t, T.casa - 0.15, SPRING.snappy);
  nico(ctx, t, { yaw: 0.25, pitch: 0.02, roll: 0.06 * mk, pos: [-0.3, 0, 0], expr: { blinkL: t > T.casa + 0.3 && t < T.dinero ? 1 : 0, blinkR: t > T.casa + 0.3 && t < T.dinero ? 1 : 0, brow: 0.2, mouth: 0, look: [0.4, 0.5] }, cam: NEAR(8.0), key: 2.4, rimColor: '#ffcf9a' });
  // mom hugs from the right
  if (mk > 0) { const ox = lerp(700, 0, mk); ctx.save(); ctx.translate(ox, 0);
    ctx.fillStyle = '#8a5cf5'; rrect(ctx, 700, 1480, 360, 500, 120); ctx.fill(); ink(ctx, 8); ctx.stroke();
    ctx.beginPath(); ctx.arc(860, 1330, 130, 0, M.TAU); ctx.fillStyle = '#e8b08a'; ctx.fill(); ink(ctx, 8); ctx.stroke();
    ctx.fillStyle = '#6b6b76'; ctx.beginPath(); ctx.arc(860, 1290, 136, Math.PI * 1.02, Math.PI * 1.98); ctx.fill(); ctx.beginPath(); ctx.arc(900, 1150, 60, 0, M.TAU); ctx.fill();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 6; [-40, 30].forEach((d) => { ctx.beginPath(); ctx.arc(840 + d, 1340, 14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }); ctx.beginPath(); ctx.arc(845, 1390, 26, 0.2, Math.PI - 0.2); ctx.stroke();
    // arm across his shoulders
    ctx.strokeStyle = '#8a5cf5'; ctx.lineWidth = 80; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(760, 1620); ctx.quadraticCurveTo(520, 1720, 300, 1690); ctx.stroke();
    ctx.beginPath(); ctx.arc(290, 1690, 46, 0, M.TAU); ctx.fillStyle = '#e8b08a'; ctx.fill();
    ctx.restore();
    for (let i = 0; i < 4; i++) { const p = ((t - T.casa) * 0.8 + i / 4) % 1; if (t < T.casa) break; ctx.save(); ctx.globalAlpha = Math.sin(p * Math.PI) * (1 - prog(t, T.dinero - 0.2, T.dinero)); heart(ctx, 560 + Math.sin(i * 3 + t * 2) * 160, 1250 - p * 420, 34 + i * 6, '#ff5a7a'); ctx.restore(); } }
  // bank balance card, then a bite out of it
  const bk = sp(t, T.dinero - 0.15, SPRING.bouncy);
  if (bk > 0) {
    const bite = prog(t, T.hacienda - 0.05, T.hacienda + 0.05) >= 1, val = Math.round(lerp(0, 1000000, E.outCubic(prog(t, T.dinero, T.dinero + 0.9))));
    ctx.save(); ctx.translate(W / 2, 930); ctx.rotate(-0.03); ctx.scale(bk, bk);
    const cw = 760, chh = 340;
    ctx.beginPath(); ctx.roundRect(-cw / 2, -chh / 2, cw, chh, 30);
    if (bite) { [[cw / 2 - 40, -chh / 2 + 70, 95], [cw / 2 + 10, -chh / 2 + 180, 80], [cw / 2 - 90, -chh / 2 - 10, 70]].forEach(([bx, by, r]) => { ctx.moveTo(bx + r, by); ctx.arc(bx, by, r, 0, M.TAU, true); }); }
    ctx.fillStyle = '#1b2a6b'; ctx.fill('evenodd'); ink(ctx, 9); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = font(32, 800, DISPLAY); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText('SALDO DISPONIBLE', -cw / 2 + 50, -chh / 2 + 70);
    ctx.font = font(92, 800, DISPLAY); ctx.fillStyle = '#fff'; ctx.fillText('$' + val.toLocaleString('en-US'), -cw / 2 + 50, 20);
    ctx.font = font(28, 500, UI); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillText('Cuenta de Nico', -cw / 2 + 50, chh / 2 - 60);
    ctx.restore();
    // crumbs + tag
    if (bite) { const d = t - T.hacienda; for (let i = 0; i < 8; i++) { const x = W / 2 + 330 + hash01(i, 61) * 80 + d * 200 * (hash01(i, 62) - 0.3), y = 820 + hash01(i, 63) * 120 + 900 * d * d; if (y > H) continue; ctx.fillStyle = '#1b2a6b'; ctx.fillRect(x, y, 18, 14); } }
    pill(ctx, 'HACIENDA', W * 0.7, 700, sp(t, T.hacienda, SPRING.bouncy), C.red, C.white, 58, 0.08);
  }
  vignette(ctx, 0.25);
}

// 11. close-up: + a million, - a year; freeze; the question
function shot11(ctx, t) {
  const tf = Math.min(t, FREEZE), p = (tf - CUT[10]) / (FREEZE - CUT[10]);
  G.renderSet(ctx, S.head, tf, 0, { yaw: 0.04 * Math.sin(tf * 1.1), pitch: 0.05, expr: { brow: -0.35, mouth: 0, look: [0.05, -0.05], blinkL: 0.25 + M.bump(tf, 51.2, 0.12) * 0.75, blinkR: 0.25 + M.bump(tf, 51.2, 0.12) * 0.75 }, cam: [[0, 0.2, logz(5.6, 4.6, p)], [0, 0.0, 0]], key: 2.0, rim: 2.6 });
  pill(ctx, '+ $1,000,000', W * 0.33, 690, sp(t, T.ganaste - 0.05, SPRING.bouncy), C.green, C.ink, 60, -0.05);
  pill(ctx, '− 1 AÑO', W * 0.7, 830, sp(t, T.perdiste - 0.05, SPRING.bouncy), C.red, C.white, 60, 0.05);
  if (t >= FREEZE) {
    // freeze frame: the frame shrinks into a desaturated photo on the table
    const fk = E.outCubic(prog(t, FREEZE, FREEZE + 0.35));
    if (!S.tmp) { S.tmp = document.createElement('canvas'); S.tmp.width = W; S.tmp.height = H; }
    const tc = S.tmp.getContext('2d'); tc.clearRect(0, 0, W, H); tc.drawImage(ctx.canvas, 0, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = C.ink; ctx.fillRect(0, 0, W, H);
    const s = lerp(1, 0.8, fk), r = lerp(0, -0.035, fk);
    ctx.translate(W / 2, H / 2 + 80 * fk); ctx.rotate(r); ctx.scale(s, s);
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(-W / 2 - 34 * fk, -H / 2 - 34 * fk, W + 68 * fk, H + 68 * fk);
    ctx.filter = `grayscale(${0.75 * fk}) contrast(${1 + 0.1 * fk})`; ctx.drawImage(S.tmp, -W / 2, -H / 2); ctx.filter = 'none';
    ctx.restore();
    const qk = sp(t, T.acept - 0.3, SPRING.wobbly);
    if (qk > 0) { const q = 0.08 * wobble(t - T.acept + 0.3, 2.2, 4); ctx.save(); ctx.translate(W / 2, 1560); ctx.scale(1 + q, 1 - q); pill(ctx, '¿TÚ LO ACEPTARÍAS?', 0, 0, qk, C.accent, C.ink, 78, -0.04); ctx.restore(); }
  }
  vignette(ctx, 0.3);
}

const SHOTS = [shot1, shot2, shot3, shot4, shot5, shot6, shot7, shot8, shot9, shot10, shot11];

M.film({
  fonts: [font(100, 800, DISPLAY), font(84, 500, UI)],
  hits: HITS,
  shutter: 0.5,
  samples: (t) => (Math.abs(t - FOOD) < 0.3 || Math.abs(t - SKATE) < 0.3 || (t > T.dolares && t < T.dolares + 1.4) || (t > T.aguantaste && t < T.aguantaste + 1.6) || Math.abs(t - T.salir) < 0.5 ? 4 : 2),
  async init() {
    await G.initGL({ exposure: 1.05 });
    S = { head: headSet() };
  },
  draw(ctx, u, t) {
    let i = 0; for (let k = 0; k < CUT.length; k++) if (t >= CUT[k]) i = k;
    SHOTS[i](ctx, t);
  },
  post(ctx, u, t) {
    if (t < T.acept - 0.35) captions(ctx, t);
    const f = prog(t, END - 0.3, END); if (f > 0) { ctx.fillStyle = `rgba(0,0,0,${f})`; ctx.fillRect(0, 0, W, H); }
  },
});
