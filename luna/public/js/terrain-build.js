// Construye la malla de terreno alrededor de un punto de la Luna.
// Es una malla polar: anillos muy juntos cerca del jugador (35 cm) y cada vez
// más separados hasta 40 km, así se ve el horizonte curvo real sin millones de vértices.
import { mariaMask, R, frame, normalize, terrainHeight, albedo, latLonToDir } from '../shared/moon.js';

export const SEG = 256;
export const RINGS = 200;
const FIRST = 0.35;
const FAR = 40000;

let q = 1.0001;
{
  let lo = 1.0001, hi = 1.5;
  for (let it = 0; it < 60; it++) {
    q = (lo + hi) / 2;
    const c = FIRST / (q - 1);
    if (c * (q ** RINGS - 1) > FAR) hi = q; else lo = q;
  }
}
const C = FIRST / (q - 1);
export const RADII = Array.from({ length: RINGS + 1 }, (_, k) => C * (q ** k - 1));

export function buildIndex() {
  const idx = new Uint32Array(RINGS * SEG * 6);
  let p = 0;
  for (let k = 0; k < RINGS; k++)
    for (let s = 0; s < SEG; s++) {
      const s1 = (s + 1) % SEG;
      const a = k * SEG + s, b = k * SEG + s1, c = (k + 1) * SEG + s, d = (k + 1) * SEG + s1;
      idx[p++] = a; idx[p++] = c; idx[p++] = b;
      idx[p++] = b; idx[p++] = c; idx[p++] = d;
    }
  return idx;
}

let INDEX = null;

export function buildTerrain(o) {
  const fr = frame(o);
  const V = (RINGS + 1) * SEG;
  const pos = new Float32Array(V * 3);
  const alb = new Float32Array(V);
  const ox = o[0] * R, oy = o[1] * R, oz = o[2] * R;
  let v = 0;
  for (let k = 0; k <= RINGS; k++) {
    const r = RADII[k];
    const step = Math.max(k < RINGS ? RADII[k + 1] - r : r - RADII[k - 1], (2 * Math.PI * r) / SEG);
    const minScale = step * 1.5;
    for (let s = 0; s < SEG; s++, v++) {
      const th = (2 * Math.PI * s) / SEG;
      const a = r * Math.cos(th), b = r * Math.sin(th);
      const d = normalize([ox + fr.e[0] * a + fr.n[0] * b, oy + fr.e[1] * a + fr.n[1] * b, oz + fr.e[2] * a + fr.n[2] * b]);
      const m = mariaMask(d[0], d[1], d[2]);
      const h = terrainHeight(d[0], d[1], d[2], minScale, m);
      const rx = d[0] * (R + h) - ox, ry = d[1] * (R + h) - oy, rz = d[2] * (R + h) - oz;
      pos[v * 3] = rx * fr.e[0] + ry * fr.e[1] + rz * fr.e[2];
      pos[v * 3 + 1] = rx * fr.u[0] + ry * fr.u[1] + rz * fr.u[2];
      pos[v * 3 + 2] = -(rx * fr.n[0] + ry * fr.n[1] + rz * fr.n[2]);
      alb[v] = albedo(d[0], d[1], d[2], m);
    }
  }
  // normales por vértice
  INDEX ||= buildIndex();
  const nrm = new Float32Array(V * 3);
  for (let t = 0; t < INDEX.length; t += 3) {
    const ia = INDEX[t] * 3, ib = INDEX[t + 1] * 3, ic = INDEX[t + 2] * 3;
    const ux = pos[ib] - pos[ia], uy = pos[ib + 1] - pos[ia + 1], uz = pos[ib + 2] - pos[ia + 2];
    const wx = pos[ic] - pos[ia], wy = pos[ic + 1] - pos[ia + 1], wz = pos[ic + 2] - pos[ia + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    for (const i of [ia, ib, ic]) { nrm[i] += nx; nrm[i + 1] += ny; nrm[i + 2] += nz; }
  }
  for (let i = 0; i < nrm.length; i += 3) {
    const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
    nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l;
  }
  return { pos, nrm, alb };
}

// Mapa de toda la Luna (proyección equirectangular) para el minimapa
export function buildMap(W = 256, H = 128, minScale = 5000) {
  const hs = new Float32Array(W * H);
  const ms = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const lat = 90 - ((y + 0.5) / H) * 180, lon = ((x + 0.5) / W) * 360 - 180;
      const d = latLonToDir(lat, lon);
      const m = mariaMask(d[0], d[1], d[2]);
      hs[y * W + x] = terrainHeight(d[0], d[1], d[2], minScale, m);
      ms[y * W + x] = albedo(d[0], d[1], d[2], m);
    }
  const px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dx = hs[y * W + ((x + 1) % W)] - hs[i];
      const dy = hs[Math.min(H - 1, y + 1) * W + x] - hs[i];
      const shade = Math.max(-0.25, Math.min(0.25, (dx - dy) / (1500 * (W / 256))));
      const g = Math.max(0, Math.min(1, 0.6 * ms[i] + shade)) * 255;
      px[i * 4] = g; px[i * 4 + 1] = g * 0.98; px[i * 4 + 2] = g * 0.95; px[i * 4 + 3] = 255;
    }
  return { W, H, px };
}
