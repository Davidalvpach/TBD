// Basura en 3D: latas, pernos, bolsas, tubos, paneles solares, piezas de cohete
// y satélites rotos. Se dibujan con InstancedMesh (una llamada por pieza y tipo)
// y salen volando hacia quien los recoge.
import * as THREE from 'three';
import { cellToDir, terrainHeight } from '../shared/moon.js';
import { matte as L, metal as P } from './mats.js';
import { sectorDebris, DEBRIS, DEBRIS_BY_ID } from '../shared/world.js';

const CAP = 3000;
const M = {
  red: L(0xc8202a), silver: P(0xc9ced6), white: L(0xe8e6df), grey: L(0x8a8f96), dark: L(0x2b2f36),
  orange: L(0xff7a1a, { emissive: 0x2a1000 }), solar: P(0x1d3a78, { roughness: 0.18, metalness: 0.6 }),
  gold: P(0xc9a23a, { metalness: 1 }), green: L(0x2f8f4e),
};

// Une varias geometrías en una (sin dependencias externas)
function merge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
const T = (g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) =>
  g.scale(sx, sy, sz).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cyl = (r1, r2, h, s = 14) => new THREE.CylinderGeometry(r1, r2, h, s);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Cada tipo: lista de [geometría, material]. El objeto se apoya en y = 0.
const SHAPES = {
  lata: () => [
    [T(cyl(0.065, 0.065, 0.18), { rz: Math.PI / 2, y: 0.06 }), M.red],
    [merge([T(cyl(0.067, 0.067, 0.02), { rz: Math.PI / 2, x: 0.09, y: 0.06 }), T(cyl(0.067, 0.067, 0.02), { rz: Math.PI / 2, x: -0.09, y: 0.06 })]), M.silver],
  ],
  perno: () => [
    [merge([T(cyl(0.07, 0.07, 0.06, 6), { rz: Math.PI / 2, x: -0.12, y: 0.06 }), T(cyl(0.028, 0.028, 0.3, 8), { rz: Math.PI / 2, y: 0.05 })]), M.silver],
  ],
  bolsa: () => [
    [T(new THREE.IcosahedronGeometry(0.3, 1), { sy: 0.62, y: 0.17 }), M.white],
    [T(cyl(0.02, 0.07, 0.14, 8), { y: 0.4 }), M.grey],
  ],
  tubo: () => [
    [T(cyl(0.07, 0.07, 1.3), { rz: Math.PI / 2, y: 0.06 }), M.silver],
    [T(cyl(0.075, 0.075, 0.12), { rz: Math.PI / 2, x: 0.4, y: 0.06 }), M.orange],
  ],
  panel: () => [
    [T(box(1.0, 0.03, 0.6), { rx: 0.25, y: 0.12 }), M.solar],
    [merge([T(box(1.04, 0.04, 0.03), { rx: 0.25, y: 0.2, z: 0.3 }), T(box(1.04, 0.04, 0.03), { rx: 0.25, y: 0.05, z: -0.29 })]), M.silver],
  ],
  cohete: () => [
    [T(cyl(0.75, 0.75, 2.4, 20), { rz: Math.PI / 2, y: 0.45 }), M.white],
    [T(cyl(0.76, 0.76, 0.35, 20), { rz: Math.PI / 2, x: 0.5, y: 0.45 }), M.orange],
    [T(cyl(0.3, 0.6, 0.8, 16), { rz: Math.PI / 2, x: 1.6, y: 0.45 }), M.dark],
  ],
  satelite: () => [
    [T(box(0.9, 0.9, 0.9), { y: 0.4, rz: 0.2 }), M.gold],
    [merge([T(box(1.6, 0.03, 0.7), { x: 1.25, y: 0.25, rz: -0.35 }), T(box(1.6, 0.03, 0.7), { x: -1.3, y: 0.15, rz: 0.15 })]), M.solar],
    [T(new THREE.ConeGeometry(0.35, 0.3, 16, 1, true), { rx: Math.PI, y: 1.0, rz: 0.4 }), M.silver],
  ],
};

