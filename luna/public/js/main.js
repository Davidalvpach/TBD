import * as THREE from 'three';
import {
  R, N, SURFACE_M2, CELL_AREA, GRAVITY, frame, normalize, offsetDir, terrainHeight,
  dirToCell, dirToCellF, sectorKey, SECTOR, cellBit, b64ToBytes,
  surfaceDist, latLonToDir, dirToLatLon, sunDir,
} from '../shared/moon.js';
import { TOOL_ORDER } from '../shared/game-core.js';
import { buildIndex } from './terrain-build.js';
import { connect } from './net.js';
import { makeAstronaut, setAvatarTool, setSuit, animateAvatar } from './astronaut.js';
import { vmScene, vmCamera, setViewTool, setViewSuit, updateViewmodel } from './viewmodel.js';
import { cleanArea, dirtyArea, DESTINATIONS, SITES, nearestSite, PROTECT_R, DEBRIS_BY_ID, EMOTES } from '../shared/world.js';
import { createDebris } from './debris.js';
import { createSites } from './sites.js';
import { createMeteors } from './meteors.js';
import { createOrbit } from './orbit.js';
import { statsFor, rankOf, RANKS, SUITS, UPGRADES, upgradeCost } from '../shared/progress.js';
import { createPost } from './post.js';
import { createGround } from './ground.js';
import { createRocks } from './rocks.js';
import { makeStars, makeSun, makeEarth } from './sky.js';
import { makeHDRI } from './mats.js';
import { installSoftShadows, SHADOW_DEPTH } from './shadows.js';
import { canvasTex } from './util.js';
import { sound } from './audio.js';
import * as hud from './hud.js';

const $ = (id) => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString('es', { maximumFractionDigits: d, minimumFractionDigits: d });

// ---------------- Estado ----------------
const S = {
  net: null, id: 0, tools: {}, packs: {}, me: null, demo: true,
  pos: null, heading: 0, alt: 0, vy: 0,
  yaw: 0, pitch: 0.45, dist: 7, fp: false, fpPitch: 0.2,
  cleaning: true, lastCleanPos: null, lastCleanT: 0, lastSend: 0,
  others: new Map(), stats: null, walked: 0, started: false,
  emote: '', emoteT: 0, orbit: false,
  st: null, fuel: 1, jet: 0, stepAcc: 0, foot: 1, scan: null, scanReady: 0, lean: 0,
};
let token = null;
try { token = localStorage.getItem('luna-token'); } catch {}
const savedName = (() => { try { return localStorage.getItem('luna-name'); } catch { return null; } })();
$('name').value = window.claude?.hot?.data?.name || savedName || `Astronauta-${1000 + Math.floor(Math.random() * 9000)}`;

