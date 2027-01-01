// ¿Sobrevivirías si cayeras de un avión sin paracaídas?: Nico falls ten kilometres with a backpack full of socks.
// Pure function of time. Cuts and accents sit on the narrator's words (words.js).
import * as M from './lib/motion.js';
import * as G from './lib/gl.js';
import { CAST, GRIPS, mixGrip } from './sets/people.js';
import * as F from './sets/fall.js';

const { THREE } = G, { W, H, E, lerp, clamp, prog, SPRING, wobble, font, rrect, hash01: h, TAU } = M;
const DISPLAY = 'Display', UI = 'UI', INK = '#14111d', END = 5.4, PER = 0.6;
const WORDS = window.WORDS, norm = (w) => w.toLowerCase().replace(/[^a-záéíóúñü0-9]/g, '');
const sp = (t, t0, c = SPRING.snappy) => (t < t0 ? 0 : M.spring(t - t0, c)), ub = (t) => t / PER;
const io = E.inOutCubic, out = E.outCubic, seg = (t, a, b, e = io) => e(prog(t, a, b));
const mix3 = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const blinkAt = (t, ...ts) => ts.reduce((m, x) => Math.max(m, M.bump(t, x, 0.09)), 0);

let S = {}, P = {}, X = {}, cam;
// c: [camera, target, fov, roll]; f: what is sharp (a world point), ap: how fast the rest goes soft
function shoot(ctx, set, t, { o = {}, c, cast = [], after, f, ap = 26, max = 15, ao = 1, aoR = 0.13, shake = 1 }) {
  set.set({ t, ...o }); for (const k in P) P[k].root.visible = false; cast.forEach(([who, pose]) => { set.scene.add(who.root); who.root.visible = true; who.pose({ t, ...pose }); }); if (after) after();
  const [p, a, fov = 36, roll = 0] = c, n = 0.012 * shake; cam.fov = fov; cam.updateProjectionMatrix(); const s1 = Math.sin(t * 13.1) * 0.6 + Math.sin(t * 29.7) * 0.4, s2 = Math.sin(t * 17.3 + 1) * 0.6 + Math.sin(t * 33.1) * 0.4;
  cam.position.set(p[0] + n * s1, p[1] + n * s2, p[2]); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(a[0] + n * 0.6 * s2, a[1] + n * 0.6 * s1, a[2]); cam.updateMatrixWorld();
  const q = new THREE.Vector3(...(f || a)).applyMatrix4(cam.matrixWorldInverse); G.renderLook(ctx, set.scene, cam, { focus: -q.z, ap, max, ao, aoR });
}
const use = (set, g, p, r = [0, 0, 0], s = 1) => { set.scene.add(g); g.visible = true; g.position.set(...p); g.rotation.set(...r); g.scale.setScalar(s); return g; };
function shout(c, s, x, y, size, k, col = '#ffd34d', rot = -0.08) { if (k <= 0) return; c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.font = font(size, 800, DISPLAY); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * 0.26; c.strokeStyle = INK; c.strokeText(s, 0, 0); c.fillStyle = col; c.fillText(s, 0, 0); c.restore(); }
// flat on the wind: belly down, head towards +z, body centre at c. Limbs ripple out of phase.
const FLAT = (t, o = {}) => { const a = (i) => 0.045 * Math.sin(t * 11 + i * 1.7) + 0.02 * Math.sin(t * 23 + i * 2.9), c = o.c || [0, 0, 0]; return { rx: Math.PI / 2, pos: [c[0], c[1], c[2] - 0.9], head: [-0.95, 0.05 * Math.sin(t * 5), 0.05 * Math.sin(t * 7)], lean: -0.12, hands: [[-0.55 + a(0), 1.42 + a(1), -0.2 + a(2)], [0.55 + a(3), 1.42 + a(4), -0.2 + a(5)]], elbow: [[-1, 0.2, -0.3], [1, 0.2, -0.3]], feet: [[-0.3 + a(6), 0.12 + a(7), -0.24 + a(8), 0.9], [0.3 + a(9), 0.12 + a(10), -0.24 + a(11), 0.9]], knee: [[-0.3, 0, 1], [0.3, 0, 1]], palm: [[0.1, 0.2, 1], [-0.1, 0.2, 1]], hand: ['open', 'open'], wind: 1, ...o }; };
// upright-ish fall: leaning back on the wind, legs trailing up behind
const SIT = (t, o = {}) => { const a = (i) => 0.03 * Math.sin(t * 10 + i * 1.9) + 0.012 * Math.sin(t * 25 + i); return { rx: 0.32 + a(0) * 0.6, rz: a(1), pos: [0, -1.1 + a(2), -0.3], feet: [[-0.2 + a(3), 0.3 + a(4), -0.42 + a(5), 0.9], [0.2 + a(6), 0.2 + a(7), -0.36 + a(8), 0.9]], knee: [[-0.3, 0, 1], [0.3, 0, 1]], wind: 0.9, ...o }; };

