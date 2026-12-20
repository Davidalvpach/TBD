// Episode 2 props: the shiny "Cafetera 3000", the rainy street outside the café, rain, and small story props.
import * as THREE from 'three';
import { mat, rbox, cyl, rng, textTexture } from './common.js';

// ---------- screen faces for the Cafetera 3000 ----------
function faceTexture(kind) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#0a1622'; g.fillRect(0, 0, 256, 160);
  const cyan = '#5ff3ff';
  g.strokeStyle = cyan; g.fillStyle = cyan; g.lineCap = 'round'; g.lineWidth = 11;
  const eyes = () => { for (const x of [92, 164]) { g.beginPath(); g.roundRect(x - 15, 38, 30, 44, 12); g.fill(); } };
  const smile = () => { g.beginPath(); g.arc(128, 86, 40, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke(); };
  if (kind === 'smile') { eyes(); smile(); }
  if (kind === 'ding') { for (const x of [92, 164]) { g.beginPath(); g.arc(x, 72, 18, 1.1 * Math.PI, 1.9 * Math.PI); g.stroke(); } smile();
    g.font = 'bold 26px "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.fillText('¡LISTO!', 128, 150); }
  if (kind === 'juice') {
    g.fillStyle = '#ff9a1f'; g.beginPath(); g.arc(128, 84, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd07a'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(128, 84); g.arc(128, 84, 36, i * Math.PI / 4 + 0.1, (i + 1) * Math.PI / 4 - 0.1); g.fill(); }
    g.fillStyle = '#4fd16a'; g.beginPath(); g.ellipse(150, 34, 16, 8, -0.5, 0, Math.PI * 2); g.fill();
  }
  if (kind === 'glitch') {
    const r = rng(5);
    for (let i = 0; i < 18; i++) { g.fillStyle = ['#5ff3ff', '#ff3bd4', '#ffffff', '#1d3a52'][i % 4]; g.fillRect(r() * 220, r() * 150, 30 + r() * 120, 4 + r() * 12); }
  }
  if (kind === 'off') { g.fillStyle = '#25485f'; g.font = 'bold 44px "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.fillText('z z z', 128, 96); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function newMachine() {
  const g = new THREE.Group();
  const WHITE = mat(0xf4f6f8, 0.25), CHROME = mat(0xd9dde3, 0.15, { metalness: 0.8 }), BLUE = mat(0x2fa8ff, 0.3);
  const b = rbox(0.92, 0.95, 0.62, 0.16, WHITE); b.position.y = 0.5; g.add(b);
  const stripe = rbox(0.94, 0.06, 0.64, 0.03, BLUE); stripe.position.y = 0.22; g.add(stripe);
  const top = rbox(0.96, 0.08, 0.66, 0.04, CHROME); top.position.y = 0.99; g.add(top);
  const bezel = rbox(0.62, 0.42, 0.04, 0.06, mat(0x1b2530, 0.2)); bezel.position.set(0, 0.68, 0.31); g.add(bezel);
  const faces = Object.fromEntries(['smile', 'ding', 'juice', 'glitch', 'off'].map(k => [k, faceTexture(k)]));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.35), new THREE.MeshBasicMaterial({ map: faces.smile, toneMapped: false }));
  screen.position.set(0, 0.68, 0.334); g.add(screen);
  const spout = cyl(0.06, 0.045, 0.1, CHROME); spout.position.set(0, 0.36, 0.38); g.add(spout);
  const arm = rbox(0.2, 0.06, 0.16, 0.02, CHROME); arm.position.set(0, 0.42, 0.33); g.add(arm);
  const tray = rbox(0.6, 0.05, 0.3, 0.02, CHROME); tray.position.set(0, 0.04, 0.42); g.add(tray);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshBasicMaterial({
    map: textTexture('3000', { w: 256, h: 64, color: '#2fa8ff', font: 'bold 50px "DejaVu Sans", sans-serif', padding: 6 }), transparent: true }));
  logo.position.set(0, 0.9, 0.312); g.add(logo);
  g.userData.setFace = k => { screen.material.map = faces[k]; screen.material.needsUpdate = true; };
  g.userData.screen = screen;
  return g;
}