// ---------------- Three.js ----------------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = installSoftShadows() ? THREE.BasicShadowMap : THREE.PCFShadowMap;
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(60, 1, 0.2, 200000);
const post = createPost(renderer);
// Efectos que se pueden apagar desde la ayuda de la base
const fx = { motion: !matchMedia('(prefers-reduced-motion: reduce)').matches, effects: true };
try { Object.assign(fx, JSON.parse(localStorage.getItem('luna-efectos') || '{}')); } catch {}
let hdri = null;
function updateHDRI() {
  const old = hdri;
  hdri = makeHDRI(renderer, toLocalVec(sunDir()).normalize(), toLocalVec([1, 0, 0]).normalize());
  scene.environment = vmScene.environment = hdri.texture;
  old?.dispose();
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const sun = new THREE.DirectionalLight(0xfff4e4, 4.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 1 + SHADOW_DEPTH;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
const ambient = new THREE.AmbientLight(0xaab4c0, 0.12);
scene.add(sun, sun.target, ambient);
let shadowExt = 0;

// Cielo: sigue a la cámara y gira con el lugar de la Luna donde estás
const sky = new THREE.Group();
scene.add(sky);
const stars = makeStars(90000), sunDisc = makeSun(60000), earth = makeEarth(1500);
sky.add(stars, sunDisc, earth);

// ---------------- Terreno ----------------
const TEX = 512; // metros (y píxeles) del mapa de limpieza alrededor del jugador
const cleanData = new Uint8Array(TEX * TEX);
const cleanTex = new THREE.DataTexture(cleanData, TEX, TEX, THREE.RedFormat, THREE.UnsignedByteType);
cleanTex.magFilter = THREE.LinearFilter;
cleanTex.minFilter = THREE.LinearFilter;
cleanTex.needsUpdate = true;

const ground = createGround(TEX, cleanTex);
const terrainMat = ground.material;
const terrainGeo = new THREE.BufferGeometry();
terrainGeo.setIndex(new THREE.BufferAttribute(buildIndex(), 1));
const terrain = new THREE.Mesh(terrainGeo, terrainMat);
terrain.frustumCulled = false;
terrain.castShadow = terrain.receiveShadow = true;
terrain.visible = false;
scene.add(terrain);

// Origen del render: todo se dibuja relativo a un punto de la Luna cercano
// al jugador, porque los float32 de la GPU no aguantan coordenadas de 1.737 km.
let O = null, OF = null, mapping = null;
const toLocal = (w) => {
  const rx = w[0] - O[0] * R, ry = w[1] - O[1] * R, rz = w[2] - O[2] * R;
  return new THREE.Vector3(rx * OF.e[0] + ry * OF.e[1] + rz * OF.e[2], rx * OF.u[0] + ry * OF.u[1] + rz * OF.u[2], -(rx * OF.n[0] + ry * OF.n[1] + rz * OF.n[2]));
};
const toLocalVec = (v) => new THREE.Vector3(v[0] * OF.e[0] + v[1] * OF.e[1] + v[2] * OF.e[2], v[0] * OF.u[0] + v[1] * OF.u[1] + v[2] * OF.u[2], -(v[0] * OF.n[0] + v[1] * OF.n[1] + v[2] * OF.n[2]));
const worldAt = (d, h) => [d[0] * (R + h), d[1] * (R + h), d[2] * (R + h)];

let worker = null, building = false, buildId = 0, buildOrigin = null;
try {
  worker = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (e) => applyTerrain(e.data);
  worker.onerror = () => { worker = null; building = false; };
} catch { worker = null; }

async function requestTerrain(origin) {
  building = true;
  buildOrigin = origin;
  if (worker) worker.postMessage({ type: 'terrain', origin, id: ++buildId });
  else {
    const m = await import('./terrain-build.js');
    applyTerrain({ origin, ...m.buildTerrain(origin) });
  }
}

function applyTerrain(d) {
  building = false;
  const jump = !O || surfaceDist(O, d.origin) > 400;
  const mv = O ? toLocal(worldAt(d.origin, 0)) : { x: 0, z: 0 };
  O = d.origin;
  OF = frame(O);
  ground.shift(jump ? 0 : mv.x, jump ? 0 : mv.z, jump);
  stars.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(toLocalVec([1, 0, 0]), toLocalVec([0, 1, 0]), toLocalVec([0, 0, 1])));
  earth.quaternion.copy(stars.quaternion);
  hud.clearScan(); S.scan = null;
  post.cut();
  if (jump) updateHDRI();
  terrainGeo.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  terrainGeo.setAttribute('normal', new THREE.BufferAttribute(d.nrm, 3));
  terrainGeo.setAttribute('alb', new THREE.BufferAttribute(d.alb, 1));
  terrain.visible = true;
  dust.clear();
  makeMapping();
  requestSectors();
  refreshTexels(-TEX / 2, -TEX / 2, TEX / 2, TEX / 2);
  debris.rebuild(areaSectors());
  rocks.rebuild(areaSectors(true));
  sites.refresh(S.pos);
  if (!S.started) { $('loading').textContent = 'Lista.'; }
}

// ---------------- Mapa de limpieza ----------------
const sectors = new Map();
const loaded = new Set(), pending = new Set();

// Cerca del jugador, la cuadrícula de la Luna es casi plana: se convierte con
// una transformación afín (rápida) y solo en los bordes de las caras se calcula exacto.
function makeMapping() {
  const c0 = dirToCellF(...O);
  const pe = dirToCellF(O[0] * R + OF.e[0], O[1] * R + OF.e[1], O[2] * R + OF.e[2], c0[0]);
  const pz = dirToCellF(O[0] * R - OF.n[0], O[1] * R - OF.n[1], O[2] * R - OF.n[2], c0[0]);
  mapping = { f: c0[0], i0: c0[1], j0: c0[2], dix: pe[1] - c0[1], djx: pe[2] - c0[2], diz: pz[1] - c0[1], djz: pz[2] - c0[2] };
}
function cellAtLocal(x, z) {
  const m = mapping;
  const i = m.i0 + m.dix * x + m.diz * z, j = m.j0 + m.djx * x + m.djz * z;
  if (i >= 0 && i < N && j >= 0 && j < N) return [m.f, Math.floor(i), Math.floor(j)];
  return dirToCell(O[0] * R + OF.e[0] * x - OF.n[0] * z, O[1] * R + OF.e[1] * x - OF.n[1] * z, O[2] * R + OF.e[2] * x - OF.n[2] * z);
}
function refreshTexels(x0, z0, x1, z1) {
  if (!mapping) return;
  const tx0 = Math.max(0, Math.floor(x0 + TEX / 2)), tx1 = Math.min(TEX - 1, Math.ceil(x1 + TEX / 2));
  const tz0 = Math.max(0, Math.floor(z0 + TEX / 2)), tz1 = Math.min(TEX - 1, Math.ceil(z1 + TEX / 2));
  let lastK = -1, sec = null;
  for (let tz = tz0; tz <= tz1; tz++)
    for (let tx = tx0; tx <= tx1; tx++) {
      const [f, i, j] = cellAtLocal(tx + 0.5 - TEX / 2, tz + 0.5 - TEX / 2);
      const k = sectorKey(f, Math.floor(i / SECTOR), Math.floor(j / SECTOR));
      if (k !== lastK) { lastK = k; sec = sectors.get(k); }
      let v = 0;
      if (sec) { const b = cellBit(i, j); v = sec[b >> 3] & (1 << (b & 7)) ? 255 : 0; }
      cleanData[tz * TEX + tx] = v;
    }
  cleanTex.needsUpdate = true;
}
// Sectores que cubre el mapa de limpieza alrededor del jugador
function areaSectors(all = false) {
  const out = new Set();
  for (let z = -TEX / 2; z <= TEX / 2; z += 16)
    for (let x = -TEX / 2; x <= TEX / 2; x += 16) {
      const [f, i, j] = cellAtLocal(x, z);
      const k = sectorKey(f, Math.floor(i / SECTOR), Math.floor(j / SECTOR));
      if (all || loaded.has(k)) out.add(k);
    }
  return out;
}
function requestSectors() {
  const want = new Set();
  for (const k of areaSectors(true)) if (!loaded.has(k) && !pending.has(k)) want.add(k);
  const list = [...want];
  for (const k of list) pending.add(k);
  for (let i = 0; i < list.length; i += 200) S.net?.send({ t: 'sectors', k: list.slice(i, i + 200) });
}
let refreshTimer = 0;
function onSectors(list) {
  for (const [k, b] of list) {
    pending.delete(k);
    loaded.add(k);
    if (!b) continue;
    const data = b64ToBytes(b);
    const cur = sectors.get(k);
    if (cur) for (let i = 0; i < cur.length; i++) cur[i] |= data[i];
    else sectors.set(k, data);
  }
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { refreshTexels(-TEX / 2, -TEX / 2, TEX / 2, TEX / 2); debris.rebuild(areaSectors()); }, 120);
}
// Limpia (sin tocar zonas protegidas) y recoge la basura que había.
// "by" es quién limpió: la basura vuela hacia esa persona.
function applyClean(p, r, by = S.id, magnet = 0) {
  const { items } = cleanArea(sectors, p, r, magnet);
  if (!O) return items;
  const l = toLocal(worldAt(p, 0));
  const reach = r + magnet + 1;
  refreshTexels(l.x - reach, l.z - reach, l.x + reach, l.z + reach);
  dust.burst(toLocal(worldAt(p, terrainHeight(...p))), r);
  if (items.length) {
    const av = by === S.id ? me : S.others.get(by)?.av;
    const target = av ? () => av.position.clone().add(new THREE.Vector3(0, 1, 0)) : () => l.clone().add(new THREE.Vector3(0, 3, 0));
    debris.collect(items, target);
  }
  return items;
}
// Lo que recogiste, con el valor que confirmó el servidor (ya con el combo)
function announceGain(m) {
  const best = m.items.map((i) => DEBRIS_BY_ID[i]).reduce((a, b) => (b.value > a.value ? b : a));
  sound.pickup(best.value, m.combo);
  hud.hitCombo(m.combo, m.mult);
  toast(m.items.length === 1 ? `+${fmt(m.v)} · ${best.name}` : `+${fmt(m.v)} · ${best.name} y ${m.items.length - 1} más`, 'gain');
}

// ---------------- Polvo ----------------
const dust = (() => {
  const n = 600, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), life = new Float32Array(n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const puff = canvasTex(64, 64, (x, w) => {
    const gr = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, w, w);
  });
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd3da, size: 0.12, map: puff, transparent: true, opacity: 0.5, depthWrite: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  let next = 0;
  const hide = (i) => { pos[i * 3 + 1] = -1e6; life[i] = 0; };
  for (let i = 0; i < n; i++) hide(i);
  return {
    clear() { for (let i = 0; i < n; i++) hide(i); g.attributes.position.needsUpdate = true; },
    burst(c, r) {
      const k = Math.min(40, 6 + r * 2);
      pts.material.size = Math.min(1.2, 0.1 + r * 0.02);
      for (let m = 0; m < k; m++) {
        const i = next++ % n, a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r;
        pos[i * 3] = c.x + Math.cos(a) * d; pos[i * 3 + 1] = c.y + 0.1; pos[i * 3 + 2] = c.z + Math.sin(a) * d;
        vel[i * 3] = (Math.random() - 0.5) * 0.8; vel[i * 3 + 1] = 0.5 + Math.random() * 1.5; vel[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
        life[i] = 1 + Math.random();
      }
    },
    // bocanada corta: pasos, saltos y propulsor
    puff(c, k, v) {
      for (let m = 0; m < k; m++) {
        const i = next++ % n, a = Math.random() * 6.283;
        pos[i * 3] = c.x + Math.cos(a) * 0.1; pos[i * 3 + 1] = c.y + 0.05; pos[i * 3 + 2] = c.z + Math.sin(a) * 0.1;
        vel[i * 3] = Math.cos(a) * v * Math.random(); vel[i * 3 + 1] = (0.2 + Math.random() * 0.6) * v; vel[i * 3 + 2] = Math.sin(a) * v * Math.random();
        life[i] = 0.5 + Math.random() * 0.8;
      }
    },
    update(dt, up) {
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { hide(i); continue; }
        vel[i * 3] -= up.x * GRAVITY * dt; vel[i * 3 + 1] -= up.y * GRAVITY * dt; vel[i * 3 + 2] -= up.z * GRAVITY * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      g.attributes.position.needsUpdate = true;
    },
  };
})();

