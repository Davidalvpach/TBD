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

// Ruido de gradiente (Perlin) en 3D, entre -1 y 1 aproximadamente. A diferencia
// del ruido de valor, no deja ver la cuadrícula.
const GRAD = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
const fade5 = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function corner(i, j, k, s, x, y, z) {
  const g = GRAD[(hash3(i, j, k, s) * 12) | 0];
  return g[0] * x + g[1] * y + g[2] * z;
}
function gnoise(x, y, z, s) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const a = x - i, b = y - j, c = z - k, u = fade5(a), v = fade5(b), w = fade5(c);
  const x00 = corner(i, j, k, s, a, b, c), x10 = corner(i, j + 1, k, s, a, b - 1, c);
  const x01 = corner(i, j, k + 1, s, a, b, c - 1), x11 = corner(i, j + 1, k + 1, s, a, b - 1, c - 1);
  const y0 = x00 + (corner(i + 1, j, k, s, a - 1, b, c) - x00) * u, y1 = x10 + (corner(i + 1, j + 1, k, s, a - 1, b - 1, c) - x10) * u;
  const y2 = x01 + (corner(i + 1, j, k + 1, s, a - 1, b, c - 1) - x01) * u, y3 = x11 + (corner(i + 1, j + 1, k + 1, s, a - 1, b - 1, c - 1) - x11) * u;
  const z0 = y0 + (y1 - y0) * v, z1 = y2 + (y3 - y2) * v;
  return (z0 + (z1 - z0) * w) * 1.25;
}
// Suma de octavas (fBm)
function fbm(x, y, z, s, n) {
  let v = 0, a = 0.5;
  for (let o = 0; o < n; o++) { v += gnoise(x, y, z, s + o) * a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
  return v;
}

// [longitud de onda (m), amplitud (m), crestas (0 = lomas suaves, 1 = cordilleras)]
const OCTAVES = [
  [60000, 650, 0.3], [16000, 420, 0.5], [4000, 210, 0.4], [1000, 58, 0.25], [250, 13, 0], [60, 2.8, 0], [15, 0.55, 0], [4, 0.11, 0],
];
// [tamaño de celda (m), probabilidad de cráter, semilla]
const CRATERS = [
  [330000, 0.6, 8], [110000, 0.6, 7], [38000, 0.5, 6], [12000, 0.3, 0], [2500, 0.4, 1], [500, 0.45, 2], [100, 0.5, 3], [22, 0.5, 4], [5, 0.55, 5],
];
// un detalle entra poco a poco al acercarse, sin saltos
const lod = (size, min) => (min <= 0 ? 1 : fade(Math.min(1, Math.max(0, size / min - 1))));

// Mares lunares: zonas bajas, lisas y oscuras (0 = tierras altas, 1 = mar).
// Un ruido deforma las coordenadas de otro para que las costas sean irregulares,
// y hay más mares en la cara visible (+x), como en la Luna real.
export function mariaMask(x, y, z) {
  const a = x * 2.6, b = y * 2.6, c = z * 2.6;
  const wx = fbm(a + 5.2, b, c, 20, 2), wy = fbm(a, b + 9.7, c, 24, 2), wz = fbm(a, b, c + 3.1, 28, 2);
  const v = fbm(a + wx * 1.1, b + wy * 1.1, c + wz * 1.1, 32, 5) + 0.16 * x - 0.05;
  return fade(Math.min(1, Math.max(0, v / 0.2)));
}

// Recorre los cráteres que tocan un punto: cb(distancia en radios, radio, celda, semilla, centro)
function eachCrater(px, py, pz, [S, prob, seed], m, reach, cb) {
  const cx = Math.floor(px / S), cy = Math.floor(py / S), cz = Math.floor(pz / S);
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dz = -1; dz <= 1; dz++) {
        const ix = cx + dx, iy = cy + dy, iz = cz + dz;
        // descartar celdas lejos de la superficie
        const mx = (ix + 0.5) * S, my = (iy + 0.5) * S, mz = (iz + 0.5) * S;
        const far = Math.sqrt(mx * mx + my * my + mz * mz) - R;
        if (far > S * 1.2 || far < -S * 1.2) continue;
        if (hash3(ix, iy, iz, 100 + seed) > prob * (S > 2000 ? 1 - 0.5 * m : 1)) continue;
        let kx = (ix + hash3(ix, iy, iz, 200 + seed)) * S;
        let ky = (iy + hash3(ix, iy, iz, 300 + seed)) * S;
        let kz = (iz + hash3(ix, iy, iz, 400 + seed)) * S;
        const kl = R / Math.sqrt(kx * kx + ky * ky + kz * kz);
        kx *= kl; ky *= kl; kz *= kl;
        const q = hash3(ix, iy, iz, 500 + seed);
        const rr = S * (0.1 + 0.32 * q * q);
        kx = px - kx; ky = py - ky; kz = pz - kz;
        const d = Math.sqrt(kx * kx + ky * ky + kz * kz) / rr;
        if (d < reach) cb(d, rr, hash3(ix, iy, iz, 600 + seed), kx, ky, kz);
      }
}

