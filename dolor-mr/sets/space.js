// Space and the city: the rock, the ship, dust, and a skyline that can be hit. set(o) writes all state.
import { THREE } from '../lib/gl.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as M from '../lib/motion.js';
import { Builder, std, basic, mesh, tex, taper } from './kit.js';
import { base } from './places.js';
import { globe, inst } from './world.js';
const { hash01: h, lerp, clamp, TAU, E } = M;

// ---- a cratered rock, unit radius
function rockGeo(seed = 1, bump = 1) {
  let g = new THREE.SphereGeometry(1, 110, 74); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position, v = new THREE.Vector3(), cr = Array.from({ length: 24 }, (_, i) => { const a = h(i, seed) * TAU, z = h(i, seed + 1) * 2 - 1, r = Math.sqrt(1 - z * z); return [new THREE.Vector3(Math.cos(a) * r, z, Math.sin(a) * r), 0.13 + 0.3 * Math.pow(h(i, seed + 2), 2)]; }), col = new Float32Array(p.count * 3), A = new THREE.Color('#8d8078'), B = new THREE.Color('#4a4048'), C = new THREE.Color('#c0ab98'), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const n = Math.sin(v.x * 2.3 + seed) * Math.cos(v.y * 2.9 + seed * 2) + 0.5 * Math.sin(v.z * 5.1 + v.x * 3.7 + seed) + 0.28 * Math.sin(v.y * 9.7 + v.z * 7.3) * Math.cos(v.x * 8.9), f = 0.03 * Math.sin(v.x * 15 + v.y * 11 + 2 * Math.sin(v.z * 6)) * Math.sin(v.z * 14 - v.y * 9 + 2 * Math.sin(v.x * 5)); let d = 0.1 * n + 0.35 * f, sh = 0.5 + 0.25 * n;
    for (const [c, r] of cr) { const a = v.angleTo(c) / r; if (a < 1.35) { d += r * (a < 1 ? -0.34 * (1 - a * a) : 0) + r * 0.13 * Math.exp(-((a - 1.03) ** 2) / 0.02); sh += a < 0.9 ? -0.45 * (1 - a * a) : 0.45 * Math.exp(-((a - 1.03) ** 2) / 0.015); } }
    v.multiplyScalar(1 + d * bump); p.setXYZ(i, v.x * 1.12, v.y * 0.92, v.z); q.copy(B).lerp(A, clamp(sh * 1.3)).lerp(C, clamp(sh - 0.75) * 1.4); col.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const RG = {}; export const rock = (par, seed = 1) => mesh(RG[seed] || (RG[seed] = rockGeo(seed)), std('#ffffff', { vertexColors: true, roughness: 0.95 }), 0, 0, 0, par);
// a cloud of soft balls: put(d, centre, size), d = seconds since the hit
export function puff(par, n, cols, o = {}) {
  const m = inst(new THREE.IcosahedronGeometry(1, o.basic ? 3 : 1), o.basic ? basic('#ffffff') : std('#ffffff', { roughness: 1, flatShading: true }), n, par); m.castShadow = !o.basic; for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(cols[i % cols.length]));
  m.boom = (d, c, R, life = 1.6) => { m.visible = d > 0 && d < life; if (!m.visible) return; for (let i = 0; i < n; i++) { const a = h(i, 31) * TAU, z = h(i, 32) * 2 - 1, r = Math.sqrt(1 - z * z), k = (1 - Math.exp(-3.2 * d)) * R * (0.35 + 0.75 * h(i, 33)), s = R * (o.basic ? 0.14 + 0.2 * h(i, 34) : 0.012 + 0.05 * Math.pow(h(i, 34), 4)) * Math.min(1, d * 9) * Math.max(0, 1 - Math.pow(d / life, 1.6)); m.put(i, [c[0] + Math.cos(a) * r * k, c[1] + z * k, c[2] + Math.sin(a) * r * k], [d * 3 * h(i, 35) + i, d * 3 * h(i, 36), 0], s); } m.instanceMatrix.needsUpdate = true; }; m.visible = false; return m;
}