// ---------------- Astronautas ----------------
function placeAvatar(av, d, alt, heading) {
  const fr = frame(d);
  const g = terrainHeight(d[0], d[1], d[2]);
  av.position.copy(toLocal(worldAt(d, g + alt)));
  const up = toLocalVec(d).normalize();
  const fw = toLocalVec([fr.n[0] * Math.cos(heading) + fr.e[0] * Math.sin(heading), fr.n[1] * Math.cos(heading) + fr.e[1] * Math.sin(heading), fr.n[2] * Math.cos(heading) + fr.e[2] * Math.sin(heading)]).normalize();
  const x = new THREE.Vector3().crossVectors(up, fw).normalize();
  av.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, fw));
}

const me = makeAstronaut();
scene.add(me);
me.visible = false;

const rocks = createRocks({ scene, toLocal, toLocalVec, worldAt });
const debris = createDebris({ scene, sectors, toLocal, toLocalVec, worldAt });
const sites = createSites({ scene, toLocal, toLocalVec, worldAt });
const meteors = createMeteors({ scene, toLocal, toLocalVec, worldAt });
const orbit = createOrbit({
  renderer, post, labelsEl: $('orbitlabels'),
  onWarp: (place) => { S.net.send({ t: 'warp', place }); setOrbit(false); },
});

function makeLabel(text) {
  const el = document.createElement('div');
  el.className = 'label';
  el.textContent = text;
  $('labels').append(el);
  return el;
}
function syncOthers(list) {
  const seen = new Set();
  for (const [id, x, y, z, h, a, tool, name, emote, suit] of list) {
    seen.add(id);
    let o = S.others.get(id);
    if (!o) {
      o = { av: makeAstronaut(), label: makeLabel(name), pos: [x, y, z], target: [x, y, z], h, a };
      scene.add(o.av);
      S.others.set(id, o);
    }
    o.target = [x, y, z]; o.h = h; o.a = a; o.emote = emote || '';
    if (o.label.textContent !== name) o.label.textContent = name;
    setAvatarTool(o.av, tool);
    setSuit(o.av, suit);
  }
  for (const [id, o] of S.others)
    if (!seen.has(id)) { scene.remove(o.av); o.label.remove(); S.others.delete(id); }
}

// ---------------- Entrada ----------------
const keys = new Set();
const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName);
addEventListener('keydown', (e) => {
  if (typing()) return;
  keys.add(e.code);
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) jump(); }
  if (e.repeat) return;
  if (e.code === 'KeyQ') scan();
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyE') toggleClean();
  if (e.code === 'KeyT') openShop();
  if (e.code === 'KeyV') setView(!S.fp);
  if (e.code === 'KeyG') toggleEmotes();
  if (e.code === 'KeyO') setOrbit(!S.orbit);
  if (/^Digit[1-7]$/.test(e.code)) startEmote(EMOTES[+e.code.slice(5) - 1].id);
  if (e.code === 'Escape') { if (S.orbit) setOrbit(false); closeAll(); $('emotes').hidden = true; }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

let drag = null;
function look(dx, dy, k) {
  S.yaw += dx * k;
  if (S.fp) S.fpPitch = Math.max(-1.35, Math.min(1.35, S.fpPitch + dy * k));
  else S.pitch = Math.max(-0.2, Math.min(1.45, S.pitch + dy * 0.004));
}
const locked = () => document.pointerLockElement === canvas;
canvas.addEventListener('pointerdown', (e) => {
  if (S.orbit) return;
  if (S.fp && e.pointerType === 'mouse' && !locked()) {
    try { const r = canvas.requestPointerLock(); r?.catch?.(() => {}); } catch {}
  }
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
canvas.addEventListener('pointermove', (e) => {
  const clamp = (v) => Math.max(-80, Math.min(80, v));
  if (locked()) return look(clamp(e.movementX), clamp(e.movementY), 0.0025);
  if (!drag || drag.id !== e.pointerId || S.orbit) return;
  look(e.clientX - drag.x, e.clientY - drag.y, 0.005);
  drag.x = e.clientX; drag.y = e.clientY;
});
canvas.addEventListener('pointerup', () => (drag = null));
canvas.addEventListener('wheel', (e) => {
  if (S.orbit) return;
  e.preventDefault();
  if (S.fp) { if (e.deltaY > 0) setView(false); return; }
  if (e.deltaY < 0 && S.dist <= 2.6) return setView(true);
  S.dist = Math.max(2.5, Math.min(400, S.dist * Math.exp(e.deltaY * 0.001)));
}, { passive: false });

// Cambiar entre primera y tercera persona
function setView(fp) {
  S.fp = fp;
  if (fp) { S.fpPitch = 0.25; S.heading = S.yaw; }
  else { S.dist = Math.max(S.dist, toolCamDist(S.me?.tool)); if (locked()) document.exitPointerLock(); }
  me.userData.hips.visible = !fp;
  document.body.classList.toggle('fp', fp);
  $('bview').classList.toggle('on', fp);
}
$('bview').addEventListener('click', () => setView(!S.fp));

// ---------------- Gestos y bailes ----------------
$('emotes').innerHTML = EMOTES.map((e, i) => `<button data-emote="${e.id}"><kbd>${i + 1}</kbd>${e.name}</button>`).join('');
$('emotes').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { startEmote(b.dataset.emote); $('emotes').hidden = true; }
});
function toggleEmotes() { $('emotes').hidden = !$('emotes').hidden; }
$('bemote').addEventListener('click', toggleEmotes);
let fpBeforeEmote = false;
function startEmote(id) {
  if (!S.started || S.orbit) return;
  S.emote = id; S.emoteT = 0;
  // en primera persona no te verías: se cambia a tercera mientras dura
  if (S.fp) { fpBeforeEmote = true; setView(false); S.yaw = S.heading + Math.PI; S.dist = 5; S.pitch = 0.25; }
}
function stopEmote() {
  if (!S.emote) return;
  S.emote = '';
  if (fpBeforeEmote) { fpBeforeEmote = false; setView(true); }
}

// ---------------- Vista orbital ----------------
let orbitPoll = 0;
function setOrbit(on) {
  if (on === S.orbit || (on && !S.pos)) return;
  $('fade').classList.add('on');
  setTimeout(() => {
    S.orbit = on;
    document.body.classList.toggle('orbit', on);
    $('orbitui').hidden = !on;
    if (on) {
      releaseMouse();
      orbit.open(S.pos);
      S.net.send({ t: 'orbit' });
      clearInterval(orbitPoll);
      orbitPoll = setInterval(() => S.net.send({ t: 'orbit' }), 5000);
    } else { orbit.close(); clearInterval(orbitPoll); }
    $('fade').classList.remove('on');
  }, 260);
}
$('borbit').addEventListener('click', () => setOrbit(true));
$('oback').addEventListener('click', () => setOrbit(false));
$('evgo').addEventListener('click', () => S.net.send({ t: 'warp', place: 'event' }));

