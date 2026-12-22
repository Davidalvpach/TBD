// Contenido del mundo, igual en el servidor y en el navegador: sitios históricos
// reales, basura generada por fórmula, gestos, y la forma de limpiar o ensuciar
// respetando las zonas protegidas.
import {
  R, N, SECTOR, decodeKey, cellToDir, cellBit, cellSectorKey, cleanDisc, setCell, clearCell,
  frame, latLonToDir, chordDist, dirToCell, offsetDir, PLACES,
} from './moon.js';

// ---------- Sitios históricos (coordenadas reales) ----------
// Zona protegida inspirada en las recomendaciones de la NASA (2011) para los
// sitios Apolo: no se limpia ni se pisa cerca de lo que dejaron las misiones.
export const PROTECT_R = 75;
export const VISIT_R = 110;
export const SITE_BONUS = 1000;

export const SITES = [
  { id: 'apolo11', kind: 'apollo', flagDown: true, name: 'Apolo 11', year: 1969, lat: 0.67408, lon: 23.47297,
    fact: 'El primer alunizaje tripulado. Neil Armstrong y Buzz Aldrin pasaron unas dos horas y media fuera del módulo. Al despegar, el chorro del motor tumbó la bandera.' },
  { id: 'apolo12', kind: 'apollo', name: 'Apolo 12', year: 1969, lat: -3.01239, lon: -23.42157,
    fact: 'Alunizaron a menos de 200 m de la sonda Surveyor 3, que había llegado dos años antes, y se llevaron piezas de ella a la Tierra.' },
  { id: 'apolo14', kind: 'apollo', name: 'Apolo 14', year: 1971, lat: -3.6453, lon: -17.47136,
    fact: 'Alan Shepard golpeó dos pelotas de golf con un palo improvisado. Siguen por aquí.' },
  { id: 'apolo15', kind: 'apollo', rover: true, name: 'Apolo 15', year: 1971, lat: 26.13222, lon: 3.63386,
    fact: 'La primera misión con el vehículo lunar. Dejaron una pequeña escultura, el Astronauta caído, en memoria de quienes murieron en la carrera espacial.' },
  { id: 'apolo16', kind: 'apollo', rover: true, name: 'Apolo 16', year: 1972, lat: -8.97301, lon: 15.50019,
    fact: 'Charlie Duke dejó en el suelo una foto de su familia, envuelta en plástico.' },
  { id: 'apolo17', kind: 'apollo', rover: true, name: 'Apolo 17', year: 1972, lat: 20.1908, lon: 30.77168,
    fact: 'La última vez que alguien caminó en la Luna. Gene Cernan y Harrison Schmitt pasaron más de 22 horas fuera del módulo.' },
  { id: 'lunojod1', kind: 'lunokhod', name: 'Lunojod 1', year: 1970, lat: 38.2378, lon: -35.0017,
    fact: 'El primer vehículo robótico en recorrer otro mundo. La Unión Soviética lo manejó desde la Tierra durante casi 11 meses.' },
  { id: 'change3', kind: 'change', name: "Chang'e 3 y Yutu", year: 2013, lat: 44.1214, lon: -19.5116,
    fact: 'El primer alunizaje suave en 37 años. Su rover se llama Yutu, el Conejo de Jade de la leyenda china.' },
  { id: 'change4', kind: 'change', name: "Chang'e 4 y Yutu-2", year: 2019, lat: -45.4446, lon: 177.5991,
    fact: 'La primera nave en posarse en la cara oculta de la Luna, dentro del cráter Von Kármán.' },
  { id: 'chandrayaan3', kind: 'vikram', name: 'Chandrayaan-3', year: 2023, lat: -69.373, lon: 32.319,
    fact: 'India fue el primer país en alunizar tan cerca del polo sur, con el módulo Vikram y el rover Pragyan.' },
];
for (const s of SITES) s.dir = latLonToDir(s.lat, s.lon);

// Todos los destinos para viajar: sitios históricos y lugares naturales
export const DESTINATIONS = [
  ...SITES.map((s) => ({ id: s.id, name: `${s.name} (${s.year})`, lat: s.lat, lon: s.lon, site: true })),
  ...PLACES.filter((p) => !p.id.startsWith('apolo')).map((p) => ({ ...p, site: false })),
];

export function nearestSite(p, maxDist = Infinity) {
  let best = null, bd = maxDist;
  for (const s of SITES) {
    const d = chordDist(p, s.dir);
    if (d < bd) { bd = d; best = s; }
  }
  return best ? { site: best, dist: bd } : null;
}
export const isProtected = (p) => !!nearestSite(p, PROTECT_R);

// Zonas protegidas cerca de p, en el plano tangente de p (para cleanDisc)
function skipZones(p, r, fr) {
  const out = [];
  for (const s of SITES) {
    if (chordDist(p, s.dir) > r + PROTECT_R + 5) continue;
    const rel = [(s.dir[0] - p[0]) * R, (s.dir[1] - p[1]) * R, (s.dir[2] - p[2]) * R];
    out.push([
      rel[0] * fr.e[0] + rel[1] * fr.e[1] + rel[2] * fr.e[2],
      rel[0] * fr.n[0] + rel[1] * fr.n[1] + rel[2] * fr.n[2],
      PROTECT_R * PROTECT_R,
    ]);
  }
  return out.length ? out : null;
}

