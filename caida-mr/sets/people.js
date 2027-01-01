// The cast: full-body cartoon people on one IK rig. pose() sets everything (pure function of its input).
// A person faces +z, feet on y=0. Pairs are [x<0 side, x>0 side]. Hands/feet targets are in root space.
import { THREE } from '../lib/gl.js';
import * as M from '../lib/motion.js';
import { std, basic, mesh, taper, lathe, smooth } from './kit.js';
const { lerp, clamp, TAU } = M, V = (a) => new THREE.Vector3(...a);
const HH = 0.31, HW = 0.275, HD = 0.27;   // head half sizes

// head surface: v = -1 (chin) .. 1 (crown), a = angle around y (0 = +z front)
function prof(v) { const p = v < 0 ? 2.6 : 2.3, r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), p)), 1 / p), jaw = v < 0 ? lerp(1, 0.9, Math.pow(-v, 1.5)) : 1; return r * jaw * (1 + 0.035 * Math.exp(-((v + 0.28) ** 2) / 0.05)); }
export function surf(v, a, k = 1) { const r = prof(v); return [Math.sin(a) * r * HW * k, v * HH * k, Math.cos(a) * r * HD * k]; }
const faceZ = (x, y) => { const r = prof(clamp(y / HH, -1, 1)); return HD * r * Math.sqrt(Math.max(0.02, 1 - (x / (HW * r)) ** 2)); };
// a shell over the head between two lines v0(a) (low) and v1(a) (high)
function shell(v0, v1, k, seg = 64, rows = 20, close = true) {
  const pos = [], idx = [], W = seg + 1; const R = rows + (close ? 1 : 0);
  for (let j = 0; j <= R; j++) for (let i = 0; i <= seg; i++) { const a = i / seg * TAU - Math.PI, lo = v0(a), hi = v1(a); const rim = close && j === 0; const v = rim ? lo : lerp(lo, hi, (j - (close ? 1 : 0)) / rows);
    const th = typeof k === 'function' ? k(a, v) : k; pos.push(...surf(clamp(v, -0.9999, 0.9999), a, rim ? 0.98 : th)); }
  for (let j = 0; j < R; j++) for (let i = 0; i < seg; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const toFront = (g) => g.rotateX(Math.PI / 2);
const HAND = 0.062;
// a light edge on every surface of a character; warm on skin (reads as light inside it), cool on cloth
export const RIM = { dir: { value: new THREE.Vector3(0.5, 0.8, -0.6) }, k: { value: 1 } };
export function soft(m, edge, amt = 0.5, pow = 2.6) {
  const e = { value: new THREE.Color(edge) }, a = { value: amt }, q = { value: pow };
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uEdge: e, uAmt: a, uPow: q, uRK: RIM.k });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uEdge; uniform float uAmt, uPow, uRK;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), uPow); float up = 0.45 + 0.55 * clamp(normal.y * 0.7 + 0.3, 0.0, 1.0); totalEmissiveRadiance += uEdge * f * uAmt * up * uRK; }'); };
  m.customProgramCacheKey = () => 'soft'; return m;
}