// Joystick táctil
const joy = { x: 0, y: 0, id: null };
$('joy').addEventListener('pointerdown', (e) => { joy.id = e.pointerId; $('joy').setPointerCapture(e.pointerId); moveJoy(e); });
$('joy').addEventListener('pointermove', (e) => e.pointerId === joy.id && moveJoy(e));
$('joy').addEventListener('pointerup', () => { joy.id = null; joy.x = joy.y = 0; $('knob').style.transform = ''; });
function moveJoy(e) {
  const r = $('joy').getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  joy.x = x; joy.y = y;
  $('knob').style.transform = `translate(${x * 35}px, ${y * 35}px)`;
}
$('bjump').addEventListener('pointerdown', (e) => { $('bjump').setPointerCapture(e.pointerId); keys.add('Space'); jump(); });
for (const ev of ['pointerup', 'pointercancel']) $('bjump').addEventListener(ev, () => keys.delete('Space'));
function jump() {
  if (S.alt > 0.01 || S.orbit || !S.started) return;
  S.vy = 2.6;
  sound.jump();
}

// Escáner: una onda que revela la basura valiosa cercana durante unos segundos
const SCAN_R = 160, SCAN_CD = 12000;
function scan() {
  const now = performance.now();
  if (!S.started || S.orbit || !O || now < S.scanReady) return;
  S.scanReady = now + SCAN_CD;
  const c = toLocal(worldAt(S.pos, terrainHeight(...S.pos)));
  S.scan = { t: 0, d: [...S.pos] };
  const list = debris.valuable(c, SCAN_R, 50).sort((a, b) => b.v - a.v).slice(0, 24);
  hud.showScan(list, c);
  sound.scan();
  if (!list.length) toast('No hay basura valiosa cerca. Prueba en otra zona.');
  $('bscan').disabled = true;
  setTimeout(() => { $('bscan').disabled = false; }, SCAN_CD);
}
$('bscan').addEventListener('click', scan);
$('contracts').addEventListener('click', () => $('contracts').classList.toggle('open'));
// que Espacio salte y no vuelva a pulsar el último botón
$('bar').addEventListener('click', () => document.activeElement?.blur());
function toggleSound() { $('bsound').classList.toggle('on', sound.toggle()); }
$('bsound').classList.toggle('on', sound.on);
$('bsound').addEventListener('click', toggleSound);

function toggleClean() {
  S.cleaning = !S.cleaning;
  $('bclean').classList.toggle('on', S.cleaning);
  sound.click();
}
$('bclean').addEventListener('click', toggleClean);

// ---------------- Interfaz ----------------
function toast(text, cls = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + cls;
  el.textContent = text;
  $('toasts').append(el);
  setTimeout(() => el.remove(), 3300);
}
function closeAll() { for (const m of document.querySelectorAll('.modal.open')) if (m.id !== 'start') m.classList.remove('open'); }
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => $(b.dataset.close).classList.remove('open'));
for (const m of document.querySelectorAll('.modal')) m.addEventListener('click', (e) => { if (e.target === m && m.id !== 'start') m.classList.remove('open'); });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function releaseMouse() { if (document.pointerLockElement) document.exitPointerLock(); }
let tab = 'tools', topList = null;
for (const b of document.querySelectorAll('[data-tab]')) b.addEventListener('click', () => { tab = b.dataset.tab; sound.click(); if (tab === 'top') S.net.send({ t: 'top' }); renderShop(); });
function openShop() { releaseMouse(); S.net?.send({ t: 'top' }); renderShop(); $('shop').classList.add('open'); }
$('bshop').addEventListener('click', openShop);
const RANK_NAME = (i) => RANKS[i][1];
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const HELP = [['WASD o flechas', 'Caminar. Con Mayús corres.'], ['Espacio', 'Saltar. Mantenlo pulsado para volar con el propulsor.'], ['Q', 'Escáner: marca la basura de más valor a 160 m.'],
  ['E', 'Encender o apagar la limpieza.'], ['V', 'Primera o tercera persona.'], ['O', 'Vista orbital, para ver y viajar por toda la Luna.'], ['G o 1 a 7', 'Gestos y bailes.'], ['T', 'Base: herramientas, mejoras, trajes y ranking.'], ['M', 'Sonido.'],
  ['Combo', 'Recoge basura sin parar más de 7 segundos: cada 4 objetos el multiplicador sube, hasta ×3.'], ['Contratos', 'Siempre hay tres. Al cumplir uno llega otro; con ↻ lo cambias.'], ['Rango', 'Todo lo que ganas suma experiencia. Subir de rango desbloquea trajes.']];
function renderShop() {
  if (!S.me) return;
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === tab);
  let rows = [];
  if (tab === 'tools') {
    rows = TOOL_ORDER.map((id) => {
      const t = S.tools[id], st = statsFor(t, S.me.up);
      const owned = S.me.tools.includes(id), cur = S.me.tool === id;
      const btn = cur ? '<button disabled>En uso</button>'
        : owned ? `<button data-equip="${id}">Usar</button>`
        : t.usd ? `<button class="primary" data-pay="${id}">US$ ${t.usd.toFixed(2)}</button>`
        : `<button class="primary" data-buy="${id}" ${S.me.credits < t.price ? 'disabled' : ''}>${fmt(t.price)} créditos</button>`;
      return `<div class="item ${cur ? 'cur' : ''}"><h3>${esc(t.name)}</h3><div class="act">${btn}</div>
        <p>${esc(t.desc)} Contigo: radio ${fmt(st.radius, 1)} m · ${fmt(st.speed, 1)} m/s · hasta ${fmt(2 * st.radius * st.speed)} m²/s</p></div>`;
    });
    for (const [id, p] of Object.entries(S.packs))
      rows.push(`<div class="item"><h3>${esc(p.name)}</h3><div class="act"><button class="primary" data-pay="${id}">US$ ${p.usd.toFixed(2)}</button></div><p>Para comprar herramientas sin esperar.</p></div>`);
  } else if (tab === 'up') {
    rows = Object.entries(UPGRADES).map(([id, u]) => {
      const l = S.me.up[id] || 0, cost = upgradeCost(id, l);
      const btn = l >= u.max ? '<button disabled>Al máximo</button>' : `<button class="primary" data-up="${id}" ${S.me.credits < cost ? 'disabled' : ''}>${fmt(cost)} créditos</button>`;
      return `<div class="item"><h3>${u.name}</h3><div class="act">${btn}</div><p>${u.desc}<span class="lvl">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</span></p></div>`;
    });
  } else if (tab === 'suits') {
    const r = rankOf(S.me.xp).i;
    rows = Object.entries(SUITS).map(([id, u]) => {
      const cur = S.me.suit === id;
      const btn = cur ? '<button disabled>Puesto</button>' : u.rank > r ? '<button disabled>Bloqueado</button>' : `<button data-suit="${id}">Ponérmelo</button>`;
      return `<div class="item ${cur ? 'cur' : ''}"><h3><span class="sw">${u.c.map((c) => `<i style="background:${hex(c)}"></i>`).join('')}</span>${u.name}</h3><div class="act">${btn}</div><p>${u.rank ? `Se desbloquea con el rango ${RANK_NAME(u.rank)}.` : 'El traje de toda la cuadrilla.'}</p></div>`;
    });
  } else if (tab === 'top') {
    rows = !topList ? ['<p class="muted">Cargando…</p>'] : topList.length ? topList.map(([n, c, r], i) => `<div class="rowtop ${n === S.me.name ? 'mine' : ''}"><b>${i + 1}</b><span>${esc(n)} <small class="muted">${esc(r)}</small></span><span>${fmt(c * CELL_AREA)} m²</span></div>`) : ['<p class="muted">Nadie ha limpiado todavía.</p>'];
  } else rows = [`<dl class="help">${HELP.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`, ...[['motion', 'Desenfoque de movimiento', 'La imagen se difumina al girar rápido. Apágalo si te marea.'], ['effects', 'Luz avanzada', 'Oclusión ambiental y luz en el polvo. Apágala si el juego va lento.']]
    .map(([id, n, d]) => `<div class="item"><h3>${n}</h3><div class="act"><button data-fx="${id}" aria-pressed="${fx[id]}">${fx[id] ? 'Encendido' : 'Apagado'}</button></div><p>${d}</p></div>`)];
  $('items').innerHTML = rows.join('');
}
$('items').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.fx) {
    fx[b.dataset.fx] = !fx[b.dataset.fx];
    try { localStorage.setItem('luna-efectos', JSON.stringify(fx)); } catch {}
    renderShop();
  }
  if (b.dataset.up) S.net.send({ t: 'upgrade', id: b.dataset.up });
  if (b.dataset.suit) S.net.send({ t: 'suit', id: b.dataset.suit });
  if (b.dataset.equip) S.net.send({ t: 'equip', tool: b.dataset.equip });
  if (b.dataset.buy) S.net.send({ t: 'buy', item: b.dataset.buy });
  if (b.dataset.pay) S.net.send({ t: 'checkout', item: b.dataset.pay });
});
let payItem = null;
$('paybtn').addEventListener('click', () => { S.net.send({ t: 'demoPay', item: payItem }); $('pay').classList.remove('open'); });

