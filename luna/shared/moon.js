// Matemática de la Luna a escala real. Lo usan el servidor (Node) y el navegador.
//
// - La Luna es una esfera de radio real (1.737,4 km).
// - La superficie se divide con un "cubo esférico": 6 caras, cada una con una
//   cuadrícula de N x N celdas de ~1 m. En total unos 45 billones de celdas.
// - Las celdas se agrupan en sectores de 64 x 64. Solo se guardan los sectores
//   que alguien ha limpiado (un bit por celda: 512 bytes por sector).
// - El relieve se genera con una fórmula determinista: todos ven la misma Luna
//   sin tener que guardarla.

export const R = 1737400; // radio lunar en metros
export const N = Math.round((R * Math.PI) / 2); // celdas por lado de cara (~1 m)
export const SECTOR = 64; // celdas por lado de sector
export const SPF = Math.ceil(N / SECTOR); // sectores por lado de cara
export const SECTOR_BYTES = (SECTOR * SECTOR) / 8;
export const TOTAL_CELLS = 6 * N * N;
export const SURFACE_M2 = 4 * Math.PI * R * R;
export const CELL_AREA = SURFACE_M2 / TOTAL_CELLS; // m² medios por celda
export const GRAVITY = 1.62; // m/s²

const QP = Math.PI / 2;

// Caras del cubo: normal, eje u, eje v
const FACES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];

const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;

export function faceOf(x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
  if (ax >= ay && ax >= az) return x >= 0 ? 0 : 1;
  if (ay >= az) return y >= 0 ? 2 : 3;
  return z >= 0 ? 4 : 5;
}

// Dirección (no hace falta normalizar) -> celda continua [f, i, j] (sin redondear)
export function dirToCellF(x, y, z, f = faceOf(x, y, z)) {
  const F = FACES[f];
  const dn = dot(F.n, x, y, z);
  const a = dot(F.u, x, y, z) / dn;
  const b = dot(F.v, x, y, z) / dn;
  return [f, (Math.atan(a) / QP + 0.5) * N, (Math.atan(b) / QP + 0.5) * N];
}

const clampCell = (v) => (v < 0 ? 0 : v >= N ? N - 1 : v);

export function dirToCell(x, y, z) {
  const c = dirToCellF(x, y, z);
  return [c[0], clampCell(Math.floor(c[1])), clampCell(Math.floor(c[2]))];
}

export function cellToDir(f, i, j) {
  const F = FACES[f];
  const a = Math.tan(((i + 0.5) / N - 0.5) * QP);
  const b = Math.tan(((j + 0.5) / N - 0.5) * QP);
  return normalize([
    F.n[0] + a * F.u[0] + b * F.v[0],
    F.n[1] + a * F.u[1] + b * F.v[1],
    F.n[2] + a * F.u[2] + b * F.v[2],
  ]);
}

// ---------- Sectores ----------
export const sectorKey = (f, si, sj) => (f * SPF + sj) * SPF + si;
export function decodeKey(k) {
  const si = k % SPF;
  const r = (k - si) / SPF;
  const sj = r % SPF;
  return [(r - sj) / SPF, si, sj];
}
export const cellSectorKey = (f, i, j) => sectorKey(f, Math.floor(i / SECTOR), Math.floor(j / SECTOR));
export function cellBit(i, j) {
  return (j % SECTOR) * SECTOR + (i % SECTOR);
}

// Mapa de sectores: Map<key, Uint8Array(512)>. Devuelve true si la celda era nueva.
export function setCell(sectors, f, i, j) {
  const k = cellSectorKey(f, i, j);
  let s = sectors.get(k);
  if (!s) sectors.set(k, (s = new Uint8Array(SECTOR_BYTES)));
  const b = cellBit(i, j);
  const m = 1 << (b & 7);
  if (s[b >> 3] & m) return false;
  s[b >> 3] |= m;
  return true;
}
export function clearCell(sectors, f, i, j) {
  const s = sectors.get(cellSectorKey(f, i, j));
  if (!s) return false;
  const b = cellBit(i, j);
  const m = 1 << (b & 7);
  if (!(s[b >> 3] & m)) return false;
  s[b >> 3] &= ~m;
  return true;
}
export function getCell(sectors, f, i, j) {
  const s = sectors.get(cellSectorKey(f, i, j));
  if (!s) return false;
  const b = cellBit(i, j);
  return (s[b >> 3] & (1 << (b & 7))) !== 0;
}

