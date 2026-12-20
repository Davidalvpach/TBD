// three.js sets for the cat film. Every update() is a pure function of (t, u, opts): no state between frames.
import { THREE } from '../lib/gl.js';
import * as M from '../lib/motion.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8, metalness: 0 }, o));
const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function bgTex(stops) { return canvasTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => gr.addColorStop(p, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); }
const glowMap = canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
function glow(color, size, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; }
const cam = () => new THREE.PerspectiveCamera(45, M.W / M.H, 0.1, 200);

// ---------------------------------------------------------------- the cat (same character as v1)
function bandTex(base, stripe) { return canvasTex(256, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); if (!stripe) return; g.fillStyle = stripe;
  for (let i = 1; i < 9; i++) { const y = i * h / 9; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * 6.28 * 3) * 6); for (let x = w; x >= 0; x -= 16) g.lineTo(x, y + 14 + Math.sin(x / w * 6.28 * 3 + 1) * 5); g.fill(); } }); }
function stripeTex(base, stripe) { return canvasTex(512, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); if (!stripe) return; g.fillStyle = stripe;
  for (let i = 0; i < 14; i++) { const x = i * w / 14 + 8; g.fillRect(x, 0, 12, h); } }); }
export function makeCat(base = '#f29e4c', stripe = '#c96f22', belly = '#fbe3c4', scale = 1) {
  const cat = new THREE.Group();
  const band = std('#fff', { map: bandTex(base, stripe), roughness: 0.9 }), fur = std('#fff', { map: stripeTex(base, stripe), roughness: 0.9 });
  const plain = std(base, { roughness: 0.9 }), white = std(belly, { roughness: 0.9 }), dark = basic('#2a1a12');
  const body = new THREE.Group(); cat.add(body); cat.body = body;
  const tg = new THREE.SphereGeometry(0.5, 40, 24); tg.rotateZ(Math.PI / 2);
  mesh(tg, band, 0, 0.36, 0, body).scale.set(1.45, 0.78, 0.92);
  mesh(new THREE.SphereGeometry(0.42, 24, 16), white, 0.38, 0.3, 0, body).scale.set(0.9, 0.7, 0.85);
  [[0.62, 0.08, 0.17], [0.62, 0.08, -0.17], [-0.45, 0.08, 0.22], [-0.45, 0.08, -0.22]].forEach(([x, y, z]) => mesh(new THREE.SphereGeometry(0.11, 14, 10), white, x, y, z, body).scale.set(1.4, 0.8, 1));
  const head = new THREE.Group(); head.position.set(0.68, 0.62, 0); body.add(head); cat.head = head;
  mesh(new THREE.SphereGeometry(0.34, 32, 24), plain, 0, 0, 0, head).scale.set(0.95, 0.88, 1.05);
  mesh(new THREE.SphereGeometry(0.15, 18, 12), white, 0.24, -0.08, 0, head).scale.set(0.8, 0.7, 1.3);
  mesh(new THREE.SphereGeometry(0.04, 10, 8), std('#e88a9a'), 0.34, -0.02, 0, head);
  [-1, 1].forEach((s) => { const e = mesh(new THREE.ConeGeometry(0.13, 0.26, 4), plain, -0.02, 0.3, s * 0.17, head); e.rotation.set(s * 0.35, Math.PI / 4, 0);
    const ei = mesh(new THREE.ConeGeometry(0.07, 0.16, 4), std('#f2a7b5'), 0.03, 0.28, s * 0.17, head); ei.rotation.set(s * 0.35, Math.PI / 4, 0); });
  cat.eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(0.27, 0.07, s * 0.13); head.add(g);
    const open = new THREE.Group(); g.add(open);
    mesh(new THREE.SphereGeometry(0.07, 16, 12), std('#a6e05a', { roughness: 0.2, emissive: '#5a8a20', emissiveIntensity: 0.3 }), 0, 0, 0, open).scale.set(0.5, 1, 1);
    mesh(new THREE.SphereGeometry(0.035, 10, 8), basic('#111'), 0.03, 0, 0, open).scale.set(0.5, 1.6, 0.6);
    const closed = mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 16, Math.PI), dark, 0.03, 0.01, 0, g); closed.rotation.set(0, Math.PI / 2, Math.PI);
    const gl = glow('#c8ff7a', 0.35, 0); g.add(gl);
    return { g, open, closed, gl }; });
  // k: 0 closed .. 1 open, per eye
  cat.setEyes = (k0, k1 = k0) => cat.eyes.forEach((e, i) => { const k = i ? k1 : k0; e.open.visible = k > 0.1; e.open.scale.y = Math.max(0.1, k); e.closed.visible = k <= 0.1; });
  const wp = []; [-1, 1].forEach((s) => { for (let i = 0; i < 3; i++) wp.push(V(0.3, -0.08, s * 0.1), V(0.34, -0.1 + i * 0.04, s * 0.38)); });
  head.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wp), new THREE.LineBasicMaterial({ color: '#ffffff' })));
  const curve = new THREE.CatmullRomCurve3([V(-0.7, 0.25, 0), V(-0.85, 0.12, 0.3), V(-0.55, 0.06, 0.55), V(-0.05, 0.06, 0.62), V(0.35, 0.08, 0.5)]);
  cat.tail = mesh(new THREE.TubeGeometry(curve, 40, 0.075, 10, false), fur, 0, 0, 0, body);
  cat.scale.setScalar(scale); cat.setEyes(0);
  // pure pose: breathing from t
  cat.breathe = (t, sp = 2.2, amt = 1) => body.scale.set(1, 1 + 0.035 * amt * Math.sin(t * sp), 1 + 0.02 * amt * Math.sin(t * sp));
  return cat;
}
function lookAt(c, p, q) { c.position.set(...p); c.lookAt(...q); }