$('warp').innerHTML = '<option value="">Elige un lugar…</option>'
  + `<optgroup label="Sitios históricos">${DESTINATIONS.filter((d) => d.site).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</optgroup>`
  + `<optgroup label="Lugares naturales">${DESTINATIONS.filter((d) => !d.site).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</optgroup>`
  + '<option value="random">Un lugar al azar</option>';
$('warp').addEventListener('change', (e) => { if (e.target.value) S.net.send({ t: 'warp', place: e.target.value }); e.target.value = ''; e.target.blur(); });

// Minimapa
let baseMap = null;
function drawBaseMap(d) {
  const c = document.createElement('canvas');
  c.width = d.W; c.height = d.H;
  c.getContext('2d').putImageData(new ImageData(d.px, d.W, d.H), 0, 0);
  baseMap = c;
}
function drawMap(t) {
  const c = $('map'), x = c.getContext('2d'), W = c.width, H = c.height;
  x.fillStyle = '#111'; x.fillRect(0, 0, W, H);
  if (baseMap) x.drawImage(baseMap, 0, 0, W, H);
  // noche lunar
  const sd = sunDir(), [slat, slon] = dirToLatLon(sd);
  x.fillStyle = 'rgba(0,0,0,0.55)';
  for (let px = 0; px < W; px += 2) {
    const lon = (px / W) * 360 - 180;
    // latitud del terminador para esta longitud
    const dl = ((lon - slon) * Math.PI) / 180, sl = (slat * Math.PI) / 180;
    const tl = Math.atan(-Math.cos(dl) / Math.tan(sl || 1e-6));
    const ty = H / 2 - (tl / Math.PI) * H;
    if (sl >= 0) x.fillRect(px, ty, 2, H - ty); else x.fillRect(px, 0, 2, ty);
  }
  const toXY = (lat, lon) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
  x.fillStyle = '#f2c14e';
  for (const s of SITES) { const [px, py] = toXY(s.lat, s.lon); x.fillRect(px - 1, py - 1, 2, 2); }
  const ev = meteors.event;
  if (ev) {
    const [la, lo] = dirToLatLon(ev.p), [px, py] = toXY(la, lo);
    x.strokeStyle = '#ff5a1a'; x.lineWidth = 1.5;
    x.beginPath(); x.arc(px, py, 6 + 3 * Math.sin(t * 6), 0, 7); x.stroke();
  }
  for (const [id, lat, lon] of S.stats?.all || []) {
    if (id === S.id) continue;
    const [px, py] = toXY(lat, lon);
    x.fillStyle = '#fff'; x.fillRect(px - 1.5, py - 1.5, 3, 3);
  }
  if (S.pos) {
    const [lat, lon] = dirToLatLon(S.pos), [px, py] = toXY(lat, lon);
    x.strokeStyle = '#ff7a1a'; x.lineWidth = 2;
    x.beginPath(); x.arc(px, py, 4 + 2 * Math.sin(t * 4), 0, 7); x.stroke();
  }
}

function updateHud() {
  const st = S.stats;
  if (st) {
    const m2 = st.cleaned * CELL_AREA, pct = (m2 / SURFACE_M2) * 100;
    $('pct').textContent = m2 < 1e6 ? `${fmt(m2)} m²` : `${fmt(m2 / 1e6, 2)} km²`;
    $('m2').textContent = pct < 1e-9 ? `Faltan ${fmt(SURFACE_M2 / 1e6)} km²` : `${fmt(pct, 9)} % de ${fmt(SURFACE_M2 / 1e6)} km²`;
    $('netmode').textContent = S.net.mode === 'online' ? `En línea · ${st.online} ${st.online === 1 ? 'astronauta' : 'astronautas'}` : 'Sin servidor: juegas solo';
  }
  if (S.me) {
    $('credits').textContent = fmt(S.me.credits);
    const t = S.tools[S.me.tool];
    $('toolname').textContent = t.name;
    hud.renderRank(S.me.xp);
    hud.renderContracts(S.me.contracts, (id) => S.net.send({ t: 'swap', id }));
  }
  if (S.pos) {
    const [lat, lon] = dirToLatLon(S.pos);
    $('coords').textContent = `${fmt(Math.abs(lat), 4)}° ${lat >= 0 ? 'N' : 'S'} · ${fmt(Math.abs(lon), 4)}° ${lon >= 0 ? 'E' : 'O'}`;
    let best = null;
    for (const p of DESTINATIONS) { const d = surfaceDist(S.pos, latLonToDir(p.lat, p.lon)); if (!best || d < best.d) best = { d, p }; }
    $('near').textContent = best.d < 1000 ? `A ${fmt(best.d)} m de ${best.p.name}` : `A ${fmt(best.d / 1000)} km de ${best.p.name}`;
    // ficha del sitio histórico cercano
    const ns = nearestSite(S.pos, 160);
    $('siteinfo').hidden = !ns || S.orbit;
    if (ns && $('sitename').dataset.id !== ns.site.id) {
      $('sitename').dataset.id = ns.site.id;
      $('sitename').textContent = `${ns.site.name} · ${ns.site.year}`;
      $('sitefact').textContent = ns.site.fact;
    }
  }
  // lluvia de meteoritos
  const ev = meteors.event;
  $('eventhud').hidden = !ev || S.orbit;
  if (ev && S.pos) {
    const d = surfaceDist(S.pos, ev.p);
    const left = Math.max(0, Math.round((ev.endAt - performance.now()) / 1000));
    const inside = d < ev.r;
    $('evdist').textContent = inside ? '¡Estás dentro!' : d < 1000 ? `A ${fmt(d)} m` : `A ${fmt(d / 1000, 1)} km`;
    $('evinfo').textContent = `${inside ? 'Limpiar aquí vale el doble. Recoge los fragmentos brillantes.' : 'Dentro del círculo, limpiar vale el doble y caen fragmentos que valen créditos.'} Quedan ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}.`;
    $('evgo').hidden = d < 600;
  }
}