export function bytesToB64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}
export function b64ToBytes(b64) {
  const s = atob(b64);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}

// ---------- Vectores ----------
export function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Marco local en un punto: este, norte, arriba
export function frame(u) {
  let e = cross([0, 1, 0], u);
  if (Math.hypot(e[0], e[1], e[2]) < 1e-9) e = cross([0, 0, 1], u);
  e = normalize(e);
  const n = cross(u, e);
  return { e, n, u };
}

// Moverse sobre la esfera: desde dir, a metros hacia el este y b hacia el norte
export function offsetDir(u, a, b, fr = frame(u)) {
  return normalize([
    u[0] * R + fr.e[0] * a + fr.n[0] * b,
    u[1] * R + fr.e[1] * a + fr.n[1] * b,
    u[2] * R + fr.e[2] * a + fr.n[2] * b,
  ]);
}

// Distancia sobre la superficie en metros
export function surfaceDist(a, b) {
  const d = Math.min(1, Math.max(-1, vdot(a, b)));
  return Math.acos(d) * R;
}
export function chordDist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * R;
}

// Latitud y longitud en grados (longitud positiva hacia el este; lon 0 mira a la Tierra)
export function latLonToDir(lat, lon) {
  const la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
  return [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)];
}
export function dirToLatLon(d) {
  return [(Math.asin(Math.max(-1, Math.min(1, d[1]))) * 180) / Math.PI, (Math.atan2(-d[2], d[0]) * 180) / Math.PI];
}

// ---------- Limpiar ----------
// Recorre las celdas de un disco de radio r (m) alrededor de dir.
// Muestrea el plano tangente cada 0,5 m, así funciona igual en los bordes de las caras.
// skip: círculos [este, norte, radio²] (en metros, en ese plano) que no se tocan.
export function cleanDisc(u, r, cb, skip = null, fr = frame(u)) {
  const step = 0.5;
  const n = Math.ceil(r / step);
  const r2 = r * r;
  const cx = u[0] * R, cy = u[1] * R, cz = u[2] * R;
  for (let ia = -n; ia <= n; ia++) {
    const a = ia * step;
    for (let ib = -n; ib <= n; ib++) {
      const b = ib * step;
      if (a * a + b * b > r2) continue;
      if (skip && skip.some(([sa, sb, sr2]) => (a - sa) * (a - sa) + (b - sb) * (b - sb) < sr2)) continue;
      const c = dirToCell(
        cx + fr.e[0] * a + fr.n[0] * b,
        cy + fr.e[1] * a + fr.n[1] * b,
        cz + fr.e[2] * a + fr.n[2] * b,
      );
      cb(c[0], c[1], c[2]);
    }
  }
}

// ---------- Relieve ----------
function hash3(i, j, k, s) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b1) ^ Math.imul(s | 0, 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t) => t * t * (3 - 2 * t);

function vnoise(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const tx = fade(x - xi), ty = fade(y - yi), tz = fade(z - zi);
  const c000 = hash3(xi, yi, zi, s), c100 = hash3(xi + 1, yi, zi, s);
  const c010 = hash3(xi, yi + 1, zi, s), c110 = hash3(xi + 1, yi + 1, zi, s);
  const c001 = hash3(xi, yi, zi + 1, s), c101 = hash3(xi + 1, yi, zi + 1, s);
  const c011 = hash3(xi, yi + 1, zi + 1, s), c111 = hash3(xi + 1, yi + 1, zi + 1, s);
  const x00 = c000 + (c100 - c000) * tx, x10 = c010 + (c110 - c010) * tx;
  const x01 = c001 + (c101 - c001) * tx, x11 = c011 + (c111 - c011) * tx;
  const y0 = x00 + (x10 - x00) * ty, y1 = x01 + (x11 - x01) * ty;
  return (y0 + (y1 - y0) * tz) * 2 - 1;
}

