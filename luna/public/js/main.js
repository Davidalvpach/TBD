import * as THREE from 'three';
import {
  R, N, SURFACE_M2, CELL_AREA, GRAVITY, frame, normalize, offsetDir, terrainHeight,
  dirToCell, dirToCellF, sectorKey, SECTOR, cellBit, b64ToBytes,
  surfaceDist, latLonToDir, dirToLatLon, sunDir,
} from '../shared/moon.js';
import { TOOL_ORDER } from '../shared/game-core.js';
import { buildIndex } from './terrain-build.js';
import { connect } from './net.js';
import { makeAstronaut, setAvatarTool, animateAvatar } from './astronaut.js';
import { vmScene, vmCamera, setViewTool, updateViewmodel } from './viewmodel.js';
import { cleanArea, dirtyArea, DESTINATIONS, SITES, nearestSite, PROTECT_R, DEBRIS_BY_ID, EMOTES } from '../shared/world.js';
import { createDebris } from './debris.js';
import { createSites } from './sites.js';
import { createMeteors } from './meteors.js';
import { createOrbit } from './orbit.js';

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
};
let token = null;
try { token = localStorage.getItem('luna-token'); } catch {}
const savedName = (() => { try { return localStorage.getItem('luna-name'); } catch { return null; } })();
$('name').value = window.claude?.hot?.data?.name || savedName || `Astronauta-${1000 + Math.floor(Math.random() * 9000)}`;

// ---------------- Three.js ----------------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.autoClear = false;
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(60, 1, 0.2, 200000);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const sun = new THREE.DirectionalLight(0xfff6ea, 2.6);
scene.add(sun, new THREE.AmbientLight(0xaab4c0, 0.9));

// Cielo: estrellas, Sol y Tierra (siguen a la cámara)
const sky = new THREE.Group();
scene.add(sky);
{
  const n = 3000, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = normalize([Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1]);
    p.set([v[0] * 90000, v[1] * 90000, v[2] * 90000], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, depthWrite: false }));
  stars.renderOrder = -2;
  sky.add(stars);
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: canvasTex(128, 128, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, '#fff'); g.addColorStop(0.12, '#fffbe8'); g.addColorStop(0.2, 'rgba(255,240,200,0.35)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  }),
  blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
}));
sunSprite.scale.setScalar(9000);
sunSprite.renderOrder = -1;
sky.add(sunSprite);
const earth = new THREE.Mesh(
  new THREE.SphereGeometry(1000, 48, 32),
  new THREE.MeshLambertMaterial({
    map: canvasTex(512, 256, (x, w, h) => {
      x.fillStyle = '#1d4f91'; x.fillRect(0, 0, w, h);
      let s = 7;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      x.fillStyle = '#5b7f3a';
      for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(rnd() * w, h * 0.2 + rnd() * h * 0.6, 20 + rnd() * 50, 12 + rnd() * 30, rnd() * 3, 0, 7); x.fill(); }
      x.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 60; i++) { x.beginPath(); x.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 40, 3 + rnd() * 8, rnd(), 0, 7); x.fill(); }
      x.fillRect(0, 0, w, 14); x.fillRect(0, h - 14, w, 14);
    }),
    depthWrite: false, depthTest: false,
  }),
);
earth.renderOrder = -1;
sky.add(earth);

// ---------------- Terreno ----------------
const TEX = 512; // metros (y píxeles) del mapa de limpieza alrededor del jugador
const cleanData = new Uint8Array(TEX * TEX);
const cleanTex = new THREE.DataTexture(cleanData, TEX, TEX, THREE.RedFormat, THREE.UnsignedByteType);
cleanTex.magFilter = THREE.LinearFilter;
cleanTex.minFilter = THREE.LinearFilter;
cleanTex.needsUpdate = true;