// ---------- rain-on-glass overlay texture (scroll offset.y over time) ----------
export function rainGlassTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d'); const r = rng(3);
  for (let i = 0; i < 70; i++) {
    const x = r() * 256, y = r() * 256, l = 12 + r() * 28;
    g.strokeStyle = `rgba(220,235,255,${0.25 + r() * 0.35})`; g.lineWidth = 1 + r() * 1.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + l); g.stroke();
    g.fillStyle = 'rgba(230,240,255,0.5)'; g.beginPath(); g.arc(x - 2, y + l, 2, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}

// ---------- falling rain (line segments around a point) ----------
export function rainSystem(scene, center, { n = 800, w = 9, d = 6, h = 6 } = {}) {
  const r = rng(21);
  const base = [];
  for (let i = 0; i < n; i++) base.push([center.x + (r() - 0.5) * w, r() * h, center.z + (r() - 0.3) * d, 8 + r() * 4]);
  const pos = new Float32Array(n * 6);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xb8d4ff, transparent: true, opacity: 0.55, fog: false }));
  lines.frustumCulled = false; scene.add(lines);
  return {
    lines,
    update(t) {
      base.forEach(([x, y0, z, sp], i) => {
        const y = h - ((h - y0 + t * sp) % h);
        pos.set([x, y, z, x + 0.04, y + 0.3, z], i * 6);
      });
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- the street outside the café, at night ----------
export function buildStreet(scene, EX) {
  const g = new THREE.Group(); g.position.x = EX; scene.add(g);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), mat(0x1c2129, 0.22, { metalness: 0.35 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const walk = rbox(16, 0.16, 2.8, 0.03, mat(0x5a5f69, 0.5)); walk.position.set(0, 0.08, 1.4); g.add(walk);
  const curb = rbox(16, 0.18, 0.18, 0.03, mat(0x8a8f99, 0.5)); curb.position.set(0, 0.09, 2.85); g.add(curb);
  for (const [x, z, s] of [[2.1, 1.55, 0.75], [-0.6, 2.1, 0.5], [3.8, 2.3, 0.45]]) { // puddles
    const p = new THREE.Mesh(new THREE.CircleGeometry(s, 32), mat(0x3a4a66, 0.05, { metalness: 0.7 }));
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.165, z); p.scale.y = 0.6; g.add(p);
  }
  // facade with a window opening x[-1.3,1.3], y[0.9,2.7]
  const BRICK = mat(0xc9774a, 0.8);
  for (const [x, y, w, h] of [[-4.15, 2.3, 5.7, 4.6], [4.15, 2.3, 5.7, 4.6], [0, 0.45, 2.6, 0.9], [0, 3.65, 2.6, 1.9]]) {
    const b = rbox(w, h, 0.25, 0.02, BRICK); b.position.set(x, y, 0); g.add(b);
  }
  const WOOD = mat(0x8a5634, 0.7);
  for (const [x, y, w, h] of [[0, 0.9, 2.8, 0.12], [0, 2.7, 2.8, 0.12], [-1.35, 1.8, 0.12, 1.9], [1.35, 1.8, 0.12, 1.9], [0, 1.8, 0.07, 1.8]]) {
    const f = rbox(w, h, 0.3, 0.03, WOOD); f.position.set(x, y, 0.02); g.add(f);
  }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), new THREE.MeshStandardMaterial({ color: 0xbfdfff, transparent: true, opacity: 0.12, roughness: 0.05 }));
  glass.position.set(0, 1.8, 0.06); g.add(glass);
  const glassRain = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), new THREE.MeshBasicMaterial({ map: rainGlassTexture(), transparent: true, depthWrite: false }));
  glassRain.position.set(0, 1.8, 0.08); g.add(glassRain);
  // awning + sign
  const awn = rbox(3.3, 0.08, 1.0, 0.03, mat(0xff7a1a, 0.6)); awn.position.set(0, 3.05, 0.5); awn.rotation.x = 0.35; g.add(awn);
  for (let i = 0; i < 6; i++) { const s = rbox(0.27, 0.085, 1.01, 0.02, mat(0xfff4dc, 0.6)); s.position.set(-1.375 + i * 0.55, 3.05, 0.5); s.rotation.x = 0.35; g.add(s); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshBasicMaterial({
    map: textTexture('Café Blocky', { w: 1024, h: 240, color: '#ffb35c', stroke: '#5a2a08', font: 'bold 150px "DejaVu Sans", sans-serif', padding: 30 }), transparent: true, toneMapped: false }));
  sign.position.set(0, 3.95, 0.14); g.add(sign);
  // door (left of the window)
  const doorHinge = new THREE.Group(); doorHinge.position.set(-2.95, 0.16, 0.14); g.add(doorHinge);
  { const d = rbox(1.1, 2.3, 0.08, 0.04, mat(0x3fa38c, 0.5)); d.position.set(0.55, 1.15, 0); doorHinge.add(d);
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), new THREE.MeshBasicMaterial({ color: 0xffcf8a })); w.position.set(0.55, 1.6, 0.05); doorHinge.add(w); }
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.3), new THREE.MeshBasicMaterial({ color: 0xffc27a }));
  doorGlow.position.set(-2.4, 1.31, 0.09); g.add(doorGlow);
  // the warm room behind the glass
  const room = new THREE.Group(); g.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3), mat(0xdba56c, 0.7)); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.01, -1.5); room.add(floor);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.4), mat(0xf7d9b8, 0.9)); back.position.set(0, 2.2, -3); room.add(back);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(3, 4.4), mat(0xf7d9b8, 0.9)); w.position.set(s * 1.6, 2.2, -1.5); w.rotation.y = -s * Math.PI / 2; room.add(w); }
  const shelf = rbox(2.2, 0.06, 0.3, 0.02, WOOD); shelf.position.set(0, 2.5, -2.85); room.add(shelf);
  const r = rng(8);
  for (let i = 0; i < 5; i++) { const c = cyl(0.1, 0.085, 0.18, mat([0xff6b8a, 0x7ab8ff, 0xffd23f, 0x8fdc6a, 0xc792ff][i], 0.4)); c.position.set(-0.8 + i * 0.4, 2.62, -2.85); room.add(c); }
  const counter = rbox(2.6, 1.0, 0.6, 0.06, WOOD); counter.position.set(0, 0.5, -2.2); room.add(counter);
  const roomLight = new THREE.PointLight(0xffc27a, 5, 6, 1.4); roomLight.position.set(0.3, 2.6, -1.2); room.add(roomLight);
  // street lamp + trash can
  const POLE = mat(0x2b2f36, 0.4, { metalness: 0.5 });
  const pole = cyl(0.06, 0.08, 4.0, POLE, 12); pole.position.set(3.4, 2.16, 2.55); g.add(pole);
  const arm = rbox(0.9, 0.08, 0.08, 0.03, POLE); arm.position.set(3.0, 4.1, 2.55); g.add(arm);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.25, 20, 1, true), mat(0x2b2f36, 0.4, { side: THREE.DoubleSide })); head.position.set(2.6, 3.98, 2.55); g.add(head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: 0xdde9ff })); bulb.position.set(2.6, 3.88, 2.55); g.add(bulb);
  const lampLight = new THREE.PointLight(0xa8c4ff, 9, 9, 1.2); lampLight.position.set(2.6, 3.7, 2.4); g.add(lampLight);
  const bin = cyl(0.3, 0.26, 0.8, mat(0x3e6b4f, 0.5)); bin.position.set(3.05, 0.56, 0.75); g.add(bin);
  const lid = cyl(0.33, 0.33, 0.06, mat(0x2f5540, 0.5)); lid.position.set(3.05, 0.99, 0.75); lid.rotation.z = 0.25; g.add(lid);
  const bag = rbox(0.45, 0.4, 0.4, 0.15, mat(0x22252b, 0.3)); bag.position.set(3.25, 0.36, 1.25); bag.rotation.y = 0.5; g.add(bag);
  return { group: g, glassRain, doorHinge, roomLight, lampLight, SIDEWALK: 0.16 };
}