// [longitud de onda (m), amplitud (m)]
const OCTAVES = [
  [60000, 1800], [16000, 700], [4000, 200], [1000, 55], [250, 12], [60, 2.5], [15, 0.5], [4, 0.1],
];
// [tamaño de celda (m), probabilidad de cráter]
const CRATERS = [
  [12000, 0.3], [2500, 0.4], [500, 0.45], [100, 0.5], [22, 0.5], [5, 0.55],
];

// Mares lunares: zonas bajas, lisas y oscuras (0 = tierras altas, 1 = mar)
export function mariaMask(x, y, z) {
  const px = x * R, py = y * R, pz = z * R;
  const v = vnoise(px / 400000, py / 400000, pz / 400000, 11) + 0.5 * vnoise(px / 130000, py / 130000, pz / 130000, 12);
  const t = Math.min(1, Math.max(0, (v - 0.05) / 0.35));
  return t * t * (3 - 2 * t);
}

// Altura del terreno en metros sobre el radio medio, para una dirección unitaria.
// minScale: se ignoran detalles más pequeños (para el terreno lejano).
export function terrainHeight(x, y, z, minScale = 0) {
  const px = x * R, py = y * R, pz = z * R;
  const m = mariaMask(x, y, z);
  let h = -900 * m;
  const rough = 1 - 0.65 * m;
  for (let o = 0; o < OCTAVES.length; o++) {
    const [w, amp] = OCTAVES[o];
    if (w < minScale) break;
    h += vnoise(px / w, py / w, pz / w, o) * amp * (o > 1 ? rough : 1);
  }
  for (let s = 0; s < CRATERS.length; s++) {
    const [S, prob] = CRATERS[s];
    if (S * 0.5 < minScale) break;
    const cx = Math.floor(px / S), cy = Math.floor(py / S), cz = Math.floor(pz / S);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const ix = cx + dx, iy = cy + dy, iz = cz + dz;
          // descartar celdas lejos de la superficie
          const mx = (ix + 0.5) * S, my = (iy + 0.5) * S, mz = (iz + 0.5) * S;
          if (Math.abs(Math.hypot(mx, my, mz) - R) > S * 1.2) continue;
          if (hash3(ix, iy, iz, 100 + s) > prob * (s < 2 ? 1 - 0.4 * m : 1)) continue;
          let kx = (ix + hash3(ix, iy, iz, 200 + s)) * S;
          let ky = (iy + hash3(ix, iy, iz, 300 + s)) * S;
          let kz = (iz + hash3(ix, iy, iz, 400 + s)) * S;
          const kl = R / Math.hypot(kx, ky, kz);
          kx *= kl; ky *= kl; kz *= kl;
          const rr = S * (0.12 + 0.3 * hash3(ix, iy, iz, 500 + s));
          const d = Math.hypot(px - kx, py - ky, pz - kz) / rr;
          if (d > 1.6) continue;
          const depth = rr * (S > 2000 ? 0.1 : 0.2);
          const bowl = d < 1 ? d * d - 1 : 0;
          const q = (d - 1) / 0.22;
          h += depth * (bowl + 0.22 * Math.exp(-q * q));
        }
  }
  return h;
}

// Lugares reales de la Luna (el relieve es procedural, las coordenadas son reales)
export const PLACES = [
  { id: 'apolo11', name: 'Base Tranquilidad (Apolo 11)', lat: 0.674, lon: 23.473 },
  { id: 'apolo17', name: 'Valle Taurus-Littrow (Apolo 17)', lat: 20.19, lon: 30.77 },
  { id: 'tycho', name: 'Cráter Tycho', lat: -43.31, lon: -11.36 },
  { id: 'copernico', name: 'Cráter Copérnico', lat: 9.62, lon: -20.08 },
  { id: 'polosur', name: 'Polo Sur (Shackleton)', lat: -89.67, lon: 129.78 },
  { id: 'oculta', name: 'Mar de Moscú (cara oculta)', lat: 27.3, lon: 147.9 },
];

// Dirección del Sol: fija, de día en la cara visible y con el Sol a media altura
// en la Base Tranquilidad para que los cráteres hagan sombra. La cara oculta
// queda de noche (se juega con la linterna del casco).
const SUN = latLonToDir(10, 80);
export function sunDir() {
  return SUN;
}
