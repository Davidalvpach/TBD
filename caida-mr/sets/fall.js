// Ten kilometres of air: dome, countryside far below, clouds rushing up, the airliner he fell from, and a backpack full of socks.
import { THREE } from '../lib/gl.js';
import * as M from '../lib/motion.js';
import { std, basic, mesh, taper, lathe, smooth, tex, txt, plane, Builder } from './kit.js';
import { base } from './places.js';
import { inst } from './world.js';
import { soft } from './people.js';
const { lerp, clamp, TAU, hash01: h } = M;
const mod = (a, n) => ((a % n) + n) % n;

// the ground from the air: fields, a river, woods, a town, a lake; fades into haze at the edge
const land = () => tex(2048, 2048, (c, w) => {
  c.fillStyle = '#86b45c'; c.fillRect(0, 0, w, w); const col = ['#9cc468', '#c9cf6e', '#7aa854', '#e0c873', '#6c9a50', '#b3cf74', '#d3b765', '#5f9150'];
  c.save(); c.translate(w / 2, w / 2); c.rotate(0.35); for (let i = -13; i < 13; i++) for (let j = -13; j < 13; j++) { const k = (i + 20) * 41 + j + 20, x = i * 112 + 30 * h(k, 1), y = j * 112 + 30 * h(j + 20, 2); c.fillStyle = col[Math.floor(h(k, 3) * 8)]; c.fillRect(x, y, 108 + 22 * h(k, 4), 108); if (h(k, 5) > 0.45) { c.strokeStyle = 'rgba(70,90,30,.16)'; c.lineWidth = 3; for (let q = 8; q < 104; q += 11) { c.beginPath(); c.moveTo(x + 4, y + q); c.lineTo(x + 104, y + q); c.stroke(); } } } c.restore();
  for (let i = 0; i < 60; i++) { const a = h(i, 6) * TAU, r = 1000 * Math.sqrt(h(i, 7)), x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r; for (let j = 0; j < 16; j++) { c.fillStyle = ['#3f7a48', '#4a8a50', '#356c42'][j % 3]; c.beginPath(); c.arc(x + 70 * (h(i * 20 + j, 8) - 0.5), y + 70 * (h(i * 20 + j, 9) - 0.5), 9 + 13 * h(i * 20 + j, 10), 0, TAU); c.fill(); } }
  const river = (lw, s) => { c.strokeStyle = s; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(-20, 620); c.bezierCurveTo(500, 420, 620, 1100, 1020, 960); c.bezierCurveTo(1400, 830, 1380, 1500, 2080, 1480); c.stroke(); }; river(64, '#d8cf98'); river(50, '#4fa8dc'); river(22, '#6cc0ec');
  c.fillStyle = '#d8cf98'; c.beginPath(); c.ellipse(1400, 620, 190, 130, 0.4, 0, TAU); c.fill(); c.fillStyle = '#4fa8dc'; c.beginPath(); c.ellipse(1400, 620, 178, 118, 0.4, 0, TAU); c.fill();
  c.strokeStyle = '#efe6cf'; c.lineWidth = 9; c.beginPath(); c.moveTo(300, 2060); c.quadraticCurveTo(900, 1300, 760, 760); c.quadraticCurveTo(700, 300, 1100, -20); c.stroke();
  for (let i = 0; i < 90; i++) { const x = 690 + 230 * (h(i, 11) - 0.5), y = 820 + 240 * (h(i, 12) - 0.5), s = 11 + 10 * h(i, 13); c.fillStyle = 'rgba(40,50,40,.3)'; c.fillRect(x + 4, y + 5, s, s); c.fillStyle = ['#e2694f', '#f4ead2', '#d9584a', '#c9cfd8'][i % 4]; c.fillRect(x, y, s, s); }
  const g = c.createRadialGradient(w / 2, w / 2, w * 0.16, w / 2, w / 2, w * 0.5); g.addColorStop(0, 'rgba(178,220,246,.10)'); g.addColorStop(0.55, 'rgba(178,220,246,.5)'); g.addColorStop(1, 'rgba(178,220,246,1)'); c.fillStyle = g; c.fillRect(0, 0, w, w);
});

