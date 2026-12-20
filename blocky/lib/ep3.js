// Episode 3 «Un café a la vez»: neon night street for a drag race, coffee karts, crowd helpers.
import * as THREE from 'three';
import { mat, rbox, cyl, rng, textTexture } from './common.js';

const NEON = [0xff3bd4, 0x5ff3ff, 0xff4a4a, 0xffb347, 0x9d7bff, 0x6dff9e];
const SIGNS = ['CAFÉ', '24H', 'MOKA', 'LATTE', 'BAR', 'ABIERTO', 'TÉ', 'PAN', 'DONAS', 'HOTEL', 'KARAOKE', 'TACOS'];

function windowsTexture(seed) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); const r = rng(seed);
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256);
  for (let y = 10; y < 256; y += 32) for (let x = 8; x < 128; x += 30) {
    const v = r(); if (v < 0.55) continue;
    g.fillStyle = v > 0.93 ? '#5fb8ff' : v > 0.75 ? '#ffcf7a' : '#c98a3a';
    g.globalAlpha = 0.5 + r() * 0.5; g.fillRect(x, y, 18, 20);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function roadTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); const r = rng(11);
  g.fillStyle = '#262a33'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},255,${0.03 + r() * 0.04})`; g.fillRect(r() * 256, r() * 512, 2, 2); }
  g.fillStyle = '#e8e2c8'; g.fillRect(124, 0, 8, 250);           // centre dash
  g.fillStyle = '#d8d2b8'; g.fillRect(6, 0, 6, 512); g.fillRect(244, 0, 6, 512); // edge lines
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// The street runs along -z. City pieces wrap around the camera so the road is endless.
export function buildCity(scene) {
  const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 2400),
    new THREE.MeshStandardMaterial({ map: roadTexture(), color: 0x8a90a0, roughness: 0.32, metalness: 0.45 }));
  road.material.map.repeat.set(1, 2400 / 9); road.rotation.x = -Math.PI / 2; road.position.z = -1100; scene.add(road);
  for (const s of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 2400), mat(0x3a3f4a, 0.8)); walk.position.set(s * 5.2, 0.08, -1100); scene.add(walk);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 2400), mat(0x6a707c, 0.8)); curb.position.set(s * 4.02, 0.09, -1100); scene.add(curb);
  }
  const items = []; // { obj, base }
  const L = 150;
  const r = rng(31);
  const texs = [1, 2, 3, 4].map(windowsTexture);
  for (const s of [-1, 1]) {
    let z = 20;
    let k = 0;
    while (z > 20 - L) {
      const d = 4 + r() * 4, w = 3 + r() * 3, h = 5 + r() * 12;
      const grp = new THREE.Group();
      const tex = texs[Math.floor(r() * 4)].clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, Math.round(d / 2.6)), Math.max(1, Math.round(h / 4)));
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({
        color: [0x1b1f2a, 0x231c24, 0x1a2326, 0x26222a][Math.floor(r() * 4)], roughness: 0.9, flatShading: true,
        emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85 }));
      b.position.set(s * (6.4 + w / 2), h / 2, 0); grp.add(b);
      if (k % 2 === 0 || r() > 0.6) { // neon sign facing the road + its reflection on the wet asphalt
        const col = NEON[Math.floor(r() * NEON.length)];
        const txt = SIGNS[Math.floor(r() * SIGNS.length)];
        const hex = '#' + col.toString(16).padStart(6, '0');
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.8, d * 0.8 * 0.3), new THREE.MeshBasicMaterial({
          map: textTexture(txt, { w: 512, h: 154, color: hex, font: 'bold 110px "DejaVu Sans", sans-serif', padding: 14 }), transparent: true, toneMapped: false, color: 0xffffff }));
        sign.position.set(s * 6.35, 3.2 + r() * 2.5, 0); sign.rotation.y = -s * Math.PI / 2; grp.add(sign);
        const frame = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.84, d * 0.84 * 0.34), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, toneMapped: false }));
        frame.position.copy(sign.position); frame.position.x += s * 0.02; frame.rotation.y = sign.rotation.y; grp.add(frame);
        const refl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, d * 0.9), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        refl.rotation.x = -Math.PI / 2; refl.position.set(s * 2.9, 0.012, 0); grp.add(refl);
        const refl2 = refl.clone(); refl2.material = refl.material.clone(); refl2.material.opacity = 0.12; refl2.scale.set(0.7, 1.3, 1); refl2.position.x = s * 1.6; grp.add(refl2);
      }
      grp.position.z = z - d / 2; scene.add(grp); items.push({ obj: grp, base: grp.position.z });
      z -= d + 0.25 + r() * 1.2; k++;
    }
  }
  // street lamps
  const POLE = mat(0x2b2f36, 0.5);
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1, grp = new THREE.Group();
    const pole = cyl(0.07, 0.09, 5, POLE, 8); pole.position.set(s * 4.4, 2.5, 0); grp.add(pole);
    const arm = rbox(1.2, 0.08, 0.08, 0.03, POLE); arm.position.set(s * 3.85, 4.95, 0); grp.add(arm);
    const head = rbox(0.5, 0.12, 0.26, 0.04, POLE); head.position.set(s * 3.3, 4.9, 0); grp.add(head);
    const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2), new THREE.MeshBasicMaterial({ color: 0xcfe0ff, toneMapped: false, side: THREE.DoubleSide }));
    bulb.rotation.x = Math.PI / 2; bulb.position.set(s * 3.3, 4.83, 0); grp.add(bulb);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.6, 16), new THREE.MeshBasicMaterial({ color: 0x8fb0ff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(s * 3.0, 0.014, 0); pool.scale.y = 1.6; grp.add(pool);
    grp.position.z = 12 - i * (L / 12); scene.add(grp); items.push({ obj: grp, base: grp.position.z });
  }
  return {
    road,
    update(camZ) {
      for (const it of items) {
        // keep each piece within [camZ - (L - 30), camZ + 30]
        let z = it.base; const lo = camZ - (L - 30);
        z = z - Math.ceil((z - (camZ + 30)) / L) * L; if (z < lo) z += L;
        it.obj.position.z = z;
      }
    },
  };
}

// ---------- banners (start / finish) ----------
export function banner(text, { checker = false, color = '#ffffff' } = {}) {
  const g = new THREE.Group();
  const POLE = mat(0x30343c, 0.6);
  for (const s of [-1, 1]) { const p = cyl(0.08, 0.08, 4.4, POLE, 8); p.position.set(s * 4.3, 2.2, 0); g.add(p); }
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d');
  if (checker) { for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#eee'; x.fillRect(i * 32, j * 32, 32, 32); } }
  else { x.fillStyle = '#1a1020'; x.fillRect(0, 0, 1024, 128); }
  x.font = 'bold 84px "DejaVu Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (checker) { x.fillStyle = 'rgba(0,0,0,0.75)'; x.fillRect(330, 14, 364, 100); }
  x.fillStyle = color; x.fillText(text, 512, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const b = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.07), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xbbbbbb }));
  b.position.y = 4.0; g.add(b);
  const b2 = b.clone(); b2.rotation.y = Math.PI; b2.position.z = -0.01; g.add(b2);
  if (checker) { // painted line on the road
    const lc = document.createElement('canvas'); lc.width = 512; lc.height = 32; const y = lc.getContext('2d');
    for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { y.fillStyle = (i + j) % 2 ? '#222' : '#ddd'; y.fillRect(i * 16, j * 16, 16, 16); }
    const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.5), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.6 }));
    line.rotation.x = -Math.PI / 2; line.position.y = 0.015; g.add(line);
  } else {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(8, 0.14), new THREE.MeshBasicMaterial({ color: 0xdddddd }));
    line.rotation.x = -Math.PI / 2; line.position.y = 0.015; g.add(line);
  }
  return g;
}

// ---------- coffee cup ----------
export function cup(r = 0.09, h = 0.15, color = 0xffffff) {
  const g = new THREE.Group();
  const body = cyl(r, r * 0.78, h, mat(color, 0.6), 10); body.position.y = h / 2; g.add(body);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(r * 0.88, 10), mat(0x4a2614, 0.4)); coffee.rotation.x = -Math.PI / 2; coffee.position.y = h * 0.93; g.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(r * 0.45, r * 0.12, 4, 8), mat(color, 0.6)); handle.position.set(r * 1.05, h * 0.5, 0); g.add(handle);
  g.userData.coffee = coffee;
  return g;
}

// ---------- karts. Forward is -z. ----------
function wheel() {
  const w = new THREE.Group();
  const tire = cyl(0.25, 0.25, 0.22, mat(0x15161a, 0.9), 10); tire.rotation.z = Math.PI / 2; w.add(tire);
  const hub = cyl(0.12, 0.12, 0.24, mat(0xc9ced6, 0.4, { metalness: 0.6 }), 6); hub.rotation.z = Math.PI / 2; w.add(hub);
  return w;
}
function gaugeTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#0d0f14'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.strokeStyle = '#ffd27a'; g.lineWidth = 4;
  for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.75 + i * 0.15); g.beginPath(); g.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); g.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); g.strokeStyle = i > 7 ? '#ff4040' : '#ffd27a'; g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function kart({ color = 0xb5331f, trim = 0xf3e3c8, glow = 0xff8a2a, espresso = true } = {}) {
  const g = new THREE.Group(); // ground-level root; bob lives on .userData.body
  const body = new THREE.Group(); g.add(body);
  const PAINT = mat(color, 0.6), TRIM = mat(trim, 0.7), CHROME = mat(0xd9dde3, 0.4, { metalness: 0.7 }), DARK = mat(0x1a1c22, 0.8);
  const hull = rbox(1.2, 0.46, 2.1, 0.14, PAINT); hull.position.set(0, 0.46, 0); body.add(hull);
  const nose = rbox(1.0, 0.28, 0.6, 0.12, PAINT); nose.position.set(0, 0.42, -1.18); body.add(nose);
  const stripe = rbox(0.26, 0.47, 2.12, 0.05, TRIM); stripe.position.set(0, 0.465, 0); body.add(stripe);
  const bumper = rbox(1.16, 0.12, 0.14, 0.05, CHROME); bumper.position.set(0, 0.32, -1.5); body.add(bumper);
  for (const s of [-1, 1]) { // headlights + tail lights
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.08, 8), new THREE.MeshBasicMaterial({ color: 0xfff2cf, toneMapped: false }));
    hl.position.set(s * 0.34, 0.45, -1.485); hl.rotation.y = Math.PI; g.userData.hl = hl; body.add(hl);
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.08), new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }));
    tl.position.set(s * 0.4, 0.55, 1.056); body.add(tl);
  }
  const wheels = [];
  for (const [x, z] of [[-0.66, -0.85], [0.66, -0.85], [-0.66, 0.75], [0.66, 0.75]]) { const w = wheel(); w.position.set(x, 0.25, z); g.add(w); wheels.push(w); }
  // underglow
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.0), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  under.rotation.x = -Math.PI / 2; under.position.y = 0.02; g.add(under);
  const glowLight = new THREE.PointLight(glow, 3.5, 3.5, 1.6); glowLight.position.set(0, 0.12, 0); g.add(glowLight);
  // steering wheel + dashboard
  const dash = rbox(0.9, 0.2, 0.18, 0.05, DARK); dash.position.set(0, 0.72, -0.45); dash.rotation.x = -0.5; body.add(dash);
  const steer = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 4, 10), DARK); steer.position.set(0, 0.9, -0.22); steer.rotation.x = -0.5; body.add(steer);
  const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ map: gaugeTexture(), toneMapped: false }));
  gauge.position.set(-0.24, 0.775, -0.372); gauge.rotation.x = -0.5; body.add(gauge);
  const needle = new THREE.Group(); needle.position.copy(gauge.position); needle.rotation.copy(gauge.rotation); body.add(needle);
  const nd = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.085), new THREE.MeshBasicMaterial({ color: 0xff3030, toneMapped: false, side: THREE.DoubleSide })); nd.position.set(0, 0.035, 0.004); needle.add(nd);
  // exhaust pipes
  const pipes = [];
  for (const s of [-1, 1]) { const p = cyl(0.06, 0.07, 0.3, CHROME, 8); p.rotation.x = Math.PI / 2; p.position.set(s * 0.32, 0.32, 1.15); body.add(p); pipes.push(p); }
  const flames = pipes.map(p => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.6, 7, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    f.rotation.x = Math.PI / 2; f.position.set(p.position.x, p.position.y, 1.55); f.visible = false; body.add(f);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.35, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1b0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    core.position.y = 0.1; f.add(core);
    return f;
  });
  const flameLight = new THREE.PointLight(0xff9a3a, 0, 4, 1.5); flameLight.position.set(0, 0.4, 1.6); body.add(flameLight);
  const api = { group: g, body, wheels, needle, flames, flameLight, glowLight, under, steer, dash };
  if (espresso) { // Blocky's own little espresso machine on the back + the big red button
    const m = rbox(0.74, 0.5, 0.42, 0.1, mat(0xd8452e, 0.6)); m.position.set(0, 0.93, 0.78); body.add(m);
    const top = rbox(0.78, 0.07, 0.46, 0.03, CHROME); top.position.set(0, 1.21, 0.78); body.add(top);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), CHROME); dome.position.set(0, 1.24, 0.78); body.add(dome);
    const eagle = cyl(0.03, 0.03, 0.1, CHROME, 6); eagle.position.set(0, 1.42, 0.78); body.add(eagle);
    const btn = cyl(0.07, 0.07, 0.05, new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 0.6, roughness: 0.5 }), 10);
    btn.position.set(0.4, 0.72, -0.66); body.add(btn);
    const base = cyl(0.1, 0.11, 0.04, mat(0xffd23f, 0.6), 10); base.position.set(0.4, 0.69, -0.66); body.add(base);
    const cover = rbox(0.18, 0.02, 0.18, 0.01, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.2 }));
    cover.position.set(0.4, 0.77, -0.66); body.add(cover);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.05), new THREE.MeshBasicMaterial({
      map: textTexture('ESPRESSO', { w: 256, h: 60, color: '#ffffff', font: 'bold 40px "DejaVu Sans", sans-serif', padding: 4 }), transparent: true, toneMapped: false }));
    lab.position.set(0.4, 0.697, -0.86); lab.rotation.set(-Math.PI / 2, 0, Math.PI); body.add(lab);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.16), new THREE.MeshBasicMaterial({
      map: textTexture('Café Blocky', { w: 512, h: 128, color: '#ffd9a0', font: 'bold 80px "DejaVu Sans", sans-serif', padding: 8 }), transparent: true, toneMapped: false }));
    sign.position.set(0, 0.95, 1.0); body.add(sign);
    for (const s of [-1, 1]) { const num = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), mat(0xf3e3c8, 0.7)); num.position.set(s * 0.605, 0.48, 0.1); num.rotation.y = s * Math.PI / 2; body.add(num);
      const n = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: textTexture('1', { w: 128, h: 128, color: '#1a1a1a', font: 'bold 100px "DejaVu Sans", sans-serif', padding: 8 }), transparent: true }));
      n.position.set(s * 0.61, 0.48, 0.1); n.rotation.y = s * Math.PI / 2; body.add(n); }
    api.button = btn; api.cover = cover;
  }
  return api;
}

// extra screen faces for the Cafetera 3000
export function screenFace(kind) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#0a1622'; g.fillRect(0, 0, 256, 160);
  g.lineCap = 'round'; g.lineWidth = 11;
  const col = kind === 'angry' ? '#ff5a5a' : '#5ff3ff'; g.strokeStyle = col; g.fillStyle = col;
  if (kind === 'smug' || kind === 'talk') {
    for (const x of [92, 164]) { g.beginPath(); g.roundRect(x - 16, kind === 'smug' ? 52 : 40, 32, kind === 'smug' ? 22 : 42, 10); g.fill(); }
    g.beginPath(); g.arc(128, 86, 38, 0.15 * Math.PI, 0.8 * Math.PI); g.stroke();
  }
  if (kind === 'talk2') {
    for (const x of [92, 164]) { g.beginPath(); g.roundRect(x - 16, 40, 32, 42, 10); g.fill(); }
    g.beginPath(); g.ellipse(128, 118, 26, 18, 0, 0, 7); g.fill();
  }
  if (kind === 'turbo') {
    g.font = 'bold 54px "DejaVu Sans", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffb347'; g.fillText('TURBO', 128, 72);
    g.fillStyle = '#ff4a4a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40 + i * 44, 140); g.lineTo(58 + i * 44, 100); g.lineTo(76 + i * 44, 140); g.fill(); }
  }
  if (kind === 'angry') {
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 70, 34); g.lineTo(128 + s * 18, 56); g.stroke(); g.beginPath(); g.roundRect(128 + s * 36 - 14, 62, 28, 26, 8); g.fill(); }
    g.beginPath(); g.moveTo(92, 128); g.lineTo(164, 128); g.stroke();
  }
  if (kind === 'shock') {
    for (const x of [92, 164]) { g.beginPath(); g.arc(x, 64, 20, 0, 7); g.stroke(); }
    g.beginPath(); g.arc(128, 124, 14, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// pooled soft puffs (smoke / steam)
export function puffPool(scene, n, color = 0xcfd6e0, opacity = 0.5) {
  const r = rng(n * 7 + 3), list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 0), new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity, depthWrite: false, flatShading: true }));
    m.userData.seed = [r(), r(), r()]; m.visible = false; scene.add(m); list.push(m);
  }
  return list;
}

// falling confetti
export function confetti(scene, n = 80) {
  const r = rng(99), list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.11), new THREE.MeshBasicMaterial({ color: NEON[i % NEON.length], side: THREE.DoubleSide, toneMapped: false }));
    m.userData.p = [r() - 0.5, r(), r() - 0.5, r() * 6.28, 0.6 + r()]; m.visible = false; scene.add(m); list.push(m);
  }
  return list;
}

// speed streak lines that flow past the camera
export function speedLines(scene, n = 70) {
  const r = rng(55), base = [];
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, rad = 1.2 + r() * 2.5; base.push([Math.cos(a) * rad, 0.2 + Math.abs(Math.sin(a)) * rad * 0.9, r() * 30, 0.8 + r() * 2]); }
  const pos = new Float32Array(n * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xdfe9ff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  lines.frustumCulled = false; scene.add(lines);
  return {
    lines,
    update(t, cx, cz, speed) {
      base.forEach(([x, y, z0, l], i) => {
        const z = cz - 20 + ((z0 + t * speed * 1.6) % 30);
        pos.set([cx + x, y, z, cx + x, y, z + l * speed / 20], i * 6);
      });
      geo.attributes.position.needsUpdate = true;
    },
  };
}
