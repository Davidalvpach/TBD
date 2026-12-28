// Rocas del paisaje: siempre las mismas en cada sector. Las grandes estorban el
// paso; las pequeñas son solo decorado cerca del jugador.
import * as THREE from 'three';
import { cellToDir, terrainHeight, decodeKey, SECTOR, N, chordDist } from '../shared/moon.js';
import { SITES } from '../shared/world.js';
import { rng, noise3 } from './util.js';
import { matte } from './mats.js';

function rockGeo(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    // caras planas: se recorta la esfera con varios planos, como piedra partida
    let r = 1 + noise3(v.x * 1.6 + 9, v.y * 1.6, v.z * 1.6, seed) * 0.24;
    const q = rng(seed * 31);
    for (let k = 0; k < 9; k++) {
      const a = q() * 6.28, y = q() * 2 - 1, s = Math.sqrt(1 - y * y), d = v.x * Math.cos(a) * s + v.y * y + v.z * Math.sin(a) * s;
      if (d > 0.2) r = Math.min(r, (0.66 + q() * 0.25) / d); else q();
    }
    // desgaste: varias octavas de ruido, de abolladuras a grano
    for (let f = 3, a = 0.07; f < 30; f *= 2.1, a *= 0.55) r += noise3(v.x * f, v.y * f, v.z * f, seed + f) * a;
    p.setXYZ(i, v.x * r, v.y * r * 0.78, v.z * r);
  }
  g.computeVertexNormals();
  // la geometría repite vértices: se promedian sus normales para que no se vean triángulos
  const n = g.attributes.normal, sum = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((c) => Math.round(c * 1e4)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i); sum.set(k, (sum.get(k) || new THREE.Vector3()).add(v.fromBufferAttribute(n, i))); }
  for (let i = 0; i < p.count; i++) { v.copy(sum.get(key(i))).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
const cache = new Map();
function sectorRocks(k) {
  let l = cache.get(k);
  if (l) return l;
  const [f, si, sj] = decodeKey(k), rnd = rng((Math.imul(k % 4294967296, 0x2545f491) ^ 0x77) >>> 0);
  l = [];
  const mid = cellToDir(f, Math.min(N - 1, si * SECTOR + 32), Math.min(N - 1, sj * SECTOR + 32));
  const near = SITES.filter((s) => chordDist(mid, s.dir) < 120);
  const field = rnd() < 0.18 ? 3 : 1; // algunos sectores son campos de rocas
  for (let m = 0; m < 85 * (field === 3 ? 1.5 : 1); m++) {
    const big = m < 5 * field;
    const i = si * SECTOR + rnd() * SECTOR, j = sj * SECTOR + rnd() * SECTOR;
    const size = big ? 0.28 + rnd() ** 3 * 1.35 : 0.03 + rnd() ** 4 * 0.16;
    const o = { big, size, shape: (rnd() * 3) | 0, rx: rnd() * 6.28, ry: rnd() * 6.28, sq: 0.75 + rnd() * 0.5, tone: 0.75 + rnd() * 0.5 };
    if (i >= N || j >= N) continue;
    const d = cellToDir(f, Math.floor(i), Math.floor(j));
    if (near.some((s) => chordDist(d, s.dir) < (big ? 40 : 8))) continue;
    l.push({ ...o, d });
  }
  if (cache.size > 3000) cache.clear();
  cache.set(k, l);
  return l;
}

export function createRocks({ scene, toLocal, toLocalVec, worldAt }) {
  const mat = matte(0x6f6a62, { roughness: 1, envMapIntensity: 0.7 });
  const mk = (seed, det, cap) => {
    const im = new THREE.InstancedMesh(rockGeo(seed, det), mat, cap);
    im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true;
    scene.add(im);
    return im;
  };
  const big = [mk(3, 9, 700), mk(8, 9, 700), mk(14, 9, 700)], small = [mk(21, 1, 2500), mk(22, 1, 2500), mk(23, 1, 2500)];
  const Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), col = new THREE.Color();
  let solid = [];
  function rebuild(keys) {
    solid = [];
    for (const im of [...big, ...small]) im.count = 0;
    for (const k of keys)
      for (const r of sectorRocks(k)) {
        const p0 = r.p0 ||= worldAt(r.d, 0);
        if (!r.big && toLocal(p0).setY(0).length() > 85) continue;
        const im = (r.big ? big : small)[r.shape];
        if (im.count >= im.instanceMatrix.count) continue;
        r.w ||= worldAt(r.d, terrainHeight(...r.d) + r.size * 0.18);
        const p = toLocal(r.w);
        q.setFromUnitVectors(Y, toLocalVec(r.d).normalize()).multiply(q2.setFromEuler(e.set((r.rx - 3.14) * 0.12, r.ry, 0)));
        m4.compose(p, q, new THREE.Vector3(r.size * r.sq, r.size, r.size / r.sq));
        im.setMatrixAt(im.count, m4);
        im.setColorAt(im.count++, col.setScalar(r.tone));
        if (r.size > 0.45) solid.push({ x: p.x, z: p.z, r: r.size * 0.95, h: r.size });
      }
    for (const im of [...big, ...small]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  }
  // Empuja hacia fuera a quien choque con una roca grande. Devuelve [dx, dz] o null.
  function push(x, z, alt) {
    for (const s of solid) {
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), m = s.r + 0.3;
      if (d < m && alt < s.h * 0.8) { const k = d > 0.01 ? (m - d) / d : 0; return k ? [dx * k, dz * k] : [m, 0]; }
    }
    return null;
  }
  return { rebuild, push };
}