// ---------------------------------------------------------------- living room (shots 1, 2, 4, 5)
export function roomSet() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#f3dcc0');
  scene.add(new THREE.HemisphereLight('#fff3e2', '#8a6a4a', 1.0));
  const sun = new THREE.DirectionalLight('#ffd9a8', 2.4); sun.position.set(-4, 5, 4); scene.add(sun);
  const floorT = canvasTex(512, 512, (g, w, h) => { const r = M.mulberry32(4); for (let i = 0; i < 8; i++) { const l = (r() - 0.5) * 24; g.fillStyle = `rgb(${176 + l},${126 + l},${84 + l})`; g.fillRect(0, i * h / 8, w, h / 8 - 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * h / 8 + h / 8 - 3, w, 3); } });
  floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(3, 3);
  mesh(new THREE.PlaneGeometry(20, 20), std('#fff', { map: floorT }), 0, 0, 0, scene).rotation.x = -Math.PI / 2;
  mesh(new THREE.PlaneGeometry(20, 10), std('#e9c9a0'), 0, 5, -4, scene);
  mesh(new THREE.PlaneGeometry(2.6, 3), basic('#fff6dc'), -2.4, 3.2, -3.98, scene);
  const wf = std('#ffffff'); [[0, 0, 2.8, 0.12], [0, 1.5, 2.8, 0.12], [0, -1.5, 2.8, 0.12], [0, 0, 0.12, 3.1], [-1.35, 0, 0.12, 3.1], [1.35, 0, 0.12, 3.1]].forEach(([x, y, w, h]) => mesh(new THREE.BoxGeometry(w, h, 0.1), wf, -2.4 + x, 3.2 + y, -3.95, scene));
  mesh(new THREE.CircleGeometry(2.2, 48), std('#c65a4a'), 0.3, 0.01, 0.2, scene).rotation.x = -Math.PI / 2;
  const cushion = new THREE.Group(); cushion.position.set(0.3, 0, 0.2); scene.add(cushion);
  mesh(new THREE.CylinderGeometry(1.15, 1.2, 0.25, 40), std('#6b8fd6', { roughness: 1 }), 0, 0.13, 0, cushion);
  mesh(new THREE.TorusGeometry(1.1, 0.28, 16, 40), std('#5a7cc4', { roughness: 1 }), 0, 0.3, 0, cushion).rotation.x = Math.PI / 2;
  const cat = makeCat(); cat.position.set(-0.05, 0.22, 0); cat.rotation.y = -0.9; cushion.add(cat); cat.head.rotation.set(0, 0, -0.35); cat.head.position.y = 0.5;
  const r = M.mulberry32(9);
  mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 20), std('#c98a5a'), 2.6, 0.3, -1.8, scene);
  for (let i = 0; i < 7; i++) mesh(new THREE.SphereGeometry(0.35, 12, 10), std('#5a9a4a'), 2.6 + (r() - 0.5) * 0.8, 0.9 + r() * 0.8, -1.8 + (r() - 0.5) * 0.6, scene).scale.set(0.6, 1.3, 0.6);
  mesh(new THREE.SphereGeometry(0.28, 16, 12), std('#e05a8a'), -1.8, 0.28, 1.2, scene);
  const camera = cam();
  return { scene, camera, cat,
    // o.cam: [pos, target]; o.eyes: [left, right] openness
    update(t, u, o = {}) {
      cat.breathe(t); const [e0, e1] = o.eyes || [0, 0]; cat.setEyes(e0, e1);
      lookAt(camera, o.cam[0], o.cam[1]);
    } };
}

