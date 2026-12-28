// Sitios históricos: lo que dejaron las misiones reales, en sus coordenadas reales.
// Los modelos son sencillos y se construyen solo cuando estás a menos de 3 km.
import * as THREE from 'three';
import { matte as L, metal as Ph, foilBump } from './mats.js';
import { SITES } from '../shared/world.js';
import { chordDist, frame, terrainHeight, offsetDir } from '../shared/moon.js';

const M = {
  gold: Ph(0xd4a02c, { metalness: 1, bumpMap: foilBump(), bumpScale: 4 }), foil: Ph(0x8a7b55, { bumpMap: foilBump(), bumpScale: 3 }),
  silver: Ph(0xc6cad1), white: L(0xe6e4dc), grey: L(0x7c828b), dark: L(0x24272c), black: L(0x111215),
  solar: Ph(0x1b3470, { roughness: 0.18, metalness: 0.6 }), red: L(0xb3262e), blue: L(0x22397a),
  orange: L(0xd9822b), mesh: L(0x9aa0a8, { wireframe: true }),
};
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const cyl = (r1, r2, h, m, x, y, z, s = 12) => mesh(new THREE.CylinderGeometry(r1, r2, h, s), m, x, y, z);
// Barra entre dos puntos
function strut(a, b, r, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const o = mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), m);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  return o;
}
function wheel(r, w, m = M.mesh) {
  const g = new THREE.Group();
  const t = mesh(new THREE.CylinderGeometry(r, r, w, 14), m);
  t.rotation.z = Math.PI / 2;
  const hub = mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.35, w * 1.05, 10), M.dark);
  hub.rotation.z = Math.PI / 2;
  g.add(t, hub);
  return g;
}
function legs(g, n, rTop, yTop, rPad, padR, m = M.silver) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.PI / n;
    const c = Math.cos(a), s = Math.sin(a);
    g.add(strut([c * rTop, yTop, s * rTop], [c * rPad, 0.12, s * rPad], 0.06, m));
    g.add(strut([c * rTop * 0.7, yTop - 0.7, s * rTop * 0.7], [c * rPad * 0.9, 0.35, s * rPad * 0.9], 0.04, m));
    g.add(cyl(padR, padR * 0.8, 0.12, m, c * rPad, 0.06, s * rPad, 14));
  }
}
function flag(fallen, colors = 'usa') {
  const g = new THREE.Group();
  const pole = cyl(0.025, 0.025, 2.4, M.silver, 0, 1.2, 0, 6);
  const bar = cyl(0.015, 0.015, 1.25, M.silver, 0.62, 2.34, 0, 6);
  bar.rotation.z = Math.PI / 2;
  const c = document.createElement('canvas');
  c.width = 120; c.height = 80;
  const x = c.getContext('2d');
  if (colors === 'usa') {
    for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#fff' : '#b22234'; x.fillRect(0, (i * 80) / 13, 120, 80 / 13 + 1); }
    x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, 52, 43);
    x.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) x.fillRect(4 + j * 8, 4 + i * 8, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const cloth = mesh(new THREE.PlaneGeometry(1.2, 0.8, 6, 2), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }), 0.62, 1.92, 0);
  const p = cloth.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5) * 0.04);
  cloth.geometry.computeVertexNormals();
  g.add(pole, bar, cloth);
  if (fallen) { g.rotation.z = -1.45; g.position.y = 0.1; }
  return g;
}