// ---------------- Red ----------------
let lastCredits = null;
function onMsg(m) {
  switch (m.t) {
    case 'welcome':
      S.id = m.id; S.tools = m.tools; S.packs = m.packs; S.me = m.player; S.demo = m.demoPayments; S.stats = m;
      S.pos = m.pos; lastCredits = m.player.credits;
      setEvent(m.event);
      meteors.addFrags(m.frags || []);
      try { localStorage.setItem('luna-token', m.token); } catch {}
      requestTerrain(S.pos);
      me.visible = true;
      S.st = statsFor(S.tools[S.me.tool], S.me.up);
      setSuit(me, S.me.suit); setViewSuit(S.me.suit);
      setAvatarTool(me, S.me.tool);
      setViewTool(S.me.tool);
      S.dist = toolCamDist(S.me.tool);
      break;
    case 'you': {
      const toolChanged = S.me && S.me.tool !== m.tool;
      S.me = m;
      lastCredits = m.credits;
      S.st = statsFor(S.tools[m.tool], m.up);
      setSuit(me, m.suit); setViewSuit(m.suit);
      setAvatarTool(me, m.tool);
      setViewTool(m.tool);
      if (toolChanged) S.dist = toolCamDist(m.tool);
      if ($('shop').classList.contains('open')) renderShop();
      break;
    }
    case 'stats':
      S.stats = m;
      if ((m.event?.id || 0) !== (meteors.event?.id || 0)) setEvent(m.event);
      break;
    case 'players': syncOthers(m.list); break;
    case 'sectors': onSectors(m.list); break;
    case 'clean': applyClean(m.p, m.r, m.by, m.m || 0); break;
    case 'gain': announceGain(m); break;
    case 'bought': sound.buy(); toast(m.text); break;
    case 'contract': sound.contract(); hud.flash('Contrato cumplido', `${m.text} · +${fmt(m.reward)} créditos`); break;
    case 'rank': sound.rank(); hud.flash(m.name, m.suit ? `Subiste de rango. Nuevo traje: ${m.suit}` : 'Subiste de rango', 'rank'); break;
    case 'top': topList = m.list; if (tab === 'top' && $('shop').classList.contains('open')) renderShop(); break;
    case 'event':
      setEvent(m);
      sound.alarm();
      toast('¡Lluvia de meteoritos cerca! Limpiar dentro vale el doble.');
      break;
    case 'eventEnd': setEvent(null); toast('La lluvia de meteoritos terminó.'); break;
    case 'meteor': if (O) { meteors.meteor(m.p, m.ms); sound.whistle(surfaceDist(S.pos, m.p), m.ms / 1000); } break;
    case 'impact': {
      dirtyArea(sectors, m.p, m.r);
      meteors.addFrags(m.frags);
      if (!O) break;
      const l = meteors.impact(m.p, m.r);
      refreshTexels(l.x - m.r - 1, l.z - m.r - 1, l.x + m.r + 1, l.z + m.r + 1);
      debris.rebuild(areaSectors());
      dust.burst(l, m.r * 2);
      ground.scorch(l.x, l.z, m.r);
      sound.impact(surfaceDist(S.pos, m.p));
      const d = S.pos ? surfaceDist(S.pos, m.p) : 1e9;
      if (d < 150) meteors.camShake.v = Math.min(1, meteors.camShake.v + (1 - d / 150) * 0.8);
      break;
    }
    case 'frag': {
      const mine = m.by === S.id;
      const av = mine ? me : S.others.get(m.by)?.av;
      meteors.removeFrag(m.id, av ? () => av.position.clone().add(new THREE.Vector3(0, 1.2, 0)) : null);
      if (mine) sound.frag();
      if (mine) toast(`+${fmt(m.v)} · Fragmento de meteorito`, 'gain');
      break;
    }
    case 'orbit':
      orbit.setBins(m.bins);
      $('obins').textContent = fmt(orbit.bins);
      break;
    case 'correct': S.pos = m.p; break;
    case 'warp': S.pos = m.p; S.alt = 0; S.vy = 0; S.lastCleanPos = null; stopEmote(); sound.warp(); requestTerrain(S.pos); toast('¡Llegaste!'); break;
    case 'notice': sound.radio(); toast(m.text); break;
    case 'checkout':
      if (m.mode === 'stripe' && m.url) location.href = m.url;
      else if (m.mode === 'demo') {
        payItem = m.item;
        $('paywhat').textContent = m.name;
        $('payprice').textContent = `US$ ${m.usd.toFixed(2)}`;
        releaseMouse();
        $('pay').classList.add('open');
      }
      break;
  }
}
function setEvent(e) {
  if (e) e = { ...e, endAt: performance.now() + (e.left ?? 0) };
  meteors.setEvent(e || null);
}
const toolCamDist = (id) => ({ escoba: 7, aspiradora: 8, barredora: 16, dron: 30, laser: 110 })[id] || 8;