export function person(o = {}) {
  const c = Object.assign({ skin: '#f0b48c', hair: '#4b2c1b', style: 'quiff', top: '#ffc02e', trim: '#e89f12', pants: '#33508c', shoes: '#f4f4f4', eye: '#3f8f6c', scale: 1, fem: false, hood: false, lash: false }, o);
  const skin = soft(std(c.skin, { roughness: 0.52, emissive: c.skin, emissiveIntensity: 0.07 }), '#ff9a6a', 0.5, 2.2), hair = soft(std(c.hair, { roughness: 0.42 }), '#c98a5a', 0.35, 3), top = soft(std(c.top, { roughness: 0.95 }), '#fff0c8', 0.32, 2.4), trim = soft(std(c.trim, { roughness: 0.95 }), '#fff0c8', 0.3, 2.4), pants = soft(std(c.pants, { roughness: 0.95 }), '#a8c4ff', 0.3, 2.4), shoe = soft(std(c.shoes, { roughness: 0.5 }), '#ffffff', 0.25, 2.6), sole = std('#ffffff', { roughness: 0.7 }), dark = basic('#1c1216');
  const root = new THREE.Group(); root.scale.setScalar(c.scale); const hips = new THREE.Group(); root.add(hips);
  const hoodG = new THREE.Group(), cords = [], LOCKS = [];
  // --- torso
  const tw = c.fem ? 0.86 : 1;
  const torso = mesh(lathe(smooth([[0, -0.1], [0.13, -0.1], [0.185 * tw + 0.012, -0.04], [0.19 * tw, 0.08], [0.178 * tw, 0.2], [0.185 * tw, 0.32], [0.165 * tw, 0.42], [0.1, 0.485], [0.06, 0.5]])), top, 0, 0, 0, hips); torso.scale.z = 0.78;
  const hem = mesh(new THREE.TorusGeometry(0.183 * tw, 0.028, 12, 40), trim, 0, -0.045, 0, hips); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.8;
  const pel = mesh(new THREE.SphereGeometry(0.175, 24, 16), pants, 0, -0.08, 0, hips); pel.scale.set(1.02, 0.7, 0.8);
  mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.16, 20), skin, 0, 0.53, 0, hips);
  if (c.hood) {
    const h = mesh(new THREE.TorusGeometry(0.115, 0.047, 14, 36), top, 0, 0.475, -0.02, hips); h.rotation.x = Math.PI / 2 - 0.28; h.scale.set(1.1, 1, 1);
    hoodG.position.set(0, 0.47, -0.1); hips.add(hoodG); const hb = mesh(new THREE.SphereGeometry(0.13, 24, 16), top, 0, -0.05, -0.025, hoodG); hb.scale.set(1.05, 0.9, 0.62);
    [-1, 1].forEach((s) => { const g = new THREE.Group(); g.position.set(s * 0.045, 0.43, 0.125); hips.add(g); mesh(taper([[0, 0, 0], [s * 0.005, -0.07, 0.027], [s * 0.003, -0.15, 0.027]], 0.0085, 10, 8), sole, 0, 0, 0, g); mesh(new THREE.CapsuleGeometry(0.011, 0.018, 4, 8), trim, s * 0.003, -0.155, 0.027, g); cords.push(g); });
    const pk = mesh(new THREE.SphereGeometry(0.12, 24, 12), trim, 0, 0.07, 0.105, hips); pk.scale.set(1, 0.55, 0.42);
  } else { const co = mesh(new THREE.TorusGeometry(0.078, 0.02, 10, 28), trim, 0, 0.485, 0, hips); co.rotation.x = Math.PI / 2; }
  // work outfit: apron + cap
  const work = new THREE.Group(); hips.add(work);
  { const ap = std('#d63a35', { roughness: 0.85 }); const a = mesh(new THREE.CylinderGeometry(0.185, 0.225, 0.42, 28, 1, true, -0.95, 1.9), ap, 0, 0.12, 0.012, work); a.scale.z = 0.8; a.material.side = THREE.DoubleSide;
    [-1, 1].forEach((s) => mesh(taper([[s * 0.1, 0.32, 0.125], [s * 0.115, 0.43, 0.085], [s * 0.07, 0.5, -0.01]], 0.014, 12, 8), ap, 0, 0, 0, work));
    const b = mesh(new THREE.BoxGeometry(0.1, 0.045, 0.012), sole, 0.06, 0.24, 0.162, work); mesh(new THREE.BoxGeometry(0.07, 0.012, 0.004), dark, 0, 0, 0.007, b, false); }
  // --- head
  const head = new THREE.Group(); hips.add(head); const HY = 0.87;
  mesh(shell(() => -0.9999, () => 0.9999, 1, 72, 48, false), skin, 0, 0, 0, head);
  [-1, 1].forEach((s) => { const e = mesh(new THREE.SphereGeometry(0.062, 20, 14), skin, s * 0.272, -0.02, -0.01, head); e.scale.set(0.5, 1.05, 0.8); e.rotation.z = -s * 0.15; });
  const nose = mesh(new THREE.SphereGeometry(c.fem ? 0.031 : 0.04, 20, 14), std(new THREE.Color(c.skin).lerp(new THREE.Color('#e06a4a'), 0.22), { roughness: 0.55 }), 0, -0.055, faceZ(0, -0.055) + 0.012, head); nose.scale.set(1.08, 0.92, 0.9);
  const blush = basic('#ff6a5a', { transparent: true, opacity: 0.17, depthWrite: false });
  const patch = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, faceZ(p.getX(i), p.getY(i)) + 0.0025); g.computeVertexNormals(); return g; };
  [-1, 1].forEach((s) => { const g = new THREE.CircleGeometry(0.045, 24); g.scale(1.15, 0.75, 1); g.translate(s * 0.158, -0.085, 0); mesh(patch(g), blush, 0, 0, 0, head, false); });
  const cheeks = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.15, -0.115, faceZ(0.15, -0.115) - 0.035); head.add(g); mesh(new THREE.SphereGeometry(0.075, 24, 18), skin, 0, 0, 0, g); mesh(new THREE.SphereGeometry(0.0765, 20, 14), basic('#ff6a5a', { transparent: true, opacity: 0.16, depthWrite: false }), 0, 0, 0.0008, g, false); return { s, g }; });
  // eyes
  const EX = 0.103, EY = 0.028, ER = 0.068;
  const eyes = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * EX, EY, faceZ(EX, EY) - 0.021); g.rotation.y = s * 0.2; g.scale.set(1, 1.2, 0.62); head.add(g);
    const ball = mesh(new THREE.SphereGeometry(ER, 28, 20), std('#ffffff', { roughness: 0.25, emissive: '#ffffff', emissiveIntensity: 0.12 }), 0, 0, 0, g, false);
    const ir = new THREE.Group(); g.add(ir); const cap = (r, a, m) => mesh(toFront(new THREE.SphereGeometry(r, 28, 8, 0, TAU, 0, a)), m, 0, 0, 0, ir, false);
    cap(ER * 1.012, 0.66, basic('#1d2a26')); cap(ER * 1.02, 0.58, std(c.eye, { roughness: 0.3, emissive: c.eye, emissiveIntensity: 0.3 })); cap(ER * 1.032, 0.36, basic('#0c0a0e'));
    const hl = new THREE.Group(); g.add(hl); const h1 = mesh(toFront(new THREE.SphereGeometry(ER * 1.05, 16, 6, 0, TAU, 0, 0.17)), basic('#ffffff'), 0, 0, 0, hl, false); h1.rotation.set(-0.3, 0.26, 0); const h2 = mesh(toFront(new THREE.SphereGeometry(ER * 1.05, 12, 6, 0, TAU, 0, 0.08)), basic('#ffffff'), 0, 0, 0, hl, false); h2.rotation.set(0.28, -0.22, 0);
    const lid = (dir) => { const l = new THREE.Group(); g.add(l); const m = mesh(new THREE.SphereGeometry(ER * 1.09, 28, 12, 0, TAU, 0, Math.PI / 2), skin, 0, 0, 0, l, false); if (dir < 0) m.rotation.x = Math.PI; return l; };
    const up = lid(1), lo = lid(-1); const ll = mesh(new THREE.TorusGeometry(ER * 1.1, c.lash ? 0.0065 : 0.0045, 8, 30, Math.PI), dark, 0, 0, 0, up, false); ll.rotation.x = Math.PI / 2;
    if (c.lash) [0.35, 0.75].forEach((a) => { const t = mesh(new THREE.ConeGeometry(0.006, 0.032, 6), dark, s * Math.cos(a) * ER * 1.18, 0.006, Math.sin(a) * ER * 1.18, up, false); t.rotation.set(0.9, 0, -s * 1.0); });
    const brow = mesh(taper([[-0.052, -0.006, -0.004], [0, 0.008, 0.004], [0.052, -0.006, -0.008]], (u) => (c.fem ? 0.0085 : 0.0135) * (0.55 + 0.45 * Math.sin(Math.PI * clamp(u * 0.9 + 0.08))), 14, 10), hair, s * EX, 0, 0, head, false);
    return { s, g, ir, hl, up, lo, brow, ball };
  });
  // mouth: a strip between two lip curves, laid on the face each frame
  const NX = 20, NY = 5; const strip = (mat) => { const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NX + 1) * (NY + 1) * 3), 3)); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1; idx.push(a, d, b, b, d, e); } g.setIndex(idx); const m = mesh(g, mat, 0, 0, 0, head, false); m.frustumCulled = false; return m; };
  const mIn = strip(basic('#571a22', { side: THREE.DoubleSide })), mTe = strip(basic('#ffffff', { side: THREE.DoubleSide })), mTo = strip(basic('#e2606a', { side: THREE.DoubleSide }));
  const lay = (m, fU, fL, w, off) => { const p = m.geometry.attributes.position; let k = 0; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const n = i / NX * 2 - 1, x = n * w, y = lerp(fU(n), fL(n), j / NY); p.setXYZ(k++, x, y, faceZ(x, y) + off); } p.needsUpdate = true; };
  function setMouth({ smile = 0.4, open = 0, wide = 1, side = 0 }, off) {
    const w = 0.082 * wide * (1 + 0.12 * Math.max(0, smile)), y0 = -0.142 + 0.012 * open, lip = 0.0052;
    const mid = (n) => y0 + smile * 0.034 * (n * n - 0.45) + side * n * 0.012, e = (n) => Math.pow(Math.max(0, 1 - n * n), 0.55);
    const U = (n) => mid(n) + (lip + open * 0.014) * (0.35 + 0.65 * e(n)), L = (n) => mid(n) - (lip + 0) * (0.35 + 0.65 * e(n)) - open * 0.09 * e(n);
    lay(mIn, U, L, w, off); mTe.visible = open > 0.18; mTo.visible = open > 0.3;
    if (mTe.visible) lay(mTe, (n) => U(n) - 0.004, (n) => Math.max(L(n), U(n) - 0.004 - 0.024 * Math.min(1, open * 1.6) * e(n)), w * 0.86, off + 0.002);
    if (mTo.visible) lay(mTo, (n) => Math.min(U(n), L(n) + 0.034 * open * e(n)), (n) => L(n) + 0.004, w * 0.62, off + 0.002);
  }
  // --- hair
  const fr = (a) => { const f = Math.abs(a); return f < 0.9 ? 0.52 + 0.05 * Math.cos(a * 3.4 + 0.5) : f < 1.35 ? lerp(0.52, 0.02, (f - 0.9) / 0.45) : f < 1.75 ? lerp(0.02, 0.0, (f - 1.35) / 0.4) : lerp(0.0, -0.62, clamp((f - 1.75) / 0.5)); };
  const HAIRS = new THREE.Group(); head.add(HAIRS); const lock = (pts, r, flat = 0.7, par = HAIRS, m = hair) => { const a = pts[0], k = mesh(taper(pts.map((p) => p.map((v, i) => v - a[i])), (u) => r * Math.pow(Math.sin(Math.PI * (0.12 + 0.86 * u)), 0.75), 22, 14, flat), m, ...a, par); if (par === HAIRS) LOCKS.push(k); return k; };
  const long = new THREE.Group(); head.add(long);   // a year without a barber
  const beard = new THREE.Group(); head.add(beard);
  if (c.style === 'quiff') {
    // combed back in strands: ridges that start at the forehead and run over the crown to the nape
    mesh(shell(fr, () => 0.9999, (a, v) => { const x = Math.sin(a), q = Math.abs(Math.sin(x * 9 + 0.6 * v)); return 1.065 + 0.05 * clamp(v) + 0.03 * Math.pow(q, 0.7) * (1 - 0.6 * clamp((v - 0.9) * 10)); }, 128, 30), hair, 0, 0, 0, HAIRS);
    lock([[-0.2, 0.19, 0.17], [-0.12, 0.3, 0.27], [0.04, 0.37, 0.24], [0.17, 0.34, 0.1]], 0.08);
    lock([[-0.09, 0.19, 0.235], [0.0, 0.29, 0.3], [0.13, 0.33, 0.24], [0.23, 0.27, 0.1]], 0.075);
    lock([[0.05, 0.185, 0.24], [0.13, 0.25, 0.27], [0.21, 0.25, 0.18], [0.27, 0.17, 0.05]], 0.056);
    lock([[-0.22, 0.2, 0.08], [-0.13, 0.33, 0.12], [0.0, 0.375, 0.05], [0.1, 0.35, -0.07]], 0.075);
    lock([[-0.14, 0.22, 0.2], [-0.07, 0.33, 0.26], [0.02, 0.405, 0.24], [0.1, 0.43, 0.19]], 0.045);
    lock([[-0.02, 0.33, -0.1], [0.0, 0.38, -0.16], [0.03, 0.385, -0.22], [0.07, 0.36, -0.26]], 0.03);
    [[-1, 0], [1, 0]].forEach(([s]) => lock([[s * 0.262, 0.12, 0.06], [s * 0.283, 0.04, 0.055], [s * 0.272, -0.035, 0.05]], 0.03, 0.6));
    for (let i = 0; i < 15; i++) { const a = lerp(1.3, TAU - 1.3, i / 14), p = surf(-0.1, a, 1.1), q = surf(-0.62, a, 1.2), r = surf(-0.85, a, 1.55); lock([surf(0.35, a, 1.08), p, q, [r[0] * 1.15, r[1] - 0.035 - 0.03 * M.hash01(i, 5), r[2] * 1.2]], 0.062, 0.7, long); }
    lock([[-0.02, 0.25, 0.27], [-0.1, 0.2, 0.3], [-0.17, 0.09, 0.265]], 0.034, 0.6, long); lock([[0.08, 0.24, 0.27], [0.17, 0.17, 0.27], [0.215, 0.06, 0.225]], 0.034, 0.6, long);
    const bl = (a) => { const f = Math.abs(a); return -0.9; }, bh = (a) => { const f = Math.abs(a); return f < 0.33 ? -0.62 : f < 0.75 ? lerp(-0.62, -0.36, (f - 0.33) / 0.42) : f < 1.35 ? lerp(-0.36, 0.05, (f - 0.75) / 0.6) : 0.05; };
    // beard: jaw shell (front half only) + moustache
    const g = shell((a) => Math.abs(a) > 1.6 ? bh(1.6) - 0.02 : -0.995, (a) => bh(Math.min(1.6, Math.abs(a))), (a, v) => 1.0 + 0.16 * Math.sin(Math.PI * clamp((bh(Math.min(1.5, Math.abs(a))) - v) / 0.75 + 0.08)) * clamp((1.75 - Math.abs(a)) * 3), 72, 16); const bm = std(new THREE.Color(c.hair).lerp(new THREE.Color('#7a4a2c'), 0.25), { roughness: 0.9, side: THREE.DoubleSide }); mesh(g, bm, 0, 0, 0, beard);
    [-1, 1].forEach((s) => lock([[s * 0.004, -0.098, 0.283], [s * 0.05, -0.107, 0.279], [s * 0.098, -0.142, 0.252]], 0.019, 0.7, beard, bm));
  } else if (c.style === 'bun') {
    mesh(shell((a) => Math.max(-0.45, fr(a)), () => 0.9999, 1.09), hair, 0, 0, 0, HAIRS); mesh(new THREE.SphereGeometry(0.12, 24, 18), hair, 0, 0.36, -0.1, HAIRS);
    [-1, 1].forEach((s) => lock([[0, 0.25, 0.27], [s * 0.13, 0.225, 0.24], [s * 0.255, 0.1, 0.1]], 0.05, 0.6));
  } else if (c.style === 'long') {
    mesh(shell((a) => { const f = Math.abs(a); return f < 0.85 ? 0.5 : f < 1.25 ? lerp(0.5, -0.4, (f - 0.85) / 0.4) : -0.7; }, () => 0.9999, 1.1), hair, 0, 0, 0, HAIRS);
    for (let i = 0; i < 13; i++) { const a = lerp(1.25, TAU - 1.25, i / 12), p = surf(0.2, a, 1.12), q = surf(-0.5, a, 1.3); lock([p, q, [q[0] * 1.08, -0.36, q[2] * 1.1 - 0.02], [q[0] * 0.95, -0.5, q[2] * 1.0]], 0.075, 0.8); }
    lock([[0.03, 0.29, 0.25], [-0.13, 0.24, 0.255], [-0.25, 0.06, 0.14]], 0.05, 0.6); lock([[0.03, 0.29, 0.25], [0.17, 0.23, 0.22], [0.265, 0.06, 0.12]], 0.05, 0.6);
  } else if (c.style === 'curly') {
    mesh(shell(fr, () => 0.9999, 1.06), hair, 0, 0, 0, HAIRS); for (let i = 0; i < 44; i++) { const a = M.hash01(i, 1) * TAU - Math.PI, lo = Math.max(0.1, fr(a)), v = lerp(lo, 0.98, M.hash01(i, 2)), p = surf(v, a, 1.14); mesh(new THREE.SphereGeometry(0.065, 12, 10), hair, ...p, HAIRS); }
  } else { mesh(shell(fr, () => 0.9999, (a, v) => 1.06 + 0.05 * clamp(v)), hair, 0, 0, 0, HAIRS); lock([[-0.2, 0.2, 0.17], [-0.05, 0.27, 0.26], [0.15, 0.25, 0.2]], 0.065); }
  const capG = new THREE.Group(); head.add(capG); { const cm = std('#d63a35', { roughness: 0.8 }); mesh(shell((a) => 0.42 - 0.12 * Math.cos(a) * -1, () => 0.9999, 1.18), cm, 0, 0.015, -0.01, capG); const vis = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.018, 32, 1, false, -Math.PI / 2, Math.PI), cm, 0, 0.165, 0.33, capG); vis.scale.set(1.25, 1.6, 1.15); vis.rotation.x = 0.3; mesh(new THREE.SphereGeometry(0.02, 10, 8), sole, 0, 0.395, -0.01, capG); }
  // --- limbs
  const limb = (r0, r1, L, m) => { const g = new THREE.CylinderGeometry(r1, r0, L, 18, 1, true); const k = mesh(g, m, 0, 0, 0, root); mesh(new THREE.SphereGeometry(r1, 18, 12), m, 0, L / 2, 0, k); mesh(new THREE.SphereGeometry(r0, 18, 12), m, 0, -L / 2, 0, k); return k; };
  const UA = 0.235, FA = 0.225, TH = 0.3, SH = 0.3, ar = c.fem ? 0.85 : 1;
  const arms = [-1, 1].map((s) => {
    const u = limb(0.068 * ar, 0.058 * ar, UA, top), f = limb(0.056 * ar, 0.05 * ar, FA, c.bare ? skin : top); if (!c.bare) { const cf = mesh(new THREE.TorusGeometry(0.045 * ar, 0.015, 10, 24), trim, 0, FA / 2 - 0.012, 0, f); cf.rotation.x = Math.PI / 2; }
    const h = new THREE.Group(); root.add(h); const pm = mesh(new THREE.SphereGeometry(HAND, 24, 18), skin, 0, 0.05, 0, h); pm.scale.set(1.02, 1.08, 0.66); mesh(new THREE.SphereGeometry(0.041, 16, 12), skin, 0, 0.008, 0, h);
    const fing = (x, y, L, r, par = h) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(x, y, 0); par.add(a); mesh(new THREE.CapsuleGeometry(r, L, 6, 14), skin, 0, L / 2, 0, a); b.position.y = L; a.add(b); mesh(new THREE.CapsuleGeometry(r * 0.97, L * 0.85, 6, 14), skin, 0, L * 0.42, 0, b); return { a, b }; };
    const fs = [-1, 0, 1].map((k) => fing(k * 0.037, 0.096 - Math.abs(k) * 0.008, 0.036 - Math.abs(k) * 0.004, 0.0215)), th = fing(-s * 0.05, 0.035, 0.03, 0.022); return { s, u, f, h, fs, th };
  });
  const legs = [-1, 1].map((s) => {
    const u = limb(0.092 * ar, 0.078 * ar, TH, pants), f = limb(0.078 * ar, 0.07 * ar, SH, pants); const ft = new THREE.Group(); root.add(ft);
    const b = mesh(new THREE.SphereGeometry(0.085, 24, 16), shoe, 0, 0.055, 0.045, ft); b.scale.set(0.85, 0.72, 1.45); const so = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.032, 28), sole, 0, 0.016, 0.045, ft); so.scale.set(0.9, 1, 1.52); return { s, u, f, ft };
  });
  const Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3();
  const place = (m, a, b) => { m.position.copy(a).lerp(b, 0.5); D.copy(b).sub(a); const L = D.length() || 1e-4; m.quaternion.setFromUnitVectors(Y, D.divideScalar(L)); };
  function ik(a, tgt, l1, l2, pole) {
    const d = tgt.clone().sub(a); let L = d.length(); const mx = (l1 + l2) * 0.999; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } if (L < 0.08) { d.set(0, -0.08, 0); L = 0.08; } const e = a.clone().add(d), dir = d.clone().divideScalar(L);
    const x = (L * L + l1 * l1 - l2 * l2) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize(); return [a.clone().addScaledVector(dir, x).addScaledVector(p, h), e];
  }
  const P = {
    root, head, hips, arms, legs, cfg: c, eyes, faceZ, EX, EY, ER,
    // world point of a hand/head after pose()
    at(o3) { root.updateMatrixWorld(true); return o3.getWorldPosition(new THREE.Vector3()); },
    pose(p = {}) {
      root.position.set(...(p.pos || [0, 0, 0])); root.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ');
      const hy = 0.735 + (p.hip ? p.hip[1] : 0); hips.position.set(p.hip ? p.hip[0] : 0, hy, p.hip ? p.hip[2] : 0); hips.rotation.set(p.lean || 0, p.twist || 0, p.tilt || 0, 'YXZ');
      const br = p.breath || 0; torso.scale.set(1 + br * 0.02, 1, 0.78 + br * 0.03); const sq = p.squash || 0; hips.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      head.position.set(0, HY - 0.0, 0.012); const [hp, hyaw, hr] = p.head || [0, 0, 0]; head.rotation.set(hp, hyaw, hr, 'YXZ'); head.position.z += Math.sin(hp) * 0.07; head.position.x = -Math.sin(hr) * 0.08;
      work.visible = !!p.work; capG.visible = !!p.work; HAIRS.children.forEach((m, i) => { m.visible = p.hat ? i === 0 : !p.work || i === 0 || i > 5; }); const g = p.beard || 0; beard.visible = g > 0.02; beard.scale.set(lerp(0.95, 1, g), lerp(0.95, 1, g), lerp(0.93, 1, g)); long.visible = (p.long ?? g) > 0.5;
      root.updateMatrix(); hips.updateMatrix();
      const H = p.hands || [[-0.29, 0.77, 0.07], [0.29, 0.77, 0.07]], F = p.feet || [[-0.1, 0, 0], [0.1, 0, 0]];
      arms.forEach((A, i) => { const a = new THREE.Vector3(A.s * 0.172 * tw, 0.405, 0).applyMatrix4(hips.matrix), po = p.elbow?.[i] || [A.s * 0.75, -0.5, -0.65], [e, w] = ik(a, V(H[i]), UA, FA, V(po)); place(A.u, a, e); place(A.f, e, w); A.h.position.copy(w); { const y = p.handDir?.[i] ? V(p.handDir[i]).normalize() : w.clone().sub(e).normalize(), z = V(p.palm?.[i] || [-A.s, -0.15, -0.35]); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new THREE.Vector3().crossVectors(y, z); A.h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); const hr2 = p.handRot?.[i]; if (hr2) A.h.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...hr2)));
        const g = gripOf(p.hand?.[i]), ord = A.s > 0 ? [0, 1, 2] : [2, 1, 0]; ord.forEach((n, k) => { const F0 = A.fs[n], c0 = g[1 + k]; F0.a.rotation.set(c0 * 0.9, 0, -(n - 1) * g[0]); F0.b.rotation.x = c0; }); A.th.a.rotation.set(0.35 + g[5] * 0.5, 0, A.s * g[4]); A.th.b.rotation.set(g[5] * 0.4, 0, -A.s * g[5] * 0.9); } });
      legs.forEach((A, i) => { const a = new THREE.Vector3(A.s * 0.088, -0.08, 0).applyMatrix4(hips.matrix), f = V(F[i]), fr3 = F[i][3] || 0, an = new THREE.Vector3(f.x, f.y + 0.085, f.z), [e, w] = ik(a, an, TH, SH, V(p.knee?.[i] || [A.s * 0.18, 0.15, 1])); place(A.u, a, e); place(A.f, e, w); A.ft.position.set(w.x, w.y - 0.085, w.z); A.ft.rotation.set(fr3, A.s * 0.14, 0); });
      const wd = p.wind || 0, wt = p.t || 0, hb2 = p.hair || [0, 0];
      LOCKS.forEach((m, i) => { const f = Math.sin(wt * (31 + i * 2.3) + i * 1.9) * 0.16 + Math.sin(wt * (19 + i) + i) * 0.1; m.rotation.set(-wd * (0.55 + 0.25 * (i % 3)) + wd * f + hb2[0] * (0.7 + 0.2 * (i % 3)), 0, wd * f * 0.8 + hb2[1] * (0.7 + 0.2 * (i % 2))); m.scale.setScalar(1 + wd * 0.12); });
      hoodG.rotation.set(wd * (-2.0 + 0.16 * Math.sin(wt * 27)) + hb2[0] * 0.5, 0, wd * 0.1 * Math.sin(wt * 23)); cords.forEach((g, i) => { g.rotation.set(wd * (-2.5 + 0.35 * Math.sin(wt * 33 + i * 2)) + hb2[0], 0, wd * 0.4 * Math.sin(wt * 29 + i * 3) + hb2[1]); });
      const pf = p.face?.puff || 0; cheeks.forEach(({ s: cs, g }, i) => { const f = 1 + 0.13 * wd * Math.sin(wt * 38 + i * 2.1); g.visible = pf > 0.02; g.scale.set((0.55 + 0.6 * pf) * f, (0.55 + 0.5 * pf) * (2 - f), 0.5 + 0.55 * pf); g.position.y = -0.115 + 0.012 * pf * Math.sin(wt * 38 + i * 2.1 + 1) + 0.02 * pf; });
      const x = Object.assign({ blink: 0, squint: 0, brow: 0, sad: 0, look: [0, 0], smile: 0.4, open: 0, wide: 1 }, p.face || {});
      eyes.forEach((E) => { const k = clamp(Math.max(x.blink, x.squint * 0.72)); E.up.rotation.x = lerp(-0.98 - 0.25 * Math.max(0, x.brow), 0.06, k); E.lo.rotation.x = lerp(1.15 - x.squint * 0.3, -0.06 + 0.04, Math.max(x.blink, x.squint * 0.55)); E.ir.rotation.set(-x.look[1] * 0.5, x.look[0] * 0.55 - E.s * 0.12, 0); E.hl.rotation.set(-x.look[1] * 0.32, x.look[0] * 0.36 - E.s * 0.1, 0); E.hl.visible = k < 0.9;
        const by = 0.133 + x.brow * 0.026 - k * 0.012; E.brow.position.set(E.s * EX, by, faceZ(EX, by) + 0.008); E.brow.rotation.set(0, E.s * 0.36, -E.s * (0.06 + 0.42 * x.sad)); });
      setMouth(x, 0.004 + (beard.visible ? 0.012 : 0));
      return P;
    },
  };
  root.traverse((m) => { if (m.isMesh && m.material.isMeshBasicMaterial) { m.castShadow = false; m.receiveShadow = false; } });
  P.pose(); return P;
}
// hand shapes: [spread, curl of index, middle, ring, thumb out, thumb curl]
export const GRIPS = { relax: [0.1, 0.35, 0.45, 0.55, 0.6, 0.2], open: [0.34, -0.05, -0.05, -0.05, 1.05, -0.1], flat: [0.06, 0.02, 0.02, 0.02, 0.5, 0], fist: [0.0, 1.75, 1.75, 1.75, 0.2, 1.0], point: [0.0, 0.0, 1.75, 1.75, 0.2, 1.0], grab: [0.12, 0.95, 0.95, 0.95, 0.7, 0.6], claw: [0.36, 0.75, 0.75, 0.75, 1.1, 0.5], thumb: [0.0, 1.75, 1.75, 1.75, 1.35, -0.1] };
const gripOf = (g) => (typeof g === 'string' ? GRIPS[g] : g) || GRIPS.relax;
export const mixGrip = (a, b, k) => gripOf(a).map((v, i) => lerp(v, gripOf(b)[i], k));
// a walk: phase in cycles; returns feet, hands, hip bob
export function walk(ph, st = 0.2, up = 0.09, swing = 0.17) {
  const f = (q) => { const a = q * TAU; return [0, Math.max(0, Math.sin(a)) * up, -Math.cos(a) * st, Math.max(0, Math.sin(a + 0.9)) * 0.5 - 0.15 * Math.max(0, -Math.cos(a))]; }, A = f(ph), B = f(ph + 0.5), s = Math.cos(ph * TAU);
  return { feet: [[-0.09, A[1], A[2], A[3]], [0.09, B[1], B[2], B[3]]], hands: [[-0.27, 0.8 + 0.03 * Math.abs(s), 0.05 + swing * s], [0.27, 0.8 + 0.03 * Math.abs(s), 0.05 - swing * s]], hip: [0, -0.03 + 0.02 * Math.cos(ph * 2 * TAU), 0], twist: 0.12 * s, lean: 0.05 };
}
export const CAST = {
  nico: () => person({ hood: true }),
  mom: () => person({ style: 'bun', hair: '#8d8790', top: '#8a63d2', trim: '#7450b8', pants: '#5a4a6e', fem: true, eye: '#6b4a2e', shoes: '#b0567a', scale: 0.95, lash: true }),
  andrea: () => person({ style: 'long', hair: '#2a1720', top: '#ff6f91', trim: '#e2557a', pants: '#3b4a7a', fem: true, eye: '#5b3a22', lash: true, scale: 0.97, skin: '#e8a67c' }),
  other: () => person({ style: 'short', hair: '#1d1a22', top: '#2f8f83', trim: '#24766c', pants: '#3a3a46', eye: '#4a3220', skin: '#d99a6c', scale: 1.04 }),
  beto: () => person({ style: 'curly', hair: '#2b1a12', top: '#4c7dff', trim: '#3a66da', pants: '#6a5a48', eye: '#4a3220', skin: '#b87a50' }),
  caro: () => person({ style: 'long', hair: '#b4552a', top: '#57c98a', trim: '#43ae74', pants: '#46506e', fem: true, eye: '#4a7a9a', lash: true, skin: '#f5c4a4' }),
  doc: () => person({ style: 'bun', hair: '#3a2418', top: '#f7fbff', trim: '#bfe3ea', pants: '#4fb6c0', fem: true, eye: '#3a6a5a', lash: true, skin: '#c98a60', shoes: '#ffffff' }),
};