// ---------------------------------------------------------------- kitten & old cat (shot 3)
export function kittenSet() {
  const scene = new THREE.Scene(); scene.background = bgTex([[0, '#ffe6c8'], [1, '#f5c9a0']]);
  scene.add(new THREE.HemisphereLight('#fff3e2', '#8a6a4a', 1.1));
  const sun = new THREE.DirectionalLight('#ffd9a8', 2.2); sun.position.set(-3, 5, 5); scene.add(sun);
  mesh(new THREE.PlaneGeometry(20, 20), std('#f7efe4'), 0, 0, 0, scene).rotation.x = -Math.PI / 2;
  const kit = makeCat('#f4f1ea', '#d9d3c7', '#ffffff', 0.55); kit.position.set(-0.9, 0, 0.3); kit.rotation.y = -1.1; scene.add(kit); kit.head.rotation.z = -0.4; kit.head.position.y = 0.52;
  const old = makeCat('#8d8d94', '#5d5d64', '#d8d8dc', 1.0); old.position.set(0.9, 0, -0.2); old.rotation.y = -2.1; scene.add(old); old.head.rotation.z = -0.35; old.head.position.y = 0.5;
  const camera = cam();
  return { scene, camera, kit, old,
    update(t, u, o = {}) { kit.breathe(t, 3.2); old.breathe(t, 1.8); lookAt(camera, o.cam[0], o.cam[1]); } };
}