const SHOTS = [
  // 0: his face, cheeks full of wind, the airliner already small behind him
  [0, (c, t, p, s) => { const y = 0.5 + 0.5 * Math.sin(t * 19); shoot(c, S.air, t, { shake: 1.6, o: { streak: 0.8 }, c: [[0.1 - 0.1 * p, -0.62, 2.32 - 0.2 * p], [-0.1, 0.13, 0.7], 46, 0.16 - 0.1 * p], f: [0, -0.05, 0.98], cast: [[P.nico, FLAT(t, { face: { smile: -0.95, open: 0.95 + 0.16 * y, wide: 1.12 + 0.07 * y, brow: 1.9, sad: 1.0, puff: 0.85 + 0.15 * y, look: [0.1 * Math.sin(t * 22), -0.15] } })]], after: () => { use(S.air, X.plane, [-1.5 - 0.3 * t, 7.6 + 3.2 * t, -7.5 - 2.5 * t], [0.12, 0.45, 0.2], 1); use(S.air, X.pack, [0, 0.27, 0.28], [-Math.PI / 2, 0, 0], 1).open(0); X.pack.rotation.set(Math.PI / 2, Math.PI, 0); } }); }],
  // 0.95: the camera flips over his back and there is nothing under him
  [0.95, (c, t, p, s) => { const k = E.outExpo ? E.outExpo(prog(s, 0, 0.55)) : out(prog(s, 0, 0.55)), fl = (i) => Math.sin(t * 15 + i); shoot(c, S.air, t, { shake: 2, ap: 20, o: { streak: 1, keyPos: [-3, 6, 2] }, c: [mix3([1.9, 0.7, 1.2], [0.5 - 0.3 * p, 3.3 + 0.5 * p, -1.35], k), mix3([0, 0, 0.4], [-0.14, -0.3, 0.14], k), lerp(52, 47, k), lerp(-0.5, 0.2 - 0.3 * p, k)], f: [0, 0.1, 0.3], cast: [[P.nico, FLAT(t, { ry: 0, head: [-0.5, 0.35 * fl(0), 0.1 * fl(2)], hands: [[-0.55 + 0.1 * fl(1), 1.35 + 0.22 * fl(3), -0.16], [0.55 + 0.1 * fl(2), 1.35 + 0.22 * fl(4.2), -0.16]], feet: [[-0.28, 0.14 + 0.16 * fl(5), -0.24, 0.9], [0.28, 0.14 - 0.16 * fl(5), -0.24, 0.9]], face: { open: 1, smile: -0.3, wide: 1.2, brow: 1.6, puff: 0.6 } })]], after: () => { use(S.air, X.pack, [0, 0.27, 0.28], [Math.PI / 2, Math.PI, 0], 1).open(0); } }); }],
  // 2.0: wait, the backpack. Confidence returns
  [2.0, (c, t, p, s) => { const up = sp(s, 0.05, SPRING.bouncy), pull = seg(s, 0.62, 0.72), ant = seg(s, 0.38, 0.6) * (1 - pull), ry = -0.35; const hb = [0.35 * (1 - clamp(up)), 0]; shoot(c, S.air, t, { shake: 1, o: { streak: 0.55 }, c: [[0.1 - 0.1 * p, -0.25, 3.05 - 0.3 * io(p)], [-0.2, 0.17, 0.1], 40, -0.08], f: [0, 0.25, 0.3], cast: [[P.nico, SIT(t, { ry, head: [0.18 * ant - 0.05, 0.25, 0.14 * up], hair: hb, hands: [mix3([-0.5, 1.5, 0], [-0.2, 1.06, 0.36], clamp(up)), mix3([0.5, 1.5, 0], mix3([0.16, 1.24 - 0.05 * ant, 0.36], [0.42, 1.62, 0.3], pull), clamp(up))], elbow: [[-1, -0.5, 0], [1, -0.4, 0]], palm: [[0.8, 0, -0.5], [-0.6, 0, -0.7]], hand: ['grab', mixGrip('grab', 'fist', pull)], wind: 0.75, face: { smile: 1, open: 0.25 + 0.3 * pull, brow: lerp(0.2, 1.2, pull), squint: 0.35 * (1 - pull), puff: 0.2, look: [0.35, lerp(-0.25, 0, pull)] } })]], after: () => { const m = P.nico.at(P.nico.arms[0].h); use(S.air, X.pack, [0, 0, 0]); P.nico.root.updateMatrixWorld(); const q = P.nico.root.localToWorld(new THREE.Vector3(0.0, 1.06 - 0.06 * (1 - clamp(up)), 0.34)); X.pack.position.copy(q); X.pack.quaternion.copy(P.nico.root.quaternion); X.pack.position.x -= 0.7 * (1 - clamp(up)); X.pack.rotateZ(1.3 * (1 - up)); X.pack.scale.setScalar(0.8 + 0.2 * clamp(up)); X.pack.open(pull * 0.9); void m; } }); }],
  // 2.85: socks
  [2.85, (c, t, p, s) => { const d = s, look = seg(s, 0.75, 0.95), held = sp(s, 0.7, SPRING.bouncy), ry = -0.25; shoot(c, S.air, t, { shake: 1.4, ap: 22, o: { streak: 0.45 }, c: [[lerp(-0.2, 0.12, look), 1.5, 2.55 - 0.25 * io(p)], [lerp(-0.1, 0.06, look), 0.42, 0.05], 42, 0.06], f: [0, 0.5, 0.3], cast: [[P.nico, SIT(t, { ry, head: [lerp(-0.2, -0.05, look), lerp(0, 0.35, look), lerp(0, -0.12, look) + 0.06 * wobble(s - 0.75, 3, 5) * (s > 0.75 ? 1 : 0)], hands: [[-0.22, 1.04, 0.36], mix3([0.42, 1.55, 0.2], [0.4, 1.42, 0.42], clamp(held))], elbow: [[-1, -0.5, 0], [1, -0.6, 0]], palm: [[0.8, 0, -0.5], [-0.5, 0, 0.8]], hand: ['grab', mixGrip('open', 'grab', clamp(held))], wind: 0.7, hair: [0.25 * wobble(s, 3, 4), 0], face: { smile: lerp(0.5, -1, look), open: lerp(0.9, 0.3, look), wide: lerp(1, 0.75, look), brow: lerp(1.6, 0.9, look), sad: 0.7 * look, puff: 0.15, look: [lerp(0, 0.75, look), lerp(0.5, 0.05, look)], blink: blinkAt(s, 1.35, 1.6) } })]], after: () => { P.nico.root.updateMatrixWorld(); const q = P.nico.root.localToWorld(new THREE.Vector3(0, 1.02, 0.36)); use(S.air, X.pack, [q.x, q.y, q.z]); X.pack.quaternion.copy(P.nico.root.quaternion); X.pack.open(1);
      const o = P.nico.root.localToWorld(new THREE.Vector3(0, 1.2, 0.36)); X.socks.forEach((k, i) => { const t0 = i * 0.035, u = d - t0; if (u < 0) return; const a = h(i, 41) * TAU, v = 0.55 + 0.8 * h(i, 42); k.visible = true; S.air.scene.add(k); k.position.set(o.x + Math.cos(a) * v * (1 - Math.exp(-3 * u)) * 0.9, o.y + 1.5 * (1 - Math.exp(-4 * u)) * (0.5 + 0.6 * h(i, 43)) + 1.1 * u * u * h(i, 45), o.z + Math.sin(a) * v * (1 - Math.exp(-3 * u)) * 0.7); k.rotation.set(5 * u * (h(i, 44) - 0.5) + i, 6 * u * (h(i, 46) - 0.5), 7 * u * (h(i, 47) - 0.5) + i); k.scale.setScalar(Math.min(1.25, u * 9)); });
      if (held > 0) { const w = P.nico.at(P.nico.arms[1].h); const k = X.sock0; k.visible = true; S.air.scene.add(k); k.position.set(w.x + 0.02, w.y + 0.25, w.z + 0.03); k.rotation.set(0.1 * Math.sin(t * 21), Math.PI, Math.PI - 0.12 + 0.16 * Math.sin(t * 24)); k.scale.setScalar(1.35 * clamp(held)); } } }); }],
];