// ---------- Apolo: etapa de descenso del módulo lunar ----------
function apolloLM() {
  const g = new THREE.Group();
  const body = cyl(2.1, 2.1, 1.6, M.gold, 0, 1.9, 0, 8);
  body.rotation.y = Math.PI / 8;
  g.add(body);
  g.add(cyl(2.12, 2.12, 0.08, M.foil, 0, 2.72, 0, 8));
  g.add(cyl(0.6, 0.8, 0.6, M.dark, 0, 0.85, 0, 16)); // tobera
  legs(g, 4, 2.0, 1.9, 4.2, 0.45);
  // escalera y plataforma en la pata delantera
  g.add(box(0.9, 0.06, 0.7, M.silver, 0, 2.0, 2.4));
  for (let k = 0; k < 7; k++) g.add(box(0.6, 0.04, 0.05, M.silver, 0, 0.35 + k * 0.24, 2.6 + k * 0.17));
  // placa conmemorativa
  g.add(box(0.5, 0.35, 0.02, M.silver, 0, 1.3, 2.75));
  return g;
}
function lrv() {
  const g = new THREE.Group();
  g.add(box(1.8, 0.12, 3.0, M.grey, 0, 0.55, 0));
  for (const [x, z] of [[-1, -1.1], [1, -1.1], [-1, 1.1], [1, 1.1]]) {
    const w = wheel(0.41, 0.23);
    w.position.set(x, 0.41, z);
    g.add(w);
    g.add(box(0.5, 0.06, 0.9, M.grey, x * 1.0, 0.86, z)); // guardabarros
  }
  for (const x of [-0.42, 0.42]) {
    g.add(box(0.6, 0.06, 0.5, M.dark, x, 0.7, -0.1));
    g.add(box(0.6, 0.5, 0.06, M.dark, x, 0.95, -0.35));
  }
  g.add(box(0.4, 0.5, 0.3, M.silver, 0, 0.95, 0.55)); // consola
  g.add(cyl(0.02, 0.02, 1.3, M.silver, 0.5, 1.3, 1.1, 6));
  const dish = mesh(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, 0.9), M.silver, 0.5, 2.0, 1.1);
  dish.rotation.x = -0.8;
  g.add(dish);
  g.add(box(1.3, 0.3, 0.5, M.white, 0, 0.75, -1.35)); // carga trasera
  return g;
}
function alsep() {
  const g = new THREE.Group();
  g.add(box(0.7, 0.35, 0.5, M.gold, 0, 0.18, 0));
  g.add(box(0.8, 0.02, 0.6, M.solar, 0, 0.55, 0));
  g.add(strut([0, 0.36, 0], [0, 0.54, 0], 0.02, M.silver));
  g.add(box(0.5, 0.45, 0.45, M.white, 2.2, 0.22, 0.8)); // sismómetro
  g.add(cyl(0.25, 0.25, 0.25, M.silver, -2.0, 0.12, -1.0, 16)); // retrorreflector
  const rr = box(0.46, 0.04, 0.46, M.black, -2.0, 0.42, -1.0);
  rr.rotation.x = -0.4;
  g.add(rr);
  return g;
}
// Rastro de huellas (manchas claras sobre el regolito)
function footprints(n, len, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const geo = new THREE.CircleGeometry(0.14, 8);
  geo.rotateX(-Math.PI / 2);
  geo.scale(1, 1, 2);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x5a5852, transparent: true, opacity: 0.8, depthWrite: false }), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  let x = 1.5, z = 3, a = rnd() * 6;
  for (let i = 0; i < n; i++) {
    if (i % 30 === 0) { x = (rnd() - 0.5) * 6; z = (rnd() - 0.5) * 6; a = rnd() * 6.28; }
    a += (rnd() - 0.5) * 0.4;
    x += Math.sin(a) * len; z += Math.cos(a) * len;
    const side = i % 2 ? 0.15 : -0.15;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
    m4.compose(new THREE.Vector3(x + Math.cos(a) * side, 0.06, z - Math.sin(a) * side), q, new THREE.Vector3(1, 1, 1));
    im.setMatrixAt(i, m4);
  }
  im.renderOrder = 1;
  return im;
}