// Altura del terreno en metros sobre el radio medio, para una dirección unitaria.
// minScale: se ignoran detalles más pequeños (para el terreno lejano).
export function terrainHeight(x, y, z, minScale = 0, m = mariaMask(x, y, z)) {
  const px = x * R, py = y * R, pz = z * R;
  let h = -1100 * m;
  const rough = 1 - 0.7 * m;
  for (let o = 0; o < OCTAVES.length; o++) {
    const [w, amp, ridge] = OCTAVES[o];
    if (w <= minScale) break;
    const v = gnoise(px / w, py / w, pz / w, o);
    const r = (1 - Math.abs(v)) ** 2 * 1.6 - 0.9; // cresta afilada donde el ruido cruza cero
    const k = ridge * (1 - m);
    h += (v + (r - v) * k) * amp * rough * lod(w, minScale);
  }
  for (const C of CRATERS) {
    const S = C[0], fadeIn = lod(S * 0.5, minScale);
    if (!fadeIn) break;
    eachCrater(px, py, pz, C, m, 2, (d0, rr, age, dx, dy, dz) => {
      // borde irregular: el ruido estira o encoge el radio según el lado
      const f = 1.6 / rr;
      const d = d0 * (1 + 0.16 * gnoise(dx * f + age * 90, dy * f, dz * f, 40));
      if (d > 1.7) return;
      const depth = rr * (S > 100000 ? 0.05 : S > 30000 ? 0.07 : S > 2000 ? 0.1 : 0.2) * (0.45 + 0.55 * age); // los viejos, más gastados
      let bowl = d < 1 ? d * d - 1 : 0;
      if (S > 2000 && d < 1) { bowl = Math.max(bowl, -0.72); if (d < 0.22) bowl += 0.3 * fade(1 - d / 0.22); } // fondo plano y pico central
      const q = (d - 1) / (d < 1 ? 0.16 : 0.3);
      h += depth * fadeIn * (bowl + 0.24 * Math.exp(-q * q));
    });
  }
  return h;
}

// Claridad del suelo (1 = normal): mares oscuros, manchas y rayos de los cráteres jóvenes
export function albedo(x, y, z, m = mariaMask(x, y, z)) {
  const px = x * R, py = y * R, pz = z * R;
  let a = 1 - 0.48 * m + 0.22 * fbm(x * 14, y * 14, z * 14, 50, 3);
  eachCrater(px, py, pz, CRATERS[1], 0, 7, (d, rr, age, dx, dy, dz) => {
    if (age < 0.72) return;
    const l = Math.hypot(dx, dy, dz) || 1;
    const ray = Math.max(0, gnoise((dx / l) * 5 + age * 70, (dy / l) * 5, (dz / l) * 5, 60)) ** 1.5 * 2.4 * (0.7 + 0.6 * gnoise(dx / rr * 2, dy / rr * 2, dz / rr * 2, 61));
    a += (d < 1.15 ? 0.3 : 0.55 * ray * (1 - d / 7) ** 1.5);
  });
  return Math.max(0.35, Math.min(1.5, a));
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