// ---------------------------------------------------------------- 2-D layer: an altimeter down the left edge, out of the way of faces
const ALT = (t) => 10000 - 64 * t;
function altimeter(c, t) {
  const x = 58, y0 = 620, y1 = 1380, v = ALT(t), y = lerp(y1, y0, v / 10000), k = 1; c.save(); c.globalAlpha = k; rrect(c, x - 11, y0 - 11, 22, y1 - y0 + 22, 11); c.fillStyle = 'rgba(14,16,34,.55)'; c.fill(); rrect(c, x - 5, y0, 10, y1 - y0, 5); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); rrect(c, x - 5, y0, 10, Math.max(10, y - y0), 5); c.fillStyle = '#ffd34d'; c.fill();
  for (let i = 0; i <= 10; i++) { c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(x + 16, lerp(y0, y1, i / 10) - 2, i % 5 ? 12 : 22, 4); }
  const s = Math.round(v).toLocaleString('en-US') + ' m'; c.font = font(50, 800, DISPLAY); const w = c.measureText('10,000 m').width + 46, yy = y + 2 * Math.sin(t * 40); rrect(c, x - 34, yy - 40, w + 14, 80, 26); c.fillStyle = 'rgba(14,16,34,.92)'; c.fill(); c.fillStyle = '#ffd34d'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, x - 10, yy + 3); c.restore();
}
const KEY = new Set(['avión', 'paracaídas', 'calcetines']);
const groups = (() => { const o = []; let g = []; WORDS.forEach(([w, s, e], i) => { g.push({ w, s, e }); const n = WORDS[i + 1]; if (/[.,:…?!"]$/.test(w) || g.length >= 3 || (n && n[1] - e > 0.35)) { o.push(g); g = []; } }); if (g.length) o.push(g); return o; })();
function captions(c, t) {
  let gi = -1; groups.forEach((g, i) => { if (g[0].s - 0.05 <= t) gi = i; }); if (gi < 0) return; const g = groups[gi], last = g[g.length - 1]; if (t > last.e + 0.55) return;
  const shown = g.filter((w) => w.s - 0.05 <= t), cur = shown[shown.length - 1], its = shown.map((w) => { const on = w === cur, k = KEY.has(norm(w.w)), fs = on ? 104 : 86, f = font(fs, on || k ? 800 : 500, on || k ? DISPLAY : UI); c.font = f; return { w, on, k, f, width: c.measureText(w.w).width }; });
  const gap = 28, L = [[]]; let lw = 0; its.forEach((it) => { if (lw + it.width > W * 0.86 && L[L.length - 1].length) { L.push([]); lw = 0; } L[L.length - 1].push(it); lw += it.width + gap; });
  let y = L.length > 1 ? 296 : 340; c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineJoin = 'round';
  L.forEach((ln) => { let x = (W - ln.reduce((a, i) => a + i.width, 0) - gap * (ln.length - 1)) / 2; ln.forEach((it) => { const pop = it.on ? 1 + 0.13 * Math.max(0, 1 - (t - it.w.s + 0.05) / 0.15) : 1; c.save(); c.translate(x + it.width / 2, y); c.scale(pop, pop); c.font = it.f; c.lineWidth = 20; c.strokeStyle = 'rgba(12,9,22,.82)'; c.strokeText(it.w.w, 0, 0); c.fillStyle = it.on ? '#ffffff' : it.k ? '#dcdae6' : '#b9b6c8'; c.fillText(it.w.w, 0, 0); c.restore(); x += it.width + gap; }); y += 116; });
}
function grade(c, t) {
  const v = c.createRadialGradient(W / 2, H * 0.52, H * 0.3, W / 2, H * 0.52, H * 0.74); v.addColorStop(0, 'rgba(10,6,24,0)'); v.addColorStop(1, 'rgba(10,6,24,.42)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  const g = c.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, 'rgba(10,6,24,.34)'); g.addColorStop(1, 'rgba(10,6,24,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 640);
}
const HITS = [[0, 'fall', 'impact', { gain: 0.2 }]].map(([t, ...r]) => [ub(t), ...r]);
const FAST = [[0.9, 1.5], [2.6, 2.78]];
M.film({
  fonts: [font(100, 800, DISPLAY), font(84, 500, UI)], hits: HITS, shutter: 0.55, samples: (t) => (FAST.some(([a, b]) => t >= a && t < b) ? 5 : 2),
  async init() {
    await G.initGL({ exposure: 0.95 }); S = { air: F.air() }; P.nico = CAST.nico(); const st = new THREE.Group(); X.plane = F.airliner(st); X.pack = F.pack(st); X.socks = Array.from({ length: 16 }, (_, i) => F.sock(st, ...F.SOCKS[i % F.SOCKS.length])); X.sock0 = F.sock(st, '#ff6f91', '#ffffff'); cam = new THREE.PerspectiveCamera(36, W / H, 0.08, 170);
  },
  draw(c, u, t) {
    [X.plane, X.pack, X.sock0, ...X.socks].forEach((q) => { q.visible = false; }); let i = 0; SHOTS.forEach(([a], k) => { if (t >= a) i = k; }); const a = SHOTS[i][0], b = SHOTS[i + 1]?.[0] ?? END; SHOTS[i][1](c, t, clamp((t - a) / (b - a)), t - a);
  },
  post(c, u, t) { grade(c, t); altimeter(c, t); captions(c, t); },
});