// ---------- Basura ----------
export const DEBRIS = [
  { id: 'lata', name: 'Lata', value: 15, w: 30 },
  { id: 'perno', name: 'Perno', value: 10, w: 22 },
  { id: 'bolsa', name: 'Bolsa de basura', value: 30, w: 16 },
  { id: 'tubo', name: 'Tubo', value: 25, w: 12 },
  { id: 'panel', name: 'Panel solar roto', value: 50, w: 12 },
  { id: 'cohete', name: 'Pieza de cohete', value: 300, w: 5 },
  { id: 'satelite', name: 'Satélite roto', value: 600, w: 3 },
];
export const DEBRIS_BY_ID = Object.fromEntries(DEBRIS.map((d) => [d.id, d]));
const W_TOTAL = DEBRIS.reduce((a, d) => a + d.w, 0);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const debrisCache = new Map();
// La basura de un sector: siempre la misma, sin guardarla en ningún sitio.
// Cada objeto vive en una celda; cuando esa celda se limpia, el objeto se recoge.
export function sectorDebris(k) {
  let items = debrisCache.get(k);
  if (items) return items;
  const [f, si, sj] = decodeKey(k);
  const rnd = rng(Math.imul((k % 4294967296) >>> 0, 0x9e3779b1) ^ Math.floor(k / 4294967296) ^ 0x51ed27);
  const center = cellToDir(f, Math.min(N - 1, si * SECTOR + 32), Math.min(N - 1, sj * SECTOR + 32));
  const near = SITES.filter((s) => chordDist(center, s.dir) < PROTECT_R + 150);
  const n = 14 + Math.floor(rnd() * 16);
  items = [];
  for (let m = 0; m < n; m++) {
    const i = si * SECTOR + Math.floor(rnd() * SECTOR), j = sj * SECTOR + Math.floor(rnd() * SECTOR);
    let w = rnd() * W_TOTAL, type = DEBRIS[0].id;
    for (const d of DEBRIS) { if ((w -= d.w) < 0) { type = d.id; break; } }
    const rot = rnd() * Math.PI * 2, tilt = rnd(), scale = 0.8 + rnd() * 0.5;
    if (i >= N || j >= N) continue;
    if (near.length && near.some((s) => chordDist(cellToDir(f, i, j), s.dir) < PROTECT_R + 15)) continue;
    items.push({ key: k * 64 + m, k, f, i, j, bit: cellBit(i, j), type, rot, tilt, scale });
  }
  if (debrisCache.size > 30000) debrisCache.clear();
  debrisCache.set(k, items);
  return items;
}

// Basura al alcance del imán: limpia la celda de cada objeto
function attract(sectors, p, reach, fr, fresh) {
  let n = 0;
  const keys = new Set();
  const m = Math.ceil(reach / 30);
  for (let a = -m; a <= m; a++)
    for (let b = -m; b <= m; b++) keys.add(cellSectorKey(...dirToCell(...offsetDir(p, (a * reach) / m, (b * reach) / m, fr))));
  for (const k of keys)
    for (const it of sectorDebris(k)) {
      it.dir ||= cellToDir(it.f, it.i, it.j);
      if (chordDist(it.dir, p) > reach) continue;
      if (setCell(sectors, it.f, it.i, it.j)) { n++; fresh.add(k * 4096 + it.bit); }
    }
  return n;
}

// Limpia un disco (sin tocar zonas protegidas). Devuelve cuántas celdas se
// limpiaron y qué basura había en ellas.
// magnet: metros extra de alcance para atraer basura (se limpia solo su celda).
export function cleanArea(sectors, p, r, magnet = 0) {
  const fr = frame(p);
  const fresh = new Set();
  let n = 0;
  cleanDisc(p, r, (f, i, j) => {
    if (setCell(sectors, f, i, j)) {
      n++;
      fresh.add(cellSectorKey(f, i, j) * 4096 + cellBit(i, j));
    }
  }, skipZones(p, r, fr), fr);
  const items = [];
  if (magnet > 0) n += attract(sectors, p, r + magnet, fr, fresh);
  if (n) {
    const touched = new Set();
    for (const v of fresh) touched.add(Math.floor(v / 4096));
    for (const k of touched)
      for (const it of sectorDebris(k)) if (fresh.has(k * 4096 + it.bit)) items.push(it);
  }
  return { n, items };
}

// Ensucia un disco otra vez (meteoritos). Devuelve cuántas celdas se ensuciaron.
export function dirtyArea(sectors, p, r) {
  let n = 0;
  const fr = frame(p);
  cleanDisc(p, r, (f, i, j) => { if (clearCell(sectors, f, i, j)) n++; }, skipZones(p, r, fr), fr);
  return n;
}

// ---------- Gestos ----------
// dur en segundos; 0 = hasta que te muevas
export const EMOTES = [
  { id: 'saludar', name: 'Saludar', dur: 3 },
  { id: 'aplaudir', name: 'Aplaudir', dur: 3 },
  { id: 'senalar', name: 'Señalar', dur: 2.5 },
  { id: 'robot', name: 'Baile robot', dur: 0 },
  { id: 'moonwalk', name: 'Paso lunar', dur: 0 },
  { id: 'giro', name: 'Giro con escoba', dur: 3 },
  { id: 'sentarse', name: 'Sentarse', dur: 0 },
];
export const EMOTE_IDS = new Set(EMOTES.map((e) => e.id));

// Rejilla de 1° x 1° para la vista orbital
export const BIN_W = 360, BIN_H = 180;
export function binOf(lat, lon) {
  const x = Math.min(BIN_W - 1, Math.floor(lon + 180)), y = Math.min(BIN_H - 1, Math.floor(90 - lat));
  return y * BIN_W + x;
}