// ---------------------------------------------------------------- savanna (shot 6)
export function savannaSet() {
  const scene = new THREE.Scene(); scene.background = bgTex([[0, '#ff9a5a'], [0.5, '#ffc27a'], [1, '#ffe0a8']]); scene.fog = new THREE.Fog('#ffc98a', 12, 40);
  scene.add(new THREE.HemisphereLight('#ffe2b8', '#6a5030', 1.1));
  const sun = new THREE.DirectionalLight('#ffb070', 2.6); sun.position.set(-6, 4, 3); scene.add(sun);
  mesh(new THREE.PlaneGeometry(100, 100), std('#c9a35a'), 0, 0, 0, scene).rotation.x = -Math.PI / 2;
  const r = M.mulberry32(3), N = 1400, grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.04, 0.9, 4), std('#b28a3e'), N), m4 = new THREE.Matrix4();
  for (let i = 0; i < N; i++) { const x = (r() - 0.5) * 20, z = -12 + r() * 16, h = 0.6 + r() * 0.9; const rx = (r() - 0.5) * 0.5, rz = (r() - 0.5) * 0.5;
    if (Math.abs(x) < 3.2 && z > -1.4 && z < 4) m4.makeScale(0, 0, 0); else m4.compose(V(x, 0.45 * h, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), V(1, h, 1));
    grass.setMatrixAt(i, m4); }
  scene.add(grass);
  mesh(new THREE.CircleGeometry(1.6, 40), basic('#fff2c8', { fog: false }), 1.5, 4.0, -30, scene); { const g = glow('#ffd38a', 10, 0.7); g.position.set(1.5, 4.0, -29.8); g.material.fog = false; scene.add(g); }
  const cat = makeCat('#c9a26a', '#8a6a3a', '#ead7b4', 1.1); scene.add(cat); cat.setEyes(1);
  const toy = new THREE.Group(); scene.add(toy);
  mesh(new THREE.SphereGeometry(0.18, 16, 12), std('#8a7a6a'), 0, 0.16, 0, toy).scale.set(1.5, 1, 1);
  mesh(new THREE.SphereGeometry(0.07, 10, 8), std('#f2a7b5'), 0.2, 0.3, 0.08, toy); mesh(new THREE.SphereGeometry(0.07, 10, 8), std('#f2a7b5'), 0.2, 0.3, -0.08, toy);
  // dust puffs, precomputed directions
  const puffs = []; const rp = M.mulberry32(12); for (let i = 0; i < 18; i++) { const s = mesh(new THREE.SphereGeometry(0.12, 10, 8), std('#e8cf9a', { transparent: true, opacity: 0 }), 0, 0, 0, scene); s.userData = { a: rp() * Math.PI * 2, sp: 0.6 + rp() * 0.8 }; puffs.push(s); }
  const camera = cam();
  return { scene, camera,
    // o.jump 0..1 (pounce arc), o.land seconds since landing (<0 before), o.cam
    update(t, u, o = {}) {
      const j = o.jump, flying = j > 0 && j < 1;
      const x0 = M.lerp(-1.6, -0.9, o.creep ?? 1);
      cat.position.set(j <= 0 ? x0 : M.lerp(-0.9, 0.9, M.E.inOutCubic(j)), Math.sin(j * Math.PI) * 0.6 + (j <= 0 ? Math.abs(Math.sin((o.creep ?? 1) * 14)) * 0.03 : 0), 0);
      cat.rotation.z = flying ? M.lerp(0.35, -0.35, j) : 0;
      const crouch = j <= 0 ? 0.85 + 0.04 * Math.sin(t * 8) : 1;
      const sq = o.land > 0 ? 0.12 * M.wobble(o.land, 2.6, 6) : 0;
      cat.body.scale.set(flying ? 1.25 : 1 + sq, crouch * (flying ? 0.85 : 1 - sq), 1);
      cat.head.rotation.z = j <= 0 ? -0.1 : 0; cat.tail.rotation.x = Math.sin(t * 6) * 0.15;
      toy.position.set(1.3 + Math.max(0, o.land + 0.15) * 5, 0, 0.25); toy.rotation.y = Math.PI; toy.visible = toy.position.x < 6;
      puffs.forEach((p) => { const k = M.clamp(o.land / 0.8); const d = p.userData; p.visible = o.land > 0 && k < 1;
        p.position.set(1.0 + Math.cos(d.a) * k * d.sp * 1.4, 0.1 + k * 0.4 * d.sp, Math.sin(d.a) * k * d.sp * 0.8); p.scale.setScalar(0.6 + k * 2); p.material.opacity = 0.7 * (1 - k); });
      lookAt(camera, o.cam[0], o.cam[1]);
    } };
}

