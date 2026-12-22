// Piezas de la interfaz que cambian a cada momento: brújula, contratos, combo,
// combustible, rango y marcadores del escáner.
import * as THREE from 'three';
import { frame, vdot, surfaceDist } from '../shared/moon.js';
import { SITES, DEBRIS_BY_ID } from '../shared/world.js';
import { rankOf, COMBO_MS } from '../shared/progress.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('es');
const dist = (d) => (d < 1000 ? `${fmt(d)} m` : `${fmt(d / 1000)} km`);

// ---------- Brújula ----------
const SPAN = Math.PI * 0.75; // ángulo que cabe en la cinta
const marks = new Map();
function mark(id, cls, text) {
  let m = marks.get(id);
  if (!m) {
    m = document.createElement('span');
    m.className = 'cm ' + cls;
    m.append(document.createElement('b'), document.createElement('i'));
    $('compass').append(m);
    marks.set(id, m);
  }
  if (m.firstChild.textContent !== text[0]) m.firstChild.textContent = text[0];
  if (m.lastChild.textContent !== text[1]) m.lastChild.textContent = text[1];
  m.seen = true;
  return m;
}
export function updateCompass(pos, yaw, { event, others, contracts }) {
  const fr = frame(pos), half = $('compass').clientWidth / 2;
  for (const m of marks.values()) m.seen = false;
  const put = (m, ang) => {
    const a = Math.atan2(Math.sin(ang - yaw), Math.cos(ang - yaw)), k = a / (SPAN / 2);
    m.style.opacity = Math.abs(k) > 1 ? 0 : Math.min(1, (1 - Math.abs(k)) * 4);
    m.style.transform = `translateX(${(half + k * half).toFixed(1)}px) translateX(-50%)`;
  };
  ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'].forEach((l, i) => put(mark(l, i % 2 ? 'dir half' : 'dir', [l, '']), (i * Math.PI) / 4));
  const to = (id, cls, icon, d) => {
    const v = [0, 1, 2].map((i) => d[i] - pos[i]);
    put(mark(id, cls, [icon, dist(surfaceDist(pos, d))]), Math.atan2(vdot(v, fr.e), vdot(v, fr.n)));
  };
  // el sitio de un contrato manda; si no, el más cercano
  const goal = contracts?.find((k) => k.kind === 'visita');
  const site = SITES.find((s) => s.id === goal?.site) || SITES.reduce((a, b) => (surfaceDist(pos, a.dir) < surfaceDist(pos, b.dir) ? a : b));
  to('site', goal ? 'site goal' : 'site', site.name, site.dir);
  if (event) to('event', 'event', 'Meteoritos', event.p);
  for (const [id, o] of others) if (surfaceDist(pos, o.pos) < 3000) to('p' + id, 'player', o.label.textContent, o.pos);
  for (const [id, m] of marks) if (!m.seen) { m.remove(); marks.delete(id); }
}

// ---------- Contratos ----------
let lastC = '';
export function renderContracts(list, onSwap) {
  const key = JSON.stringify(list);
  if (key === lastC) return;
  lastC = key;
  const box = $('clist');
  while (box.children.length > list.length) box.lastChild.remove();
  list.forEach((k, i) => {
    let el = box.children[i];
    if (!el || el.dataset.id !== String(k.id)) {
      const n = document.createElement('li');
      n.dataset.id = k.id;
      n.innerHTML = '<p class="ct"></p><button class="swap" title="Cambiar este contrato" aria-label="Cambiar este contrato">↻</button><div class="pb"><i></i></div><p class="cn"></p>';
      n.querySelector('.ct').textContent = k.text;
      n.querySelector('.swap').addEventListener('click', () => onSwap(k.id));
      if (el) el.replaceWith(n); else box.append(n);
      el = n;
    }
    el.querySelector('.pb i').style.width = `${(k.n / k.goal) * 100}%`;
    el.querySelector('.cn').textContent = k.kind === 'visita' ? `+${fmt(k.reward)} créditos` : `${fmt(k.n)} / ${fmt(k.goal)} · +${fmt(k.reward)} créditos`;
  });
}

export function renderRank(xp) {
  const r = rankOf(xp);
  $('rankname').textContent = r.name;
  $('xpbar').style.width = `${r.frac * 100}%`;
  $('xptext').textContent = r.next ? `${fmt(xp)} / ${fmt(r.next)} XP` : `${fmt(xp)} XP`;
}

// ---------- Combo ----------
let comboAt = -1e9, comboN = 0;
export function hitCombo(n, mult) {
  comboN = n; comboAt = performance.now();
  $('cmult').textContent = `×${mult.toLocaleString('es')}`;
  $('ccount').textContent = `${n} seguidos`;
  const c = $('combo');
  c.classList.toggle('show', n > 1);
  c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
}
export function tickCombo() {
  if (!comboN) return;
  const k = 1 - (performance.now() - comboAt) / COMBO_MS;
  $('cbar').style.transform = `scaleX(${Math.max(0, k)})`;
  if (k <= 0) { comboN = 0; $('combo').classList.remove('show'); }
}
export function setFuel(k) {
  $('fuel').classList.toggle('show', k < 0.995);
  $('fuelbar').style.transform = `scaleX(${k})`;
  $('fuel').classList.toggle('low', k < 0.25);
}

// ---------- Escáner ----------
const v = new THREE.Vector3();
let tags = [];
export function showScan(items, me) {
  clearScan();
  tags = items.map((it) => {
    const el = document.createElement('div');
    el.className = 'tag' + (it.v >= 250 ? ' rare' : '');
    el.innerHTML = '<b></b><span></span>';
    el.firstChild.textContent = DEBRIS_BY_ID[it.type].name;
    el.lastChild.textContent = `+${it.v} · ${fmt(it.p.distanceTo(me))} m`;
    $('labels').append(el);
    return { el, p: it.p };
  });
}
export function clearScan() { for (const t of tags) t.el.remove(); tags = []; }
export function placeScan(camera, waveR, me) {
  for (const t of tags) {
    v.copy(t.p); v.y += 1; v.project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && t.p.distanceTo(me) < waveR;
    t.el.style.display = vis ? '' : 'none';
    if (vis) t.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
  }
}
export function flash(title, sub, cls = '') {
  const el = document.createElement('div');
  el.className = 'banner ' + cls;
  el.innerHTML = '<b></b><span></span>';
  el.firstChild.textContent = title; el.lastChild.textContent = sub;
  $('banners').append(el);
  setTimeout(() => el.remove(), 4200);
}