// ---------- small props ----------
export function techCap(char, color = 0x1f5fa8) {
  const g = new THREE.Group(); g.position.y = 0.81; char.head.add(g);
  const M = mat(color, 0.6);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M); crown.scale.set(1.02, 0.55, 0.82); g.add(crown);
  const brim = rbox(0.62, 0.04, 0.42, 0.02, M); brim.position.set(0, 0.02, 0.5); g.add(brim);
  const badge = rbox(0.16, 0.12, 0.02, 0.02, mat(0xffd23f, 0.4)); badge.position.set(0, 0.16, 0.42); badge.rotation.x = -0.4; g.add(badge);
  return g;
}
export function clipboard() {
  const g = new THREE.Group();
  const b = rbox(0.3, 0.4, 0.03, 0.02, mat(0x9c6b3e, 0.6)); g.add(b);
  const p = rbox(0.26, 0.32, 0.01, 0.005, mat(0xffffff, 0.8)); p.position.set(0, -0.02, 0.02); g.add(p);
  const clip = rbox(0.12, 0.05, 0.03, 0.01, mat(0xc0c6cf, 0.3, { metalness: 0.6 })); clip.position.set(0, 0.19, 0.03); g.add(clip);
  return g;
}
export function toolbox() {
  const g = new THREE.Group();
  const b = rbox(0.5, 0.26, 0.26, 0.04, mat(0xd63a3a, 0.4)); g.add(b);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 16, Math.PI), mat(0x2b2b33)); h.position.y = 0.13; g.add(h);
  return g;
}
export function wrench() {
  const g = new THREE.Group(); const M = mat(0xc0c6cf, 0.25, { metalness: 0.7 });
  const s = rbox(0.05, 0.36, 0.03, 0.01, M); g.add(s);
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.025, 8, 16, Math.PI * 1.4), M); head.position.y = 0.2; head.rotation.z = -0.7; g.add(head);
  return g;
}
export function umbrella() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.38, 8, 1, true), mat(0x2b3a67, 0.5, { side: THREE.DoubleSide })); top.castShadow = true; g.add(top);
  const stick = cyl(0.015, 0.015, 1.1, mat(0x2b2b33), 8); stick.position.y = -0.5; g.add(stick);
  return g;
}
export function cardboardBox() {
  const g = new THREE.Group(); const C = mat(0xc8935a, 0.85);
  const b = rbox(1.0, 1.0, 0.72, 0.03, C); b.position.y = 0.5; g.add(b);
  const tape = rbox(0.18, 0.02, 0.74, 0.005, mat(0xe8d6a8, 0.5)); tape.position.y = 1.0; g.add(tape);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshStandardMaterial({
    map: textTexture('FRÁGIL', { w: 512, h: 180, bg: '#ffffff', radius: 10, color: '#d62a2a', font: 'bold 110px "DejaVu Sans", sans-serif', padding: 20 }) }));
  label.position.set(0, 0.6, 0.362); g.add(label);
  return g;
}
export function bandage() {
  const g = new THREE.Group();
  const b = rbox(0.3, 0.1, 0.02, 0.04, mat(0xf2b9a0, 0.6)); g.add(b);
  const pad = rbox(0.1, 0.08, 0.025, 0.02, mat(0xffe3d6, 0.7)); g.add(pad);
  g.rotation.z = 0.5; return g;
}
export function heartFoam(r = 0.08) {
  const s = new THREE.Shape(); const k = r;
  s.moveTo(0, -0.7 * k); s.bezierCurveTo(-0.9 * k, -0.1 * k, -0.6 * k, 0.7 * k, 0, 0.3 * k); s.bezierCurveTo(0.6 * k, 0.7 * k, 0.9 * k, -0.1 * k, 0, -0.7 * k);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat(0xfff1dc, 0.5));
  m.rotation.x = -Math.PI / 2; return m;
}
export function juiceGlass() {
  const g = new THREE.Group();
  const glass = cyl(0.07, 0.06, 0.2, new THREE.MeshStandardMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.35, roughness: 0.05 })); glass.position.y = 0.1; g.add(glass);
  const juice = cyl(0.062, 0.055, 0.16, mat(0xff9a1f, 0.3)); juice.position.y = 0.085; g.add(juice);
  const slice = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20, 0, Math.PI), mat(0xffb84a, 0.5)); slice.position.set(0.06, 0.2, 0); g.add(slice);
  return g;
}
export function envelope() {
  const g = new THREE.Group();
  const b = rbox(0.56, 0.36, 0.02, 0.02, mat(0xfff6e6, 0.7)); g.add(b);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.26), new THREE.MeshBasicMaterial({
    map: textTexture(['CONCURSO DE', 'CAFETERÍAS'], { w: 512, h: 260, color: '#c0392b', font: 'bold 70px "DejaVu Sans", sans-serif', padding: 20 }), transparent: true }));
  t.position.z = 0.012; g.add(t);
  const seal = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), mat(0xd4af37, 0.3, { metalness: 0.5 })); seal.position.set(0.21, -0.13, 0.013); g.add(seal);
  return g;
}
export function rag() { return rbox(0.2, 0.06, 0.16, 0.03, mat(0x5fb7e8, 0.9)); }