export function airliner(par) {
  const g = new THREE.Group(), k = new Builder(); par.add(g);
  const body = soft(std('#f8fafc', { roughness: 0.35 }), '#ffffff', 0.3); const f = mesh(lathe(smooth([[0.001, -4.6], [0.16, -4.4], [0.34, -3.6], [0.55, -2.4], [0.58, 0], [0.58, 2.6], [0.5, 3.5], [0.3, 4.1], [0.001, 4.35]], 50), 36), body, 0, 0, 0, g); f.rotation.x = Math.PI / 2;
  const belly = mesh(new THREE.CylinderGeometry(0.592, 0.592, 5.6, 36, 1, true, Math.PI * 0.72 + Math.PI / 2, 0.5), std('#e8402f', { side: THREE.DoubleSide, roughness: 0.4 }), 0, 0, 0.1, g); belly.rotation.x = Math.PI / 2; const b2 = belly.clone(); b2.rotation.set(Math.PI / 2, Math.PI, 0); void b2;
  [-1, 1].forEach((s) => { const sh = new THREE.Shape(); sh.moveTo(0, 0.9); sh.lineTo(4.4, -1.1); sh.lineTo(4.4, -1.6); sh.lineTo(0, -0.7); const w = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), std('#dfe7ef', { roughness: 0.4, side: THREE.DoubleSide }), 0, -0.25, 0.3, g); w.rotation.x = Math.PI / 2; w.scale.x = s; w.rotation.y = -s * 0.08;
    const t = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), std('#dfe7ef', { roughness: 0.4, side: THREE.DoubleSide }), 0, 0.15, -3.9, g); t.rotation.x = Math.PI / 2; t.scale.set(s * 0.4, 0.45, 1);
    k.cyl(0.24, 0.2, 0.9, s * 1.6, -0.55, 0.35, '#e8402f', { rx: Math.PI / 2 }); k.cyl(0.2, 0.2, 0.06, s * 1.6, -0.55, 0.8, '#2a2f3a', { rx: Math.PI / 2 }); for (let i = 0; i < 15; i++) k.add(new THREE.SphereGeometry(0.065, 10, 8), '#26324a', s * 0.55, 0.14, 2.6 - i * 0.36, 0, 0, 0, [0.5, 1.2, 1]); });
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(1.3, 0); fin.lineTo(0.25, 1.5); fin.lineTo(-0.2, 1.5); mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.08, bevelEnabled: false }), std('#e8402f', { roughness: 0.4, side: THREE.DoubleSide }), 0.04, 0.3, -4.1, g).rotation.y = -Math.PI / 2;
  k.add(new THREE.BoxGeometry(0.1, 0.62, 0.42), '#1a1420', 0.55, 0.02, 2.95); k.add(new THREE.BoxGeometry(0.06, 0.6, 0.4), '#f8fafc', 0.78, 0.02, 3.3, 0, 0.9, 0); k.bake(null, g); return g;
}