// ---------- Lunojod ----------
function lunokhod() {
  const g = new THREE.Group();
  const tub = cyl(1.1, 0.9, 0.8, M.grey, 0, 1.0, 0, 20);
  tub.scale.set(1, 1, 1.25);
  g.add(tub);
  // tapa abierta con panel solar por dentro
  const lid = new THREE.Group();
  const shell = mesh(new THREE.SphereGeometry(1.15, 20, 8, 0, Math.PI * 2, 0, 0.6), M.silver);
  shell.scale.set(1, 0.4, 1.25);
  shell.rotation.x = Math.PI;
  lid.add(shell, box(1.7, 0.04, 2.2, M.solar, 0, -0.08, 0));
  lid.position.set(0, 1.4, -1.3);
  lid.rotation.x = -1.9;
  g.add(lid);
  for (let k = 0; k < 4; k++)
    for (const x of [-1.05, 1.05]) {
      const w = wheel(0.26, 0.2);
      w.position.set(x, 0.26, -1.05 + k * 0.7);
      g.add(w);
    }
  g.add(box(2.2, 0.08, 2.4, M.dark, 0, 0.55, 0));
  g.add(cyl(0.02, 0.02, 0.9, M.silver, 0.6, 1.7, 1.0, 6));
  g.add(cyl(0.12, 0.12, 0.1, M.black, 0.4, 1.2, 1.35, 10)); // cámaras
  g.add(cyl(0.12, 0.12, 0.1, M.black, -0.4, 1.2, 1.35, 10));
  const lander = new THREE.Group(); // plataforma de descenso Luna 17
  lander.add(cyl(1.6, 1.6, 0.4, M.gold, 0, 0.9, 0, 12));
  legs(lander, 4, 1.4, 0.9, 2.5, 0.35);
  lander.add(box(3.6, 0.05, 0.8, M.grey, 0, 1.15, 2.2)); // rampa
  lander.position.set(-9, 0, -6);
  g.add(lander);
  return g;
}

// ---------- Chang'e: módulo + rover Yutu ----------
function changeLander() {
  const g = new THREE.Group();
  g.add(box(2.2, 1.4, 2.2, M.gold, 0, 1.8, 0));
  g.add(box(2.25, 0.08, 2.25, M.foil, 0, 2.54, 0));
  legs(g, 4, 1.4, 1.5, 3.0, 0.4);
  for (const x of [-2.4, 2.4]) {
    const p = box(2.4, 0.04, 1.4, M.solar, x, 2.6, 0);
    p.rotation.z = x > 0 ? -0.3 : 0.3;
    g.add(p);
  }
  g.add(cyl(0.03, 0.03, 1.0, M.silver, 0.7, 3.0, 0.7, 6));
  g.add(cyl(0.18, 0.18, 0.3, M.white, 0.7, 3.5, 0.7, 10));
  g.add(box(1.0, 0.05, 2.0, M.grey, 0, 1.0, 2.1)); // rampa del rover
  return g;
}
function yutu() {
  const g = new THREE.Group();
  g.add(box(1.0, 0.6, 1.4, M.gold, 0, 0.85, 0));
  for (const x of [-1.05, 1.05]) {
    const p = box(1.0, 0.03, 1.2, M.solar, x, 1.2, 0);
    p.rotation.z = x > 0 ? -0.25 : 0.25;
    g.add(p);
  }
  for (let k = 0; k < 3; k++)
    for (const x of [-0.62, 0.62]) {
      const w = wheel(0.18, 0.16, M.silver);
      w.position.set(x, 0.18, -0.55 + k * 0.55);
      g.add(w);
    }
  g.add(cyl(0.03, 0.03, 0.8, M.silver, 0, 1.55, 0.5, 6));
  g.add(box(0.35, 0.15, 0.15, M.white, 0, 1.95, 0.5));
  return g;
}

// ---------- Chandrayaan-3: Vikram + Pragyan ----------
function vikram() {
  const g = new THREE.Group();
  g.add(box(2.0, 1.2, 2.0, M.gold, 0, 1.6, 0));
  g.add(box(2.0, 0.04, 1.6, M.solar, 0, 2.0, 1.05));
  g.children[g.children.length - 1].rotation.x = 1.2;
  legs(g, 4, 1.3, 1.3, 2.4, 0.35);
  g.add(cyl(0.3, 0.25, 0.4, M.white, 0, 2.4, 0, 12));
  g.add(box(0.9, 0.05, 1.8, M.grey, -1.3, 0.8, 0.0));
  return g;
}
function pragyan() {
  const g = new THREE.Group();
  g.add(box(0.7, 0.35, 0.9, M.gold, 0, 0.45, 0));
  g.add(box(0.8, 0.03, 0.6, M.solar, 0, 0.75, -0.3));
  for (let k = 0; k < 3; k++)
    for (const x of [-0.42, 0.42]) {
      const w = wheel(0.1, 0.08, M.silver);
      w.position.set(x, 0.1, -0.32 + k * 0.32);
      g.add(w);
    }
  g.add(cyl(0.015, 0.015, 0.4, M.silver, 0.2, 0.8, 0.3, 6));
  return g;
}