// ---------------- Bucle ----------------
let lastT = performance.now(), t = 0;
const focusP = new THREE.Vector3();
function step() {
  const nowT = performance.now();
  const realDt = (nowT - lastT) / 1000, dt = Math.min(0.1, realDt);
  lastT = nowT;
  t += dt;
  requestAnimationFrame(step);
  if (!S.pos || !O) { renderer.clear(); renderer.render(scene, camera); return; }
  if (S.orbit) {
    orbit.render(dt, t, { pos: S.pos, all: S.stats?.all, myId: S.id, event: meteors.event });
    return;
  }

  // Movimiento sobre la esfera
  const fr = frame(S.pos);
  let fwd = 0, side = 0;
  if (S.started && !typing()) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) side += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) side -= 1;
    fwd -= joy.y; side += joy.x;
  }
  const l = Math.hypot(fwd, side);
  let mySpeed = 0;
  if (l > 0.05 || S.vy > 0) stopEmote();
  if (S.emote) {
    S.emoteT += dt;
    const dur = EMOTES.find((e) => e.id === S.emote)?.dur || 0;
    if (dur && S.emoteT > dur) stopEmote();
  }
  if (l > 0.05) {
    if (l > 1) { fwd /= l; side /= l; }
    const sp = S.st.speed * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.6 : 1) * (S.alt > 0.5 ? 1.25 : 1);
    const d = sp * dt;
    const ce = Math.sin(S.yaw), cn = Math.cos(S.yaw);
    const de = (ce * fwd + cn * side) * d, dn = (cn * fwd - ce * side) * d;
    S.pos = offsetDir(S.pos, de, dn, fr);
    if (S.me.tool === 'escoba' || S.me.tool === 'aspiradora') {
      const l0 = toLocal(worldAt(S.pos, 0)), ps = rocks.push(l0.x, l0.z, S.alt);
      if (ps) S.pos = offsetDir(S.pos, ps[0], -ps[1], frame(S.pos));
    }
    S.walked += d;
    mySpeed = d / dt;
    const target = Math.atan2(de, dn);
    let diff = ((target - S.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    S.heading += diff * Math.min(1, dt * 10);
    if (S.fp) S.heading = S.yaw;
  }
  // Salto y propulsor
  const thrust = S.started && !typing() && keys.has('Space') && S.alt > 0.15 && S.fuel > 0;
  S.jet += ((thrust ? 1 : 0) - S.jet) * Math.min(1, dt * 12);
  if (thrust) {
    S.fuel = Math.max(0, S.fuel - dt / S.st.fuel);
    if (S.alt < 30) S.vy = Math.min(5, S.vy + 7.5 * dt); else S.vy = Math.min(0, S.vy);
    if (S.alt < 6 && Math.random() < dt * 40) dust.puff(toLocal(worldAt(S.pos, terrainHeight(...S.pos))), 3, 3);
  }
  me.userData.thrust = thrust;
  if (S.alt > 0 || S.vy > 0) {
    S.vy -= GRAVITY * dt;
    S.alt = Math.max(0, S.alt + S.vy * dt);
    if (S.alt === 0) {
      if (S.vy < -1.5) { sound.land(); dust.puff(toLocal(worldAt(S.pos, terrainHeight(...S.pos))), 24, Math.min(2.5, -S.vy * 0.5)); }
      S.vy = 0;
    }
  } else S.fuel = Math.min(1, S.fuel + dt / 1.6);

  // Nuevo terreno si nos alejamos del origen
  if (!building && surfaceDist(S.pos, O) > 40 && (!buildOrigin || surfaceDist(S.pos, buildOrigin) > 20)) requestTerrain(S.pos);

  // Limpiar
  const tool = S.st;
  const now = performance.now();
  if (S.started && S.cleaning && S.alt < 1.2) {
    const moved = S.lastCleanPos ? surfaceDist(S.pos, S.lastCleanPos) : Infinity;
    if (moved >= Math.max(0.4, tool.radius * 0.45) && now - S.lastCleanT > 70) {
      S.lastCleanPos = S.pos; S.lastCleanT = now;
      applyClean(S.pos, tool.radius, S.id, tool.magnet);
      S.net.send({ t: 'clean', p: S.pos });
    }
  }
  if (now - S.lastSend > 100) {
    S.lastSend = now;
    S.net.send({ t: 'move', p: S.pos, h: S.heading, a: S.alt, e: S.emote });
  }

  // Avatares
  placeAvatar(me, S.pos, S.alt, S.heading);
  leaveTracks(me, S, S.heading, S.me.tool, S.alt, mySpeed * dt, true);
  animateAvatar(me, mySpeed, S.alt, S.cleaning, dt, t, S.emote);
  if (me.userData.toolObj) me.userData.toolObj.visible = !S.fp || me.userData.tool !== 'aspiradora';
  for (const o of S.others.values()) {
    const k = Math.min(1, dt * 8);
    const prev = o.pos;
    o.pos = normalize([o.pos[0] + (o.target[0] - o.pos[0]) * k, o.pos[1] + (o.target[1] - o.pos[1]) * k, o.pos[2] + (o.target[2] - o.pos[2]) * k]);
    placeAvatar(o.av, o.pos, o.a, o.h);
    o.av.userData.thrust = o.a > 1.6;
    leaveTracks(o.av, o, o.h, o.av.userData.tool, o.a, surfaceDist(prev, o.pos), false);
    animateAvatar(o.av, dt > 0 ? surfaceDist(prev, o.pos) / dt : 0, o.a, true, dt, t, o.emote);
  }

  // Cámara
  const gh = terrainHeight(S.pos[0], S.pos[1], S.pos[2]);
  const ce = Math.sin(S.yaw), cn = Math.cos(S.yaw);
  const fwdW = [0, 1, 2].map((i) => fr.n[i] * cn + fr.e[i] * ce);
  let camL;
  camera.up.copy(toLocalVec(fr.u));
  if (S.fp) {
    // primera persona: los ojos dentro del casco
    const eyeH = me.userData.hips.position.y + 0.9;
    const eye = worldAt(S.pos, gh + S.alt + eyeH);
    const cp = Math.cos(S.fpPitch), sp = Math.sin(S.fpPitch);
    camL = toLocal(eye);
    camera.position.copy(camL);
    camera.lookAt(camL.clone().add(toLocalVec([0, 1, 2].map((i) => fwdW[i] * cp - fr.u[i] * sp))));
  } else {
    // tercera persona: detrás y por encima
    const pw = worldAt(S.pos, gh + S.alt);
    const cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
    const off = [0, 1, 2].map((i) => (-fwdW[i] * cp + fr.u[i] * sp) * S.dist + fr.u[i] * 1.6);
    let cw = [pw[0] + off[0], pw[1] + off[1], pw[2] + off[2]];
    const cr = Math.hypot(...cw), cd = [cw[0] / cr, cw[1] / cr, cw[2] / cr];
    const minR = R + terrainHeight(cd[0], cd[1], cd[2]) + 0.6;
    if (cr < minR) cw = cw.map((v) => (v * minR) / cr);
    // si una loma tapa al astronauta, la cámara sube lo justo para verlo
    let need = 0;
    for (const f of [0.25, 0.45, 0.65, 0.85]) {
      const q = [0, 1, 2].map((i) => pw[i] + fr.u[i] * 0.5 + (cw[i] - pw[i] - fr.u[i] * 0.5) * f), qr = Math.hypot(...q);
      need = Math.max(need, (R + terrainHeight(q[0] / qr, q[1] / qr, q[2] / qr) + 0.25 - qr) / f);
    }
    S.camUp = (S.camUp || 0) + (need - (S.camUp || 0)) * Math.min(1, dt * 5);
    cw = cw.map((v, i) => v + fr.u[i] * S.camUp);
    camL = toLocal(cw);
    camera.position.copy(camL);
    camera.lookAt(toLocal(worldAt(S.pos, gh + S.alt + 1.4)));
  }
  // temblor por impactos cercanos
  const shake = meteors.camShake.v;
  if (shake > 0) {
    camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake * 0.4, (Math.random() - 0.5) * shake * 0.4, (Math.random() - 0.5) * shake * 0.4));
    camL = camera.position.clone();
  }
  sky.position.copy(camL);

  // Sol y Tierra
  const sd = toLocalVec(sunDir()).normalize();
  const day = THREE.MathUtils.smoothstep(sd.y, -0.02, 0.08);
  sunDisc.position.copy(sd).multiplyScalar(60000);
  sunDisc.visible = sd.y > -0.12;
  earth.position.copy(toLocalVec([1, 0, 0]).normalize().multiplyScalar(50000));
  earth.userData.sun.copy(sd);
  // las sombras cubren lo que se ve alrededor del jugador, según el zoom
  const ext = S.fp ? 34 : Math.min(190, Math.max(34, S.dist * 1.9));
  if (Math.abs(ext - shadowExt) > shadowExt * 0.08) {
    shadowExt = ext;
    const c = sun.shadow.camera;
    c.left = c.bottom = -ext; c.right = c.top = ext;
    c.updateProjectionMatrix();
    sun.shadow.normalBias = ext * 0.0016;
    sun.shadow.radius = 1 / (2 * ext); // un metro, en el mapa de sombras
  }
  const g = toLocal(worldAt(S.pos, gh)), snap = ext / 16;
  sun.target.position.set(Math.round(g.x / snap) * snap, Math.round(g.y / snap) * snap, Math.round(g.z / snap) * snap);
  sun.position.copy(sun.target.position).addScaledVector(sd, 450);
  sun.intensity = 4.2 * day;
  ambient.intensity = 0.1 + 0.16 * (1 - day);
  scene.environmentIntensity = 0.16 + 0.55 * day;
  const U = terrainMat.uniforms;
  ground.follow(g.x, g.z);
  ground.cool(dt);
  U.sunDir.value.copy(sd);
  U.camPos.value.copy(camL);
  U.ringC.value.copy(toLocal(worldAt(S.pos, gh)));
  U.ringR.value = S.cleaning && S.alt < 1.2 ? tool.radius : 0;
  if (S.scan) {
    const q = S.scan;
    q.t += dt;
    U.scanC.value.copy(toLocal(worldAt(q.d, 0)));
    U.scanR.value = Math.min(SCAN_R, q.t * 90);
    U.scanA.value = Math.max(0, 1 - q.t / 2.2);
    hud.placeScan(camera, q.t * 90, me.position);
    if (q.t > 9) { S.scan = null; hud.clearScan(); U.scanA.value = 0; }
  }
  if (S.started) hud.updateCompass(S.pos, S.yaw, { event: meteors.event, others: S.others, contracts: S.me.contracts });
  hud.tickCombo();
  hud.setFuel(S.fuel);
  sound.frame(S.me.tool, S.cleaning && S.alt < 1.2 ? Math.min(1, mySpeed / 3) : 0, S.jet, t);
  U.time.value = t;
  const ns = nearestSite(S.pos, 600);
  U.siteR.value = ns ? PROTECT_R : 0;
  if (ns) U.siteC.value.copy(toLocal(worldAt(ns.site.dir, terrainHeight(...ns.site.dir))));
  const ev = meteors.event;
  const evNear = ev && surfaceDist(S.pos, ev.p) < 3000;
  U.evR.value = evNear ? ev.r : 0;
  if (evNear) U.evC.value.copy(toLocal(worldAt(ev.p, terrainHeight(...ev.p))));
  const upL = toLocalVec(fr.u);
  dust.update(dt, upL);
  debris.update(dt, upL);
  meteors.update(dt, t, camL);
  sites.update(S.pos);
  sites.setDay(day);

  // Etiquetas de nombres
  const v = new THREE.Vector3();
  for (const o of S.others.values()) {
    v.copy(o.av.position).add(toLocalVec(frame(o.pos).u).multiplyScalar(2.5)).project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && o.av.position.distanceTo(camL) < 400;
    o.label.style.display = vis ? '' : 'none';
    if (vis) o.label.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
  }

  if (S.fp) {
    const light = Math.max(0, Math.min(1, sd.y * 4 + 0.2));
    updateViewmodel(dt, t, me.userData.phase, Math.min(1, me.userData.speed / 3), S.cleaning, light, camera.aspect);
  }
  post.render({
    world: () => renderer.render(scene, camera),
    hands: S.fp ? () => renderer.render(vmScene, vmCamera) : null,
    camera, t, dt,
    s: { ...fx, effects: fx.effects && qLevel < 3, sun, sunDir: sd, day, lamp: sites.lamp, floor: g, focus: focusP.copy(me.position).addScaledVector(upL, 1), focusR: { barredora: 3.2, dron: 2.2 }[S.me.tool] || 1.5 },
  });
  autoQuality(realDt);
}