const terrainMat = new THREE.ShaderMaterial({
  uniforms: {
    cleanTex: { value: cleanTex }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, camPos: { value: new THREE.Vector3() },
    ringC: { value: new THREE.Vector3() }, ringR: { value: 0 }, time: { value: 0 },
    siteC: { value: new THREE.Vector3() }, siteR: { value: 0 }, evC: { value: new THREE.Vector3() }, evR: { value: 0 },
  },
  vertexShader: /* glsl */ `
    attribute float alb;
    varying vec3 vPos; varying vec3 vN; varying float vAlb;
    void main() {
      vPos = position; vN = normal; vAlb = alb;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D cleanTex; uniform vec3 sunDir; uniform vec3 camPos; uniform vec3 ringC; uniform float ringR; uniform float time;
    uniform vec3 siteC; uniform float siteR; uniform vec3 evC; uniform float evR;
    varying vec3 vPos; varying vec3 vN; varying float vAlb;
    void main() {
      vec3 n = normalize(vN);
      vec2 uv = vPos.xz / ${TEX.toFixed(1)} + 0.5;
      float c = 0.0;
      if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) c = smoothstep(0.2, 0.8, texture2D(cleanTex, uv).r);
      vec3 dirty = vec3(0.068, 0.064, 0.06) * vAlb;
      vec3 clean = vec3(0.30, 0.31, 0.34) * (0.8 + 0.2 * vAlb);
      vec3 base = mix(dirty, clean, c);
      vec3 toCam = camPos - vPos; float dist = length(toCam); vec3 v = toCam / dist;
      float sl = max(dot(n, sunDir), 0.0);
      float lamp = max(dot(n, v), 0.0) * clamp(1.0 - dist / 45.0, 0.0, 1.0);
      vec3 col = base * (vec3(1.0, 0.97, 0.92) * sl * 2.2 + vec3(0.018, 0.022, 0.03) + vec3(0.5, 0.48, 0.42) * lamp);
      col += c * pow(max(dot(reflect(-sunDir, n), v), 0.0), 30.0) * 0.35 * sl;
      if (ringR > 0.0) {
        float d = length(vPos.xz - ringC.xz);
        float w = max(0.07, ringR * 0.025);
        float ring = 1.0 - smoothstep(0.0, w, abs(d - ringR));
        col = mix(col, vec3(1.0, 0.36, 0.05), ring * (0.55 + 0.25 * sin(time * 5.0)));
      }
      if (siteR > 0.0) {
        // zona protegida de un sitio histórico: borde dorado y suelo sin tocar
        float d = length(vPos.xz - siteC.xz);
        float edge = 1.0 - smoothstep(0.0, 0.35, abs(d - siteR));
        float dash = step(0.5, fract(atan(vPos.z - siteC.z, vPos.x - siteC.x) * 24.0));
        col = mix(col, vec3(0.95, 0.76, 0.3), edge * (0.35 + 0.4 * dash));
        // reflectores de la zona: luz cálida, se nota sobre todo de noche
        float flood = 1.0 - smoothstep(siteR * 0.5, siteR * 1.5, d);
        col += base * vec3(1.0, 0.94, 0.82) * 1.6 * flood * (1.0 - min(1.0, sl * 3.0));
      }
      if (evR > 0.0) {
        float d = length(vPos.xz - evC.xz);
        float edge = 1.0 - smoothstep(0.0, 1.2, abs(d - evR));
        col = mix(col, vec3(1.0, 0.35, 0.08), edge * (0.5 + 0.3 * sin(time * 4.0)));
        col += vec3(0.025, 0.007, 0.0) * (1.0 - smoothstep(evR - 2.0, evR, d));
      }
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
});
const terrainGeo = new THREE.BufferGeometry();
terrainGeo.setIndex(new THREE.BufferAttribute(buildIndex(), 1));
const terrain = new THREE.Mesh(terrainGeo, terrainMat);
terrain.frustumCulled = false;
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
  worker.onmessage = (e) => (e.data.type === 'terrain' ? applyTerrain(e.data) : e.data.big ? orbit.setMap(e.data) : drawBaseMap(e.data));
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
  O = d.origin;
  OF = frame(O);
  terrainGeo.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  terrainGeo.setAttribute('normal', new THREE.BufferAttribute(d.nrm, 3));
  terrainGeo.setAttribute('alb', new THREE.BufferAttribute(d.alb, 1));
  terrain.visible = true;
  dust.clear();
  makeMapping();
  requestSectors();
  refreshTexels(-TEX / 2, -TEX / 2, TEX / 2, TEX / 2);
  debris.rebuild(areaSectors());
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
function applyClean(p, r, by = S.id) {
  const { items } = cleanArea(sectors, p, r);
  if (!O) return items;
  const l = toLocal(worldAt(p, 0));
  refreshTexels(l.x - r - 1, l.z - r - 1, l.x + r + 1, l.z + r + 1);
  dust.burst(l, r);
  if (items.length) {
    const av = by === S.id ? me : S.others.get(by)?.av;
    const target = av ? () => av.position.clone().add(new THREE.Vector3(0, 1, 0)) : () => l.clone().add(new THREE.Vector3(0, 3, 0));
    debris.collect(items, target);
  }
  return items;
}
// Avisos de lo que recoges (agrupados para no llenar la pantalla)
let pickup = { n: 0, v: 0, best: null, timer: 0 };
function announcePickup(items) {
  for (const it of items) {
    const d = DEBRIS_BY_ID[it.type];
    pickup.n++; pickup.v += d.value;
    if (!pickup.best || d.value > pickup.best.value) pickup.best = d;
  }
  if (!pickup.timer && pickup.n)
    pickup.timer = setTimeout(() => {
      const { n, v, best } = pickup;
      toast(n === 1 ? `+${fmt(v)} · ${best.name}` : `+${fmt(v)} · ${best.name} y ${n - 1} más`, 'gain');
      pickup = { n: 0, v: 0, best: null, timer: 0 };
    }, 350);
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
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd3da, size: 0.12, map: puff, transparent: true, opacity: 0.7, depthWrite: false }));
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

const debris = createDebris({ scene, sectors, toLocal, toLocalVec, worldAt });
const sites = createSites({ scene, toLocal, toLocalVec, worldAt });
const meteors = createMeteors({ scene, toLocal, toLocalVec, worldAt });
const orbit = createOrbit({
  renderer, labelsEl: $('orbitlabels'),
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
  for (const [id, x, y, z, h, a, tool, name, emote] of list) {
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
  if (e.code === 'Space' && S.alt <= 0.01 && !S.orbit) { S.vy = 2.6; e.preventDefault(); }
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
  $('bview').innerHTML = `Vista<span class="long">: ${fp ? '1.ª' : '3.ª'} persona</span>`;
  $('hint').textContent = fp
    ? 'WASD para moverte · clic para mirar con el ratón (Esc lo suelta) · V o rueda para volver · G gestos · O órbita'
    : 'WASD para moverte · arrastra para girar la cámara · rueda para alejarte · V primera persona · G gestos · O órbita';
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
let bigMapAsked = false, orbitPoll = 0;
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
      if (!bigMapAsked) {
        bigMapAsked = true;
        if (worker) worker.postMessage({ type: 'map', W: 1024, H: 512, minScale: 6000, big: true });
        else import('./terrain-build.js').then((m) => orbit.setMap(m.buildMap(1024, 512, 6000)));
      }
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
$('bjump').addEventListener('click', () => { if (S.alt <= 0.01) S.vy = 2.6; });

function toggleClean() {
  S.cleaning = !S.cleaning;
  $('bclean').classList.toggle('on', S.cleaning);
  $('bclean').innerHTML = `Limpiar<span class="long">: ${S.cleaning ? 'sí' : 'no'}</span>`;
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
function openShop() { releaseMouse(); renderShop(); $('shop').classList.add('open'); }
$('bshop').addEventListener('click', openShop);
function renderShop() {
  if (!S.me) return;
  const rows = TOOL_ORDER.map((id) => {
    const t = S.tools[id];
    const owned = S.me.tools.includes(id), cur = S.me.tool === id;
    const area = 2 * t.radius * t.speed;
    const btn = cur ? '<button disabled>En uso</button>'
      : owned ? `<button data-equip="${id}">Usar</button>`
      : t.usd ? `<button class="primary" data-pay="${id}">US$ ${t.usd.toFixed(2)}</button>`
      : `<button class="primary" data-buy="${id}" ${S.me.credits < t.price ? 'disabled' : ''}>${fmt(t.price)} créditos</button>`;
    return `<div class="item ${cur ? 'cur' : ''}"><h3>${esc(t.name)}</h3><div class="act">${btn}</div>
      <p>${esc(t.desc)} Radio ${fmt(t.radius, t.radius % 1 ? 1 : 0)} m · ${t.speed} m/s · hasta ${fmt(area)} m²/s</p></div>`;
  });
  for (const [id, p] of Object.entries(S.packs))
    rows.push(`<div class="item"><h3>${esc(p.name)}</h3><div class="act"><button class="primary" data-pay="${id}">US$ ${p.usd.toFixed(2)}</button></div><p>Para comprar herramientas sin esperar.</p></div>`);
  $('items').innerHTML = rows.join('');
}
$('items').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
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
    const pct = (st.cleaned / st.total) * 100;
    $('pct').textContent = (pct === 0 ? '0' : pct < 1e-6 ? pct.toExponential(2).replace('.', ',') : fmt(pct, 9)) + ' %';
    $('m2').textContent = `${fmt(st.cleaned * CELL_AREA)} m² limpios de ${fmt(SURFACE_M2 / 1e6)} km²`;
    $('netmode').textContent = S.net.mode === 'online' ? `En línea · ${st.online} ${st.online === 1 ? 'astronauta' : 'astronautas'}` : 'Sin servidor: juegas solo';
  }
  if (S.me) {
    $('credits').textContent = fmt(S.me.credits);
    const t = S.tools[S.me.tool];
    $('toolname').textContent = t.name;
    const area = 2 * t.radius * t.speed;
    const years = SURFACE_M2 / area / 31557600;
    $('rate').textContent = `Limpias hasta ${fmt(area)} m²/s. A ese ritmo, sin parar, acabarías la Luna en ${fmt(years)} años.`;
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
      setAvatarTool(me, S.me.tool);
      setViewTool(S.me.tool);
      S.dist = toolCamDist(S.me.tool);
      break;
    case 'you': {
      const toolChanged = S.me && S.me.tool !== m.tool;
      S.me = m;
      // las ganancias por limpiar ya se anuncian al recoger; aquí solo las grandes
      if (lastCredits !== null && m.credits - lastCredits >= 1500) toast(`+${fmt(m.credits - lastCredits)}`, 'gain');
      lastCredits = m.credits;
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
    case 'clean': applyClean(m.p, m.r, m.by); break;
    case 'event':
      setEvent(m);
      toast('¡Lluvia de meteoritos cerca! Limpiar dentro vale el doble.');
      break;
    case 'eventEnd': setEvent(null); toast('La lluvia de meteoritos terminó.'); break;
    case 'meteor': if (O) meteors.meteor(m.p, m.ms); break;
    case 'impact': {
      dirtyArea(sectors, m.p, m.r);
      meteors.addFrags(m.frags);
      if (!O) break;
      const l = meteors.impact(m.p, m.r);
      refreshTexels(l.x - m.r - 1, l.z - m.r - 1, l.x + m.r + 1, l.z + m.r + 1);
      debris.rebuild(areaSectors());
      dust.burst(l, m.r * 2);
      const d = S.pos ? surfaceDist(S.pos, m.p) : 1e9;
      if (d < 150) meteors.camShake.v = Math.min(1, meteors.camShake.v + (1 - d / 150) * 0.8);
      break;
    }
    case 'frag': {
      const mine = m.by === S.id;
      const av = mine ? me : S.others.get(m.by)?.av;
      meteors.removeFrag(m.id, av ? () => av.position.clone().add(new THREE.Vector3(0, 1.2, 0)) : null);
      if (mine) toast(`+${fmt(m.v)} · Fragmento de meteorito`, 'gain');
      break;
    }
    case 'orbit':
      orbit.setBins(m.bins);
      $('obins').textContent = fmt(orbit.bins);
      break;
    case 'correct': S.pos = m.p; break;
    case 'warp': S.pos = m.p; S.alt = 0; S.vy = 0; S.lastCleanPos = null; stopEmote(); requestTerrain(S.pos); toast('¡Llegaste!'); break;
    case 'notice': toast(m.text); break;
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
function step() {
  const nowT = performance.now();
  const dt = Math.min(0.1, (nowT - lastT) / 1000);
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
    const tool = S.tools[S.me.tool];
    const sp = tool.speed * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.6 : 1);
    const d = sp * dt;
    const ce = Math.sin(S.yaw), cn = Math.cos(S.yaw);
    const de = (ce * fwd + cn * side) * d, dn = (cn * fwd - ce * side) * d;
    S.pos = offsetDir(S.pos, de, dn, fr);
    S.walked += d;
    mySpeed = d / dt;
    const target = Math.atan2(de, dn);
    let diff = ((target - S.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    S.heading += diff * Math.min(1, dt * 10);
    if (S.fp) S.heading = S.yaw;
  }
  if (S.alt > 0 || S.vy > 0) {
    S.vy -= GRAVITY * dt;
    S.alt = Math.max(0, S.alt + S.vy * dt);
    if (S.alt === 0) S.vy = 0;
  }

  // Nuevo terreno si nos alejamos del origen
  if (!building && surfaceDist(S.pos, O) > 40 && (!buildOrigin || surfaceDist(S.pos, buildOrigin) > 20)) requestTerrain(S.pos);

  // Limpiar
  const tool = S.tools[S.me.tool];
  const now = performance.now();
  if (S.started && S.cleaning) {
    const moved = S.lastCleanPos ? surfaceDist(S.pos, S.lastCleanPos) : Infinity;
    if (moved >= Math.max(0.4, tool.radius * 0.45) && now - S.lastCleanT > 70) {
      S.lastCleanPos = S.pos; S.lastCleanT = now;
      announcePickup(applyClean(S.pos, tool.radius));
      S.net.send({ t: 'clean', p: S.pos });
    }
  }
  if (now - S.lastSend > 100) {
    S.lastSend = now;
    S.net.send({ t: 'move', p: S.pos, h: S.heading, a: S.alt, e: S.emote });
  }

  // Avatares
  placeAvatar(me, S.pos, S.alt, S.heading);
  animateAvatar(me, mySpeed, S.alt, S.cleaning, dt, t, S.emote);
  if (me.userData.toolObj) me.userData.toolObj.visible = !S.fp || me.userData.tool !== 'aspiradora';
  for (const o of S.others.values()) {
    const k = Math.min(1, dt * 8);
    const prev = o.pos;
    o.pos = normalize([o.pos[0] + (o.target[0] - o.pos[0]) * k, o.pos[1] + (o.target[1] - o.pos[1]) * k, o.pos[2] + (o.target[2] - o.pos[2]) * k]);
    placeAvatar(o.av, o.pos, o.a, o.h);
    animateAvatar(o.av, dt > 0 ? surfaceDist(prev, o.pos) / dt : 0, o.a, true, dt, t, o.emote);
  }

  // Cámara
  const ground = terrainHeight(S.pos[0], S.pos[1], S.pos[2]);
  const ce = Math.sin(S.yaw), cn = Math.cos(S.yaw);
  const fwdW = [0, 1, 2].map((i) => fr.n[i] * cn + fr.e[i] * ce);
  let camL;
  camera.up.copy(toLocalVec(fr.u));
  if (S.fp) {
    // primera persona: los ojos dentro del casco
    const eyeH = me.userData.hips.position.y + 0.9;
    const eye = worldAt(S.pos, ground + S.alt + eyeH);
    const cp = Math.cos(S.fpPitch), sp = Math.sin(S.fpPitch);
    camL = toLocal(eye);
    camera.position.copy(camL);
    camera.lookAt(camL.clone().add(toLocalVec([0, 1, 2].map((i) => fwdW[i] * cp - fr.u[i] * sp))));
  } else {
    // tercera persona: detrás y por encima
    const pw = worldAt(S.pos, ground + S.alt);
    const cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
    const off = [0, 1, 2].map((i) => (-fwdW[i] * cp + fr.u[i] * sp) * S.dist + fr.u[i] * 1.6);
    let cw = [pw[0] + off[0], pw[1] + off[1], pw[2] + off[2]];
    const cr = Math.hypot(...cw), cd = [cw[0] / cr, cw[1] / cr, cw[2] / cr];
    const minR = R + terrainHeight(cd[0], cd[1], cd[2]) + 0.6;
    if (cr < minR) cw = cw.map((v) => (v * minR) / cr);
    camL = toLocal(cw);
    camera.position.copy(camL);
    camera.lookAt(toLocal(worldAt(S.pos, ground + S.alt + 1.4)));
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
  sun.position.copy(sd);
  sunSprite.position.copy(sd).multiplyScalar(60000);
  earth.position.copy(toLocalVec([1, 0, 0]).normalize().multiplyScalar(50000));
  const U = terrainMat.uniforms;
  U.sunDir.value.copy(sd);
  U.camPos.value.copy(camL);
  U.ringC.value.copy(toLocal(worldAt(S.pos, ground)));
  U.ringR.value = S.cleaning ? tool.radius : 0;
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

  // Etiquetas de nombres
  const v = new THREE.Vector3();
  for (const o of S.others.values()) {
    v.copy(o.av.position).add(toLocalVec(frame(o.pos).u).multiplyScalar(2.5)).project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && o.av.position.distanceTo(camL) < 400;
    o.label.style.display = vis ? '' : 'none';
    if (vis) o.label.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
  }

  renderer.clear();
  renderer.render(scene, camera);
  if (S.fp) {
    const sd = sunDir();
    const light = Math.max(0, Math.min(1, (sd[0] * S.pos[0] + sd[1] * S.pos[1] + sd[2] * S.pos[2]) * 4 + 0.2));
    updateViewmodel(dt, t, me.userData.phase, Math.min(1, me.userData.speed / 3), S.cleaning, light, camera.aspect);
    renderer.clearDepth();
    renderer.render(vmScene, vmCamera);
  }
}

let hudT = 0;
setInterval(() => { updateHud(); drawMap((hudT += 0.25)); }, 250);

// ---------------- Inicio ----------------
$('startform').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('name').value.trim() || 'Astronauta';
  try { localStorage.setItem('luna-name', name); } catch {}
  S.net?.send({ t: 'name', name });
  S.started = true;
  $('start').classList.remove('open');
  canvas.focus();
  toast('Camina para limpiar. El anillo naranja es tu herramienta.');
});
window.claude?.hot?.snapshot?.(() => ({ name: $('name').value }));

(async () => {
  S.net = await connect(onMsg);
  $('dot').className = S.net.mode === 'online' ? 'on' : 'off';
  S.net.onClose(() => { $('dot').className = 'off'; $('netmode').textContent = 'Desconectado. Recarga la página.'; });
  S.net.send({ t: 'hello', token, name: $('name').value });
  if (worker) worker.postMessage({ type: 'map' });
  else import('./terrain-build.js').then((m) => drawBaseMap(m.buildMap()));
  if (new URLSearchParams(location.search).get('pago') === 'ok') toast('Pago recibido. Tu compra llegará en unos segundos.');
  step();
})();