function buildSite(s) {
  const g = new THREE.Group();
  const at = (o, x, z, ry = 0) => { o.position.x += x; o.position.z += z; o.rotation.y += ry; g.add(o); return o; };
  if (s.kind === 'apollo') {
    at(apolloLM(), 0, 0);
    at(flag(!!s.flagDown), s.flagDown ? 9 : 7, 3);
    at(alsep(), -14, 10, 0.6);
    if (s.rover) at(lrv(), 6, -9, 0.9);
    if (s.id === 'apolo14') { for (const [x, z] of [[24, -17], [27, -21]]) at(mesh(new THREE.SphereGeometry(0.06, 8, 6), M.white, 0, 0.05, 0), x, z); }
    g.add(footprints(260, 0.7, s.year + s.lat * 100));
  } else if (s.kind === 'lunokhod') {
    at(lunokhod(), 0, 0, 0.4);
  } else if (s.kind === 'change') {
    at(changeLander(), 0, 0);
    at(yutu(), 5, 9, 0.5);
  } else if (s.kind === 'vikram') {
    at(vikram(), 0, 0);
    at(pragyan(), -4, 6, -0.8);
  }
  // reflectores: iluminan el sitio aunque sea de noche en esa parte de la Luna
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5, r = 32;
    const mast = new THREE.Group();
    mast.add(cyl(0.06, 0.08, 6, M.grey, 0, 3, 0, 6));
    const head = box(0.9, 0.5, 0.25, M.dark, 0, 6.1, 0);
    head.add(box(0.8, 0.4, 0.02, new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.4, 7) }), 0, 0, 0.14));
    head.rotation.x = 0.5;
    mast.add(head);
    mast.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    mast.rotation.y = -a - Math.PI / 2;
    mast.lookAt(0, 0, 0);
    g.add(mast);
  }
  g.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; if (!o.material.transparent) o.castShadow = o.receiveShadow = !o.isInstancedMesh; });
  return g;
}

// Coloca cada pieza sobre el terreno, siguiendo su altura
function settle(g, s, toLocal, toLocalVec, worldAt) {
  const fr = frame(s.dir);
  const base = toLocal(worldAt(s.dir, terrainHeight(...s.dir)));
  const up = toLocalVec(fr.u).normalize();
  const east = toLocalVec(fr.e).normalize();
  const south = toLocalVec(fr.n).normalize().negate();
  g.position.copy(base);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, south));
  // cada hijo baja o sube según el terreno en su sitio
  for (const c of g.children) {
    if (c.isInstancedMesh || c.isLight) continue;
    const d = offsetDir(s.dir, c.position.x, -c.position.z, fr);
    const h = terrainHeight(...d) - terrainHeight(...s.dir);
    c.userData.y0 ??= c.position.y;
    c.position.y = c.userData.y0 + h;
  }
}

export function createSites({ scene, toLocal, toLocalVec, worldAt }) {
  const built = new Map();
  // un solo foco que se muda al sitio más cercano (cambiar el número de luces
  // obligaría a recompilar todos los materiales)
  const lamp = new THREE.PointLight(0xfff1dc, 0, 140, 1.6);
  scene.add(lamp);
  let lastPos = null, lit = false;
  function update(pos, recentered) {
    if (!recentered && lastPos && chordDist(pos, lastPos) < 50) return;
    lastPos = pos;
    lit = false;
    for (const s of SITES) {
      const d = chordDist(pos, s.dir);
      let g = built.get(s.id);
      if (d < 1500) { lamp.position.copy(toLocal(worldAt(s.dir, terrainHeight(...s.dir) + 18))); lit = true; }
      if (d < 3000) {
        if (!g) { g = buildSite(s); built.set(s.id, g); scene.add(g); recentered = true; }
        if (recentered) settle(g, s, toLocal, toLocalVec, worldAt);
      } else if (g && d > 3500) {
        scene.remove(g);
        built.delete(s.id);
      }
    }
  }
  // de día manda el Sol; de noche, los reflectores
  const setDay = (day) => { lamp.intensity = lit ? 520 - 460 * day : 0; };
  return { lamp, update, setDay, refresh: (pos) => update(pos, true) };
}