// ---------------------------------------------------------------- dawn / dusk fence (shot 7)
export function duskSet() {
  const scene = new THREE.Scene(); const sky = new THREE.Color(); scene.background = sky;
  const hemi = new THREE.HemisphereLight('#ffffff', '#443322', 1); scene.add(hemi);
  const sunL = new THREE.DirectionalLight('#ffb070', 2); scene.add(sunL);
  mesh(new THREE.PlaneGeometry(100, 100), std('#3a4a2a'), 0, 0, 0, scene).rotation.x = -Math.PI / 2;
  const wood = std('#6a4a30'); for (let i = -6; i <= 6; i++) mesh(new THREE.BoxGeometry(0.25, 1.6, 0.12), wood, i * 0.7, 0.8, 0, scene);
  mesh(new THREE.BoxGeometry(9.5, 0.18, 0.2), wood, 0, 1.5, 0.05, scene); mesh(new THREE.BoxGeometry(9.5, 0.18, 0.2), wood, 0, 0.6, 0.05, scene);
  const sun = mesh(new THREE.CircleGeometry(1.1, 40), basic('#ffd27a'), 0, 0, -30, scene); const sunGlow = glow('#ffb060', 9, 0.8); scene.add(sunGlow);
  const cat = makeCat('#2b2b30', '#1d1d22', '#3a3a40', 0.9); cat.position.set(0, 1.62, 0); cat.rotation.y = -Math.PI / 2 + 0.25; scene.add(cat); cat.setEyes(1);
  const rs = M.mulberry32(8), stars = []; for (let i = 0; i < 80; i++) { const s = glow('#ffffff', 0.25, 0); s.position.set((rs() - 0.5) * 40, 4 + rs() * 12, -25); scene.add(s); stars.push(s); }
  const camera = cam(), orange = new THREE.Color('#ff8a4a');
  return { scene, camera,
    // o.ph: 0 sunrise .. 0.5 noon .. 1 sunset; o.act: alertness 0..1
    update(t, u, o = {}) {
      const ang = Math.PI * (1 - o.ph), sx = Math.cos(ang) * 4.8, sy = Math.sin(ang) * 6 + 0.4;
      sun.position.set(sx, sy, -30); sunGlow.position.set(sx, sy, -29.9);
      const day = M.clamp(Math.sin(ang) * 1.4), edge = 1 - Math.abs(o.ph - 0.5) * 2;
      sky.setRGB(M.lerp(0.05, 0.98, day), M.lerp(0.06, 0.62, day), M.lerp(0.18, 0.45, day)); sky.lerp(orange, (1 - edge) * day * 0.6);
      hemi.intensity = 0.25 + day * 0.9; sunL.position.set(sx, Math.max(0.5, sy), -6); sunL.intensity = day * 2.2;
      stars.forEach((s, i) => { s.material.opacity = (1 - day) * (0.5 + 0.5 * Math.sin(t * 3 + i)); });
      cat.eyes.forEach((e) => { e.gl.material.opacity = (1 - day) * 0.9 + o.act * 0.5; });
      cat.head.rotation.y = Math.sin(t * 2) * 0.3 * o.act; cat.tail.rotation.x = Math.sin(t * 5) * 0.2 * (0.3 + o.act);
      lookAt(camera, o.cam[0], o.cam[1]);
    } };
}