export function air() {
  const S = base('#4f9be4', 0.75), { world: W, L, scene } = S; scene.environmentIntensity = 0.55;
  const dome = mesh(new THREE.SphereGeometry(85, 32, 24), basic('#ffffff', { side: THREE.BackSide, toneMapped: true, map: tex(8, 512, (c) => { const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#1b5fc4'); g.addColorStop(0.3, '#3a8ae2'); g.addColorStop(0.47, '#9ed4f6'); g.addColorStop(0.53, '#d8effa'); g.addColorStop(1, '#b2dcf6'); c.fillStyle = g; c.fillRect(0, 0, 8, 512); }) }), 0, 0, 0, W, false); void dome;
  const gm = land(); const G = mesh(new THREE.CircleGeometry(80, 64), basic('#ffffff', { map: gm, depthWrite: true }), 0, -34, 0, W, false); G.rotation.x = -Math.PI / 2; S.ground = G;
  // clouds: clumps of soft balls, lit from above, recycled from below
  const cm = soft(std('#ffffff', { roughness: 1, emissive: '#bcd8f4', emissiveIntensity: 0.38 }), '#ffffff', 0.55, 1.6), N = 15, Q = 13, cl = inst(new THREE.IcosahedronGeometry(1, 3), cm, N * Q, W); cl.castShadow = false; cl.receiveShadow = false; cl.frustumCulled = false;
  // streaks of air
  const sm = basic('#ffffff', { transparent: true, opacity: 0.5, depthWrite: false }), NS = 46, st = inst(new THREE.CapsuleGeometry(0.006, 1, 2, 6), sm, NS, W); st.castShadow = false; st.frustumCulled = false;
  S.set = (o = {}) => { const t = o.t || 0, v = o.speed ?? 16;
    L.aim(o.keyPos || [-3, 6, 4], [0, 0, 0], 2.6); L.key.intensity = o.key ?? 2.5; L.key.color.set('#fff0d4'); L.hemi.intensity = o.hemi ?? 0.85; L.hemi.color.set('#cfe6ff'); L.hemi.groundColor.set('#b8c48a'); L.rim.position.set(3, 3, -5); L.rim.color.set('#d8ecff'); L.rim.intensity = o.rim ?? 2.6;
    G.position.y = -34 + 30 * (o.down || 0); gm.offset.set(0.0, 0.004 * t); G.scale.setScalar(1 + 0.0 * t);
    for (let i = 0; i < N; i++) { const a = i * 2.4, r = 9 + 22 * h(i, 21), y = mod(h(i, 22) * 48 + t * v * (o.cloudV ?? 0.55), 48) - 30, s = 0.9 + 1.3 * h(i, 23); for (let j = 0; j < Q; j++) { const q = i * Q + j, b = h(q, 24) * TAU, d = Math.sqrt(h(q, 25)) * 2.6, ss = s * (1.15 - 0.28 * d) * (0.75 + 0.5 * h(q, 26)); cl.put(q, [Math.cos(a) * r + Math.cos(b) * d * s * 1.25, y + s * 0.55 * (h(q, 27) - 0.15) * (2.6 - d), Math.sin(a) * r + Math.sin(b) * d * s * 0.8], [0, b, 0], Math.max(0.15, ss)); } } cl.instanceMatrix.needsUpdate = true;
    const so = o.streak ?? 1; st.visible = so > 0; sm.opacity = 0.42 * so; for (let i = 0; i < NS; i++) { const a = h(i, 31) * TAU, r = 1.1 + 2.6 * h(i, 32); st.put(i, [Math.cos(a) * r, mod(h(i, 33) * 9 + t * v * (0.9 + 0.5 * h(i, 34)), 9) - 4.5, Math.sin(a) * r], [0, 0, 0], [1, 0.5 + 0.9 * h(i, 35), 1]); } st.instanceMatrix.needsUpdate = true; };
  return S;
}

// backpack: lid hinges open; origin at its middle, front towards +z
export function pack(par) {
  const g = new THREE.Group(); par.add(g); const m = soft(std('#e8402f', { roughness: 0.8 }), '#ffb09a', 0.35), d = soft(std('#b82a22', { roughness: 0.8 }), '#ffb09a', 0.3), y = std('#ffd34d', { roughness: 0.6 });
  const k = new Builder(); k.box(0.34, 0.36, 0.17, 0, -0.03, 0, '#e8402f', { r: 0.07 }); k.box(0.25, 0.17, 0.07, 0, -0.1, 0.1, '#c8322a', { r: 0.03 }); k.box(0.27, 0.03, 0.03, 0, -0.03, 0.135, '#ffd34d', { r: 0.01 }); k.bake(soft(std('#ffffff', { vertexColors: true, roughness: 0.8 }), '#ffb09a', 0.35), g); mesh(new THREE.BoxGeometry(0.28, 0.02, 0.12), basic('#2a1016'), 0, 0.148, 0, g, false);
  [-1, 1].forEach((s) => mesh(taper([[s * 0.11, 0.13, -0.07], [s * 0.15, 0.1, -0.2], [s * 0.15, -0.08, -0.22], [s * 0.12, -0.18, -0.08]], 0.017, 16, 10, 0.5), d, 0, 0, 0, g));
  const lid = new THREE.Group(); lid.position.set(0, 0.13, -0.075); g.add(lid); const l = mesh(new THREE.SphereGeometry(0.17, 28, 14, 0, TAU, 0, Math.PI / 2), m, 0, 0, 0.08, lid); l.scale.set(1.02, 0.5, 0.58); mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 20), y, 0, 0.03, 0.19, lid); g.open = (q) => { lid.rotation.x = -2.1 * q; }; g.visible = false; return g;
}
// a sock: leg up, toe towards +x, three stripes
export function sock(par, a, b) {
  const g = new THREE.Group(); par.add(g); const m = soft(std(a, { roughness: 0.95, side: THREE.DoubleSide }), '#ffffff', 0.3), n = soft(std(b, { roughness: 0.95 }), '#ffffff', 0.3);
  const Rf = (u) => 0.04 * (1 - 0.1 * Math.sin(Math.PI * Math.min(1, u * 1.7))) * (u > 0.93 ? Math.sqrt(Math.max(0.04, 1 - ((u - 0.93) / 0.07) ** 2)) : 1);
  mesh(taper([[0, 0.24, 0], [0, 0.15, 0], [0, 0.06, 0], [0.018, -0.02, 0], [0.085, -0.052, 0], [0.165, -0.05, 0]], Rf, 40, 18), m, 0, 0, 0, g);
  const c = mesh(new THREE.CylinderGeometry(0.0455, 0.0445, 0.045, 22, 1, true), n, 0, 0.225, 0, g); n.side = THREE.DoubleSide; void c; [0.155, 0.115].forEach((y) => { mesh(new THREE.CylinderGeometry(0.0392, 0.0388, 0.018, 22, 1, true), n, 0, y, 0, g); });
  mesh(new THREE.SphereGeometry(0.0425, 18, 12), n, 0.152, -0.05, 0, g); mesh(new THREE.SphereGeometry(0.0405, 16, 12), n, 0.012, -0.018, 0, g); g.children.forEach((q) => { q.position.y -= 0.0; }); return g;
}
export const SOCKS = [['#ff6f91', '#ffffff'], ['#4f8fe0', '#ffd34d'], ['#57c98a', '#ffffff'], ['#ffd34d', '#e8402f'], ['#9a6fe0', '#8ff0d8'], ['#ffffff', '#e8402f'], ['#ff9a3a', '#2a4a8a'], ['#3ac0c8', '#ff6f91']];

// loose streaks of air, for scenes without their own
export function streaks(par) { const g = new THREE.Group(); par.add(g); const m = inst(new THREE.CapsuleGeometry(0.006, 1, 2, 6), basic('#dfe8ff', { transparent: true, opacity: 0.35, depthWrite: false }), 40, g); m.castShadow = false; g.run = (t) => { for (let i = 0; i < 40; i++) { const a = h(i, 31) * TAU, r = 1.0 + 2.4 * h(i, 32); m.put(i, [Math.cos(a) * r, mod(h(i, 33) * 9 + t * 20, 9) - 4.5, Math.sin(a) * r], [0, 0, 0], [1, 0.5 + 0.9 * h(i, 35), 1]); } m.instanceMatrix.needsUpdate = true; }; g.visible = false; return g; }
// crash-test marks: quartered discs on the temples and the chest
export function dummyMarks(P) { const T = tex(128, 128, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill(); c.fillStyle = '#1c1f2c'; [0, 2].forEach((q) => { c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 62, q * Math.PI / 2, (q + 1) * Math.PI / 2); c.fill(); }); }), m = basic('#ffffff', { map: T, transparent: true, side: THREE.DoubleSide }); const a = mesh(new THREE.CircleGeometry(0.075, 28), m, 0, 0.28, 0.152, P.hips, false); a.rotation.x = -0.04; const b = mesh(new THREE.CircleGeometry(0.11, 28), m, 0, 0.26, -0.165, P.hips, false); b.rotation.y = Math.PI; const f = mesh(new THREE.CircleGeometry(0.06, 28), m, 0, 0.185, 0.286, P.head, false); f.rotation.x = -0.55; }