// Pisadas, rodadas, sonido y polvo de los pasos
const footL = new THREE.Vector3();
function leaveTracks(av, o, h, toolId, alt, moved, mine) {
  if (alt > 0.05 || moved <= 0 || moved > 5) return;
  const rover = toolId === 'barredora', gap = rover ? 0.3 : 0.62;
  o.stepAcc = (o.stepAcc || 0) + moved;
  if (o.stepAcc < gap) return;
  o.stepAcc %= gap;
  o.foot = -(o.foot || 1);
  if (rover) {
    for (const x of [-0.75, 0.75]) { footL.set(x, 0, 0).applyQuaternion(av.quaternion).add(av.position); ground.treadmark(footL.x, footL.z, h); }
    return;
  }
  footL.set(o.foot * 0.14, 0, 0.1).applyQuaternion(av.quaternion).add(av.position);
  ground.footprint(footL.x, footL.z, h);
  dust.puff(footL, 2, 0.7);
  if (mine) sound.step();
}

// Si el equipo no da para más, se baja la calidad por pasos
let qT = 0, qN = 0, qLevel = 0;
function autoQuality(dt) {
  if (document.hidden || dt > 3) return;
  qT += dt; qN++;
  if (qT < 2.5 || qN < 4) return;
  const fps = qN / qT;
  qT = qN = 0;
  if (fps > 34 || qLevel >= 3) return;
  qLevel++;
  if (qLevel === 1) { terrainMat.uniforms.octaves.value = 3; renderer.setPixelRatio(1); resize(); }
  if (qLevel === 2) { post.setSamples(0); sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (qLevel === 3) { renderer.setPixelRatio(0.7); resize(); }
}

let hudT = 0;
setInterval(() => { updateHud(); drawMap((hudT += 0.25)); }, 250);

// ---------------- Inicio ----------------
$('startform').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('name').value.trim() || 'Astronauta';
  try { localStorage.setItem('luna-name', name); } catch {}
  sound.init();
  S.net?.send({ t: 'name', name });
  S.started = true;
  $('start').classList.remove('open');
  canvas.focus();
  hud.flash('A limpiar', 'Camina sobre la basura para recogerla. Mantén Espacio para volar y pulsa Q para escanear.');
});
window.claude?.hot?.snapshot?.(() => ({ name: $('name').value }));

(async () => {
  S.net = await connect(onMsg);
  $('dot').className = S.net.mode === 'online' ? 'on' : 'off';
  S.net.onClose(() => { $('dot').className = 'off'; $('netmode').textContent = 'Desconectado. Recarga la página.'; });
  S.net.send({ t: 'hello', token, name: $('name').value });
  // el mapa va en su propio hilo: tarda unos segundos y no debe frenar el terreno
  if (worker) {
    const w = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = (e) => { drawBaseMap(e.data); orbit.setMap(e.data); w.terminate(); };
    w.postMessage({ type: 'map', W: 1024, H: 512, minScale: 6000 });
  } else import('./terrain-build.js').then((m) => { const d = m.buildMap(512, 256, 12000); drawBaseMap(d); orbit.setMap(d); });
  if (new URLSearchParams(location.search).get('pago') === 'ok') toast('Pago recibido. Tu compra llegará en unos segundos.');
  step();
})();