// ---------------------------------------------------------------- bedroom 3 a.m. (shot 8)
function makeSleeper() {
  const g = new THREE.Group(), skin = std('#f0b48a', { emissive: '#5a3020', emissiveIntensity: 0.5 }), shirt = std('#6a8ad6'), hair = std('#3a2418');
  mesh(new THREE.CapsuleGeometry(0.27, 0.45, 6, 14), shirt, 0, 1.08, 0, g);
  const hd = new THREE.Group(); hd.position.set(0, 1.62, 0); g.add(hd);
  mesh(new THREE.SphereGeometry(0.24, 20, 16), skin, 0, 0, 0, hd); mesh(new THREE.SphereGeometry(0.25, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 0.04, -0.02, hd);
  g.eyes = [-0.085, 0.085].map((x) => { const e = mesh(new THREE.SphereGeometry(0.045, 10, 8), basic('#ffffff'), x, 0.02, 0.2, hd); mesh(new THREE.SphereGeometry(0.025, 8, 6), basic('#111'), 0, 0, 0.03, e); return e; });
  return g;
}
export function bedroomSet() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d1430');
  scene.add(new THREE.HemisphereLight('#7f97ff', '#1a1a30', 0.9));
  const moon = new THREE.DirectionalLight('#a9bcff', 1.4); moon.position.set(-3, 4, 3); scene.add(moon);
  mesh(new THREE.PlaneGeometry(20, 20), std('#2a2a44'), 0, 0, 0, scene).rotation.x = -Math.PI / 2; mesh(new THREE.PlaneGeometry(20, 10), std('#26305a'), 0, 5, -2.6, scene);
  mesh(new THREE.PlaneGeometry(1.6, 2), basic('#4a5fae'), -2.6, 3, -2.58, scene); mesh(new THREE.CircleGeometry(0.28, 24), basic('#f4f1d8'), -2.3, 3.4, -2.57, scene);
  const bed = new THREE.Group(); scene.add(bed);
  mesh(new THREE.BoxGeometry(2.4, 0.6, 4.2), std('#5a3f2c'), 0, 0.3, 0, bed); mesh(new THREE.BoxGeometry(2.4, 1.6, 0.2), std('#5a3f2c'), 0, 0.8, -2.1, bed);
  mesh(new THREE.BoxGeometry(2.3, 0.3, 4.0), std('#e8e8f0'), 0, 0.75, 0, bed); mesh(new THREE.BoxGeometry(1.2, 0.16, 0.6), std('#ffffff'), 0, 0.92, -1.65, bed);
  const p = makeSleeper(); p.rotation.x = -Math.PI / 2; p.position.set(0, 1.12, 0.2); bed.add(p);
  mesh(new THREE.BoxGeometry(2.35, 0.45, 3.0), std('#c84a5a', { roughness: 1 }), 0, 1.1, 0.5, bed);
  mesh(new THREE.BoxGeometry(0.8, 0.9, 0.7), std('#6a4a34'), 1.8, 0.45, -1.5, scene); mesh(new THREE.BoxGeometry(0.6, 0.32, 0.2), std('#111'), 1.8, 1.06, -1.45, scene);
  mesh(new THREE.PlaneGeometry(0.52, 0.24), new THREE.MeshBasicMaterial({ map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3a3a'; g.font = '800 92px Display'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('3:00', w / 2, h / 2 + 4); }) }), 1.8, 1.06, -1.34, scene);
  const cg = glow('#ff3a3a', 0.9, 0.35); cg.position.set(1.8, 1.06, -1.3); scene.add(cg);
  const cat = makeCat(); cat.scale.setScalar(0.8); scene.add(cat); cat.setEyes(1); cat.eyes.forEach((e) => { e.gl.material.opacity = 0.9; });
  const camera = cam();
  return { scene, camera,
    // o.jump 0..1, o.land s since landing, o.wake 0..1, o.cam
    update(t, u, o = {}) {
      const j = o.jump, k = M.E.inOutCubic(j);
      // floor by the bed -> the pillow beside the sleeper's head (far side), facing camera on landing
      cat.position.set(M.lerp(2.4, -1.0, k), M.lerp(0, 1.0, k) + Math.sin(j * Math.PI) * 0.9, M.lerp(1.4, -1.45, k));
      cat.rotation.y = j < 1 ? 2.4 : -0.3;
      const sq = o.land > 0 ? 0.12 * M.wobble(o.land, 2.6, 6) : 0; cat.body.scale.set(1 + sq, 1 - sq, 1);
      cat.head.rotation.z = o.meow > 0 ? 0.3 * M.clamp(o.meow * 6) : 0;
      p.eyes.forEach((e) => e.scale.set(1, M.lerp(0.15, 1.4, o.wake), 1));
      lookAt(camera, o.cam[0], o.cam[1]);
    } };
}