// ---- space: the planet from world.js + rocks, ship, sun, dotted course
export function space() {
  const S = globe(), PR = S.props, { L } = S; S.rock = rock(PR, 1); S.moon = rock(PR, 5);
  { const g = new THREE.Group(), k = new Builder(); PR.add(g); k.box(0.34, 0.34, 0.42, 0, 0, 0, '#e8c06a', { r: 0.03 }); k.box(0.36, 0.1, 0.36, 0, 0.08, 0, '#f6f2e8', { r: 0.02 }); k.cyl(0.13, 0.05, 0.12, 0, 0.02, -0.26, '#d8dee6', { rx: Math.PI / 2 }); k.cyl(0.05, 0.09, 0.14, 0, -0.02, 0.27, '#4a5266', { rx: Math.PI / 2 }); [-1, 1].forEach((s) => { k.box(0.16, 0.03, 0.03, s * 0.24, 0, 0, '#c0c8d0'); k.box(1.0, 0.36, 0.02, s * 0.82, 0, 0, '#2d56d8'); for (let i = 0; i < 6; i++) k.box(0.012, 0.36, 0.026, s * (0.36 + i * 0.184), 0, 0, '#cfe0ff'); k.box(1.0, 0.012, 0.026, s * 0.82, 0, 0, '#cfe0ff'); }); k.bake(std('#ffffff', { vertexColors: true, roughness: 0.45, emissive: '#30343c' }), g); S.flame = mesh(new THREE.ConeGeometry(0.075, 0.5, 16).rotateX(Math.PI / 2), basic('#8fe0ff', { transparent: true, opacity: 0.85 }), 0, -0.02, 0.58, g, false); S.ship = g; }
  S.sun = mesh(new THREE.SphereGeometry(1, 32, 24), basic('#fff6d8'), 0, 0, 0, PR, false); S.dust = puff(PR, 700, ['#c8b8a4', '#9a8c80', '#e8dcc8', '#7a6e68']); S.fire = puff(PR, 26, ['#fff4c0', '#ffc050', '#ff8a3c'], { basic: true });
  const ND = 60; S.dots = inst(new THREE.SphereGeometry(1, 8, 6), basic('#ffffff'), ND, PR); S.dots.castShadow = false;
  S.course = (pts, col, n = 1, r = 0.028, t = 0) => { S.dots.visible = true; S.dots.material.color.set(col); const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); for (let i = 0; i < ND; i++) { const u = ((i + (t * 2) % 1) / ND), p = c.getPoint(clamp(u)); S.dots.put(i, [p.x, p.y, p.z], [0, 0, 0], u < n ? r : 0); } S.dots.instanceMatrix.needsUpdate = true; };
  const old = S.set; S.set = (o = {}) => { old(o); [S.rock, S.moon, S.ship, S.sun, S.dust, S.fire, S.dots].forEach((m) => { m.visible = false; }); if (o.key) { L.aim(o.key, [0, 0, 0], 5); L.key.intensity = o.ki ?? 3.0; L.key.color.set('#fff2dc'); } if (o.rim) { L.rim.position.set(...o.rim); L.rim.intensity = o.ri ?? 2.5; } };
  return S;
}

