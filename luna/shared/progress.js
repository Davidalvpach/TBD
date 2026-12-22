// Progresión: rangos, trajes, mejoras permanentes, combos y contratos.
// Igual en el servidor (que decide) y en el navegador (que solo lo muestra).
import { SITES, DEBRIS, DEBRIS_BY_ID } from './world.js';

export const RANKS = [
  [0, 'Recluta'], [600, 'Cadete'], [2500, 'Explorador lunar'], [8000, 'Especialista'], [25000, 'Piloto'],
  [80000, 'Oficial'], [250000, 'Comandante'], [900000, 'Capitanía de flota'], [4000000, 'Leyenda lunar'],
];
export function rankOf(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++;
  const next = RANKS[i + 1]?.[0] ?? null;
  return { i, name: RANKS[i][1], from: RANKS[i][0], next, frac: next ? (xp - RANKS[i][0]) / (next - RANKS[i][0]) : 1 };
}

// Trajes: se desbloquean con el rango. [tela, sombra, franja]
export const SUITS = {
  clasico: { name: 'Clásico', rank: 0, c: [0xeeebe4, 0xd6d2c8, 0xff7a1a] },
  rescate: { name: 'Rescate', rank: 1, c: [0xe8622a, 0xc24a1a, 0xf4f1e8] },
  oceano: { name: 'Océano', rank: 2, c: [0x2f6fb3, 0x24568c, 0xffd23f] },
  bosque: { name: 'Invernadero', rank: 3, c: [0x4d8a57, 0x3a6b43, 0xf2efe6] },
  carbon: { name: 'Carbón', rank: 4, c: [0x34383f, 0x25282d, 0x35e0d0] },
  carmin: { name: 'Carmín', rank: 5, c: [0xb3243a, 0x86182a, 0xf2efe6] },
  oro: { name: 'Lámina de oro', rank: 7, c: [0xd8a63a, 0xb0832a, 0x1c1e22], metal: true },
};

// Mejoras permanentes: valen para todas las herramientas
export const UPGRADES = {
  cabezal: { name: 'Cabezal ancho', max: 6, base: 400, k: 2.6, desc: 'Cada nivel: +8 % de radio de limpieza.' },
  botas: { name: 'Servomotores', max: 6, base: 300, k: 2.6, desc: 'Cada nivel: +8 % de velocidad.' },
  iman: { name: 'Imán recolector', max: 6, base: 500, k: 2.6, desc: 'Cada nivel atrae la basura 1 m más lejos.' },
  mochila: { name: 'Propulsor', max: 5, base: 350, k: 2.4, desc: 'Cada nivel: +25 % de combustible para volar.' },
};
export const upgradeCost = (id, lvl) => Math.round((UPGRADES[id].base * UPGRADES[id].k ** lvl) / 50) * 50;

export function statsFor(tool, up = {}) {
  return {
    radius: tool.radius * (1 + 0.08 * (up.cabezal || 0)),
    speed: tool.speed * (1 + 0.08 * (up.botas || 0)),
    magnet: up.iman || 0,
    fuel: 2.2 * (1 + 0.25 * (up.mochila || 0)),
  };
}

// Combo: recoger basura sin parar sube el multiplicador
export const COMBO_MS = 7000;
export const comboMult = (n) => Math.min(3, 1 + Math.floor(n / 4) * 0.25);

// ---------- Contratos ----------
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const nice = (v) => { const p = 10 ** Math.max(1, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
const PLURAL = { lata: 'latas', bolsa: 'bolsas de basura', perno: 'pernos', tubo: 'tubos', panel: 'paneles solares', cohete: 'piezas de cohete', satelite: 'satélites' };

export function firstContracts() {
  return [
    { id: 1, kind: 'area', goal: 60, n: 0, reward: 150, text: 'Limpia 60 m²' },
    { id: 2, kind: 'basura', goal: 4, n: 0, reward: 250, text: 'Recoge 4 objetos de basura' },
    { id: 3, kind: 'visita', site: 'apolo11', goal: 1, n: 0, reward: 300, text: 'Visita el sitio del Apolo 11' },
  ];
}
// st: estadísticas de la herramienta actual; avoid: tipos que ya están activos
export function newContract(id, st, visited, avoid) {
  const rate = 2 * st.radius * st.speed; // m² por segundo
  const pay = (s) => nice(Math.max(250, rate * s));
  const kinds = ['area', 'basura', 'tipo', 'combo', 'frag'];
  const pending = SITES.filter((s) => !visited.includes(s.id));
  if (pending.length) kinds.push('visita');
  const kind = pick(kinds.filter((k) => !avoid.includes(k)));
  if (kind === 'area') { const goal = nice(rate * 45); return { id, kind, goal, n: 0, reward: pay(35), text: `Limpia ${goal.toLocaleString('es')} m²` }; }
  if (kind === 'basura') { const goal = Math.round(8 + Math.min(80, rate / 25)); return { id, kind, goal, n: 0, reward: pay(45), text: `Recoge ${goal} objetos de basura` }; }
  if (kind === 'tipo') {
    const d = pick(DEBRIS);
    const goal = Math.max(1, Math.round((d.w / 5) * (1 + Math.min(4, rate / 200))));
    return { id, kind, type: d.id, goal, n: 0, reward: pay(50) + d.value * goal, text: `Recoge ${goal} ${goal === 1 ? DEBRIS_BY_ID[d.id].name.toLowerCase() : PLURAL[d.id]}` };
  }
  if (kind === 'combo') { const goal = pick([8, 12, 16]); return { id, kind, goal, n: 0, reward: pay(45), text: `Llega a un combo de ${goal}` }; }
  if (kind === 'frag') { const goal = pick([2, 3, 5]); return { id, kind, goal, n: 0, reward: pay(60) + 150 * goal, text: `Recoge ${goal} fragmentos de meteorito` }; }
  const s = pick(pending);
  return { id, kind: 'visita', site: s.id, goal: 1, n: 0, reward: pay(40), text: `Visita ${s.name}` };
}