export function createDebris({ scene, sectors, toLocal, toLocalVec, worldAt }) {
  const types = {};
  for (const d of DEBRIS) {
    const meshes = SHAPES[d.id]().map(([g, m]) => {
      const im = new THREE.InstancedMesh(g, m, CAP);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = im.receiveShadow = true;
      scene.add(im);
      return im;
    });
    types[d.id] = { meshes, used: 0, parts: SHAPES[d.id] };
  }
  const where = new Map(); // item.key -> { w: posición mundial, up }
  const shown = new Map(); // item.key -> { type, idx, local }
  const flying = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

  const isClean = (k, it) => {
    const s = sectors.get(k);
    return s && (s[it.bit >> 3] & (1 << (it.bit & 7))) !== 0;
  };
  function worldOf(it) {
    let w = where.get(it.key);
    if (!w) {
      const d = cellToDir(it.f, it.i, it.j);
      w = { w: worldAt(d, terrainHeight(d[0], d[1], d[2])), d };
      if (where.size > 40000) where.clear();
      where.set(it.key, w);
    }
    return w;
  }

  // Vuelve a colocar toda la basura de los sectores dados (ya cargados)
  function rebuild(keys) {
    for (const t of Object.values(types)) t.used = 0;
    shown.clear();
    for (const k of keys)
      for (const it of sectorDebris(k)) {
        if (isClean(k, it)) continue;
        const t = types[it.type];
        if (t.used >= CAP) continue;
        const { w, d } = worldOf(it);
        const local = toLocal(w);
        qa.setFromUnitVectors(Y, toLocalVec(d).normalize());
        q.copy(qa).multiply(qb.setFromAxisAngle(Y, it.rot)).multiply(new THREE.Quaternion().setFromAxisAngle(X, (it.tilt - 0.5) * 0.5));
        m4.compose(local, q, new THREE.Vector3(it.scale, it.scale, it.scale));
        for (const im of t.meshes) im.setMatrixAt(t.used, m4);
        shown.set(it.key, { type: it.type, idx: t.used, local, q: q.clone(), s: it.scale });
        t.used++;
      }
    for (const t of Object.values(types))
      for (const im of t.meshes) { im.count = t.used; im.instanceMatrix.needsUpdate = true; }
  }

  // Recoger: se esconde y una copia sale volando hacia "to"
  function collect(items, to) {
    for (const it of items) {
      const s = shown.get(it.key);
      if (!s) continue;
      shown.delete(it.key);
      const t = types[it.type];
      for (const im of t.meshes) { im.setMatrixAt(s.idx, ZERO); im.instanceMatrix.needsUpdate = true; }
      const g = new THREE.Group();
      for (const im of t.meshes) g.add(new THREE.Mesh(im.geometry, im.material));
      g.position.copy(s.local);
      g.quaternion.copy(s.q);
      g.scale.setScalar(s.s);
      scene.add(g);
      flying.push({ g, from: s.local.clone(), to, t: 0, dur: 0.45 + Math.random() * 0.25, spin: (Math.random() - 0.5) * 20, s: s.s });
    }
  }

  function update(dt, up) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.t += dt / f.dur;
      if (f.t >= 1) { scene.remove(f.g); flying.splice(i, 1); continue; }
      const e = f.t * f.t;
      f.g.position.lerpVectors(f.from, f.to(), e).addScaledVector(up, Math.sin(f.t * Math.PI) * 1.6);
      f.g.rotateY(f.spin * dt);
      f.g.scale.setScalar(f.s * (1 - e * 0.9));
    }
  }

  // Objetos valiosos a menos de max metros de un punto local
  function valuable(p, max, min) {
    const out = [];
    for (const s of shown.values()) {
      const v = DEBRIS_BY_ID[s.type].value;
      if (v >= min && s.local.distanceTo(p) < max) out.push({ p: s.local, v, type: s.type });
    }
    return out;
  }
  const count = () => shown.size;
  return { rebuild, collect, update, count, valuable };
}