// ---- a skyline on the horizon, its centre at C; it can be aimed at, lit, flattened
const C = [0, 0, -30];
export function city() {
  const S = base('#9fd0f4', 0.35), { world: W, props: PR, L, scene } = S; S.C = C; S.sky = mesh(new THREE.SphereGeometry(75, 24, 16), basic('#ffffff', { side: THREE.BackSide, map: tex(8, 256, () => {}) }), 0, 0, 0, W, false); S.sky.position.set(0, 0, -20);
  const skies = {}; for (const [k, a, b] of [['day', '#4fa6ea', '#dcf1ff'], ['dusk', '#4a3a78', '#ff9a6a'], ['night', '#070b26', '#2c3470'], ['snow', '#5f8cc4', '#cfe2f4'], ['ash', '#3a2a34', '#b8684a']]) skies[k] = tex(8, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, a); g.addColorStop(0.52, b); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, 8, 256); });
  S.gm = std('#ffffff', { roughness: 0.95 }); mesh(new THREE.CircleGeometry(90, 48).rotateX(-Math.PI / 2), S.gm, 0, -0.02, -20, W);
  S.hill = mesh(new THREE.SphereGeometry(9, 48, 24), std('#6fbf78', { roughness: 1 }), 0, -9, 0, W); S.hill.scale.set(1.5, 1, 0.9);
  // windows as a texture; roofs come out as the building colour
  const wt = tex(128, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 256); for (let r = 0; r < 9; r++) for (let i = 0; i < 4; i++) { c.fillStyle = '#7f93b4'; c.fillRect(12 + i * 28, 12 + r * 27, 18, 16); } }), et = tex(128, 256, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 256); for (let r = 0; r < 9; r++) for (let i = 0; i < 4; i++) if (h(r * 4 + i, 61) > 0.4) { c.fillStyle = '#ffd98a'; c.fillRect(12 + i * 28, 12 + r * 27, 18, 16); } });
  const side = std('#ffffff', { map: wt, emissiveMap: et, emissive: '#ffffff', emissiveIntensity: 0 }), roof = std('#ffffff'), B = []; for (let i = -10; i <= 10; i++) for (let j = -8; j <= 8; j++) { const q = (i + 10) * 20 + j + 8, x = i * 1.75 + (h(q, 1) - 0.5) * 0.35, z = j * 1.75 + (h(q, 2) - 0.5) * 0.35, d = Math.hypot(x, z); if (d > 17.5 || i % 5 === 0 && Math.abs(i) > 0 && h(q, 9) < 0.7) continue; B.push([x, z, d, 1.05 + 0.35 * h(q, 3), 0.9 + 1.3 * h(q, 4) + 6.8 * Math.exp(-d * d / 42) * (0.35 + 0.65 * h(q, 5)), q]); }
  const bm = inst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), [side, side, roof, roof, side, side], B.length, PR), CS = ['#f2c46a', '#e8917a', '#7fb8d8', '#e8e0d0', '#9ac48e', '#c0a8d8', '#d8dfe8'].map((c) => new THREE.Color(c)), ash = new THREE.Color('#4a3c3a'), white = new THREE.Color('#f2f7ff'), cc = new THREE.Color();
  S.ball = mesh(new THREE.SphereGeometry(1, 40, 28), basic('#fff8e0'), 0, 0, 0, PR, false); S.ball2 = mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshBasicMaterial({ color: '#ffb050', transparent: true, opacity: 0.22, depthWrite: false }), 0, 0, 0, PR, false); S.fl = new THREE.PointLight('#ffd090', 0, 0, 0.6); scene.add(S.fl);
  S.wave = mesh(new THREE.TorusGeometry(1, 0.035, 10, 80).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff0d0', transparent: true, opacity: 0.7, depthWrite: false }), 0, 0, 0, PR, false);
  const ND = 620; S.dust = inst(new THREE.IcosahedronGeometry(1, 2), std('#ffffff', { roughness: 1, emissive: '#7a5444', emissiveIntensity: 0.35 }), ND, PR); for (let i = 0; i < ND; i++) S.dust.setColorAt(i, new THREE.Color(['#c8a07c', '#a8806a', '#e0bc94', '#8a6a5c'][i % 4]));
  S.rings = [1, 2, 3].map((k) => { const m = mesh(new THREE.RingGeometry(k * 4 - 0.55, k * 4, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2f2f', transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), C[0], 0.1, C[2], PR, false); m.renderOrder = 9; return m; });
  S.rock = rock(PR, 1); S.trail = inst(new THREE.IcosahedronGeometry(1, 2), std('#ffffff', { roughness: 1, emissive: '#fff0dc', emissiveIntensity: 0.35 }), 90, PR); S.trail.castShadow = false;
  // one tall building, used as a ruler
  { const g = new THREE.Group(), k = new Builder(); PR.add(g); k.box(4.4, 13, 4, 0, 6.5, 0, '#e8917a', { r: 0.05 }); k.box(4.7, 0.35, 4.3, 0, 13.1, 0, '#fff6ea'); for (let r = 0; r < 11; r++) for (let i = 0; i < 4; i++) { k.box(0.74, 0.74, 0.1, -1.5 + i, 1.7 + r * 1.05, 2.0, '#fff6ea'); k.box(0.58, 0.58, 0.12, -1.5 + i, 1.7 + r * 1.05, 2.0, h(r * 4 + i, 3) > 0.35 ? '#5f9cc8' : '#ffe2a0'); } k.box(1.2, 1.0, 0.14, 0, 0.5, 2.0, '#5a3a30'); k.bake(null, g); S.tower = g; }
  S.phone = null;
  // o: mood, hit (seconds since the airburst), fire [pos, r], aim (rings 0..1), snow, streak (seconds), compare
  S.set = (o = {}) => {
    const m = o.mood || 'day', t = o.t || 0, D = { day: ['#fff2da', 3.0, 0.8, '#7fbf84', [-14, 22, 4]], dusk: ['#ffb27a', 2.2, 0.5, '#7a7a74', [-20, 10, 0]], night: ['#8fa8ff', 0.8, 0.45, '#2a3a4a', [-14, 20, 4]], snow: ['#fff0dc', 2.2, 0.75, '#eef4fb', [-18, 12, 2]], ash: ['#ff9a6a', 1.3, 0.4, '#5a4842', [-14, 12, 4]] }[m], hit = o.hit ?? -1, R = hit > 0.35 ? (hit - 0.35) * 13 : 0;
    S.sky.material.map = skies[m]; S.sky.material.color.set('#ffffff'); if (o.flash) S.sky.material.color.lerp(cc.set('#fffbe8'), o.flash); L.aim(D[4], [0, 0, o.near ? 0 : -26], o.near ? 8 : 21); L.key.shadow.camera.far = 80; L.key.shadow.camera.updateProjectionMatrix(); L.key.color.set(D[0]); L.key.intensity = D[1]; L.hemi.intensity = D[2]; L.rim.position.set(6, 8, -50); L.rim.color.set(o.rim || '#cfe4ff'); L.rim.intensity = o.ri ?? 1.2; S.gm.color.set(D[3]); S.hill.visible = !o.nohill; S.hill.material.color.set(m === 'snow' ? '#f6faff' : m === 'day' ? '#6fbf78' : m === 'night' ? '#2c5a58' : '#7a7a58'); side.emissiveIntensity = o.lit ?? (m === 'night' ? 0.9 : m === 'dusk' && !o.dark ? 0.35 : 0);
    B.forEach(([x, z, d, w, H, q], i) => { const k = clamp((R - d) / 2.6), kk = E.outCubic(k); bm.put(i, [C[0] + x * (1 + 0.05 * kk), 0, C[2] + z * (1 + 0.05 * kk)], [(h(q, 6) - 0.5) * 0.5 * kk, (h(q, 7) - 0.5) * kk, (h(q, 8) - 0.5) * 0.7 * kk], o.compare ? 0 : [w, Math.max(0.12, H * lerp(1, 0.07 + 0.09 * h(q, 10), kk)), w]); cc.copy(CS[q % 7]); if (m === 'snow') cc.lerp(white, 0.4); if (o.grey) cc.lerp(ash, o.grey * 0.45); bm.setColorAt(i, cc.lerp(ash, kk)); }); bm.instanceMatrix.needsUpdate = bm.instanceColor.needsUpdate = true;
    const f = o.fire; S.ball.visible = S.ball2.visible = !!f && !o.hide; if (f) { S.ball.position.set(...f[0]); S.ball2.position.set(...f[0]); S.ball.scale.setScalar(f[1]); S.ball2.scale.setScalar(f[1] * (1.28 + 0.05 * Math.sin(t * 40))); S.ball.material.color.set(f[2] || '#fff8e0'); S.fl.position.set(f[0][0], f[0][1] - f[1], f[0][2] + 3); } S.fl.intensity = f ? o.light || 0 : 0;
    S.wave.visible = R > 0 && R < 26; S.wave.position.set(C[0], 0.8, C[2]); S.wave.scale.setScalar(Math.max(0.01, R)); S.wave.material.opacity = 0.8 * clamp(1 - R / 26);
    S.dust.visible = R > 0; if (R > 0) { for (let i = 0; i < ND; i++) { const a = h(i, 41) * TAU, e = Math.min(R, 17 * Math.sqrt(h(i, 42))), age = Math.max(0, hit - 0.35 - e / 13), s = (0.3 + 0.75 * h(i, 43) * h(i, 45)) * Math.min(1, age * 3.5) * (R > e ? 1 : 0) * (1 - 0.75 * clamp(age - 0.5)); S.dust.put(i, [C[0] + Math.cos(a) * (e + age * 0.8), 0.3 + age * 2.6 * h(i, 44) * h(i, 46) + 0.3 * s, C[2] + Math.sin(a) * (e + age * 0.8)], [0, 0, 0], s); } S.dust.instanceMatrix.needsUpdate = true; }
    S.rings.forEach((r, i) => { r.visible = o.aim > 0; const k = clamp((o.aim || 0) * 3 - (2 - i)); r.scale.setScalar(lerp(2.4, 1, E.outCubic(k)) * (1 + 0.03 * Math.sin(t * 9 - i))); r.material.opacity = 0.85 * k; });
    S.tower.visible = !!o.compare; S.rock.visible = false; const st = o.streak ?? -1; S.trail.visible = st > 0; if (st > 0) { for (let i = 0; i < 90; i++) { const u = i / 90, on = u < st / 0.9, age = Math.max(0, st - u * 0.9), p = S.path(u); S.trail.put(i, [p[0] + (h(i, 51) - 0.5) * 0.35 * (1 + age), p[1] + (h(i, 52) - 0.5) * 0.4 * (1 + age), p[2]], [0, 0, 0], on ? (0.22 + 0.45 * h(i, 53)) * (0.5 + 0.5 * clamp(age * 2)) * (0.45 + 0.8 * u) : 0); } S.trail.instanceMatrix.needsUpdate = true; }
  };
  S.path = (u) => [lerp(15, -5, u), lerp(22, 12.5, u), -34]; return S;
}
