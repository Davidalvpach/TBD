import * as THREE from 'three';
import {
  R, N, SURFACE_M2, CELL_AREA, GRAVITY, PLACES, frame, normalize, offsetDir, terrainHeight,
  dirToCell, dirToCellF, sectorKey, SECTOR, cellBit, setCell, cleanDisc, b64ToBytes,
  surfaceDist, latLonToDir, dirToLatLon, sunDir,
} from '../shared/moon.js';
import { TOOL_ORDER } from '../shared/game-core.js';
import { buildIndex } from './terrain-build.js';
import { connect } from './net.js';

const $ = (id) => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString('es', { maximumFractionDigits: d, minimumFractionDigits: d });

// ---------------- Estado ----------------
const S = {
  net: null, id: 0, tools: {}, packs: {}, me: null, demo: true,
  pos: null, heading: 0, alt: 0, vy: 0,
  yaw: 0, pitch: 0.45, dist: 7,
  cleaning: true, lastCleanPos: null, lastCleanT: 0, lastSend: 0,
  others: new Map(), stats: null, walked: 0, started: false,
};
let token = null;
try { token = localStorage.getItem('luna-token'); } catch {}
const savedName = (() => { try { return localStorage.getItem('luna-name'); } catch { return null; } })();
$('name').value = window.claude?.hot?.data?.name || savedName || `Astronauta-${1000 + Math.floor(Math.random() * 9000)}`;

// ---------------- Three.js ----------------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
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
  worker.onmessage = (e) => (e.data.type === 'terrain' ? applyTerrain(e.data) : drawBaseMap(e.data));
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
function requestSectors() {
  const want = new Set();
  for (let z = -TEX / 2; z <= TEX / 2; z += 16)
    for (let x = -TEX / 2; x <= TEX / 2; x += 16) {
      const [f, i, j] = cellAtLocal(x, z);
      const k = sectorKey(f, Math.floor(i / SECTOR), Math.floor(j / SECTOR));
      if (!loaded.has(k) && !pending.has(k)) want.add(k);
    }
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
  refreshTimer = setTimeout(() => refreshTexels(-TEX / 2, -TEX / 2, TEX / 2, TEX / 2), 120);
}
function applyClean(p, r) {
  cleanDisc(p, r, (f, i, j) => setCell(sectors, f, i, j));
  if (!O) return;
  const l = toLocal(worldAt(p, 0));
  refreshTexels(l.x - r - 1, l.z - r - 1, l.x + r + 1, l.z + r + 1);
  dust.burst(l, r);
}

// ---------------- Polvo ----------------
const dust = (() => {
  const n = 600, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), life = new Float32Array(n);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd3da, size: 0.12, transparent: true, opacity: 0.7, depthWrite: false }));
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
const M = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const mats = { suit: M(0xf2f2ee), visor: M(0xd9a030, { emissive: 0x3a2000 }), dark: M(0x30343a), hivis: M(0xff7a1a, { emissive: 0x401800 }), metal: M(0x9aa0a8) };
function box(w, h, d, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; }
function cyl(r, h, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), m); o.position.set(x, y, z); return o; }

function makeAstronaut() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.6, 4, 12), mats.suit);
  torso.position.y = 0.95; body.add(torso);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), mats.suit);
  helmet.position.y = 1.62; body.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2.2), mats.visor);
  visor.rotation.x = Math.PI / 2; visor.position.set(0, 1.63, 0.1); body.add(visor);
  body.add(box(0.5, 0.6, 0.25, mats.suit, 0, 1.1, -0.32));
  body.add(box(0.52, 0.08, 0.3, mats.hivis, 0, 1.22, -0.32));
  body.add(cyl(0.1, 0.55, mats.suit, -0.13, 0.28, 0), cyl(0.1, 0.55, mats.suit, 0.13, 0.28, 0));
  g.add(body);
  g.userData = { body, tool: null, toolObj: null };
  return g;
}

function makeTool(id) {
  const t = new THREE.Group();
  if (id === 'escoba') {
    const s = cyl(0.025, 1.4, mats.metal); s.rotation.x = 0.6; s.position.set(0.32, 0.7, 0.35); t.add(s);
    t.add(box(0.4, 0.12, 0.12, mats.hivis, 0.32, 0.08, 0.72));
  } else if (id === 'aspiradora') {
    t.add(box(0.36, 0.45, 0.3, mats.hivis, 0, 1.1, -0.55));
    const h = cyl(0.04, 1.3, mats.dark); h.rotation.x = 0.7; h.position.set(0.3, 0.6, 0.35); t.add(h);
    t.add(box(0.5, 0.06, 0.18, mats.dark, 0.3, 0.05, 0.75));
  } else if (id === 'barredora') {
    t.add(box(2.2, 0.6, 3, mats.hivis, 0, 0.75, 0));
    for (const [x, z] of [[-1.15, 1], [1.15, 1], [-1.15, -1], [1.15, -1]]) { const w = cyl(0.42, 0.3, mats.dark, x, 0.42, z); w.rotation.z = Math.PI / 2; t.add(w); }
    const b = cyl(0.3, 2.4, mats.metal, 0, 0.3, 1.8); b.rotation.z = Math.PI / 2; t.add(b);
    t.userData.seat = 1.05;
  } else if (id === 'dron') {
    const d = new THREE.Group();
    d.add(box(0.8, 0.25, 0.8, mats.hivis));
    for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) d.add(cyl(0.32, 0.04, mats.dark, x, 0.12, z));
    const beam = new THREE.Mesh(new THREE.ConeGeometry(3, 4, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = -2; d.add(beam);
    d.position.y = 4.5; t.add(d); t.userData.hover = d;
  } else if (id === 'laser') {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 3000, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xff6a10, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = 1500; t.add(beam); t.userData.beam = beam;
    t.add(box(0.36, 0.4, 0.3, mats.hivis, 0, 1.1, -0.55));
  }
  return t;
}
function setAvatarTool(av, id) {
  const u = av.userData;
  if (u.tool === id) return;
  if (u.toolObj) av.remove(u.toolObj);
  u.tool = id;
  u.toolObj = makeTool(id);
  av.add(u.toolObj);
  u.body.position.y = u.toolObj.userData.seat || 0;
}
function placeAvatar(av, d, alt, heading, t) {
  const fr = frame(d);
  const g = terrainHeight(d[0], d[1], d[2]);
  av.position.copy(toLocal(worldAt(d, g + alt)));
  const up = toLocalVec(d).normalize();
  const fw = toLocalVec([fr.n[0] * Math.cos(heading) + fr.e[0] * Math.sin(heading), fr.n[1] * Math.cos(heading) + fr.e[1] * Math.sin(heading), fr.n[2] * Math.cos(heading) + fr.e[2] * Math.sin(heading)]).normalize();
  const x = new THREE.Vector3().crossVectors(up, fw).normalize();
  av.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, fw));
  const u = av.userData.toolObj?.userData;
  if (u?.hover) u.hover.position.y = 4.5 + Math.sin(t * 2) * 0.3;
  if (u?.beam) u.beam.material.opacity = 0.35 + 0.2 * Math.sin(t * 12);
}

const me = makeAstronaut();
scene.add(me);
me.visible = false;

function makeLabel(text) {
  const el = document.createElement('div');
  el.className = 'label';
  el.textContent = text;
  $('labels').append(el);
  return el;
}
function syncOthers(list) {
  const seen = new Set();
  for (const [id, x, y, z, h, a, tool, name] of list) {
    seen.add(id);
    let o = S.others.get(id);
    if (!o) {
      o = { av: makeAstronaut(), label: makeLabel(name), pos: [x, y, z], target: [x, y, z], h, a };
      scene.add(o.av);
      S.others.set(id, o);
    }
    o.target = [x, y, z]; o.h = h; o.a = a;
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
  if (e.code === 'Space' && S.alt <= 0.01) { S.vy = 2.6; e.preventDefault(); }
  if (e.code === 'KeyE') toggleClean();
  if (e.code === 'KeyT') openShop();
  if (e.code === 'Escape') closeAll();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  S.yaw += (e.clientX - drag.x) * 0.005;
  S.pitch = Math.max(-0.2, Math.min(1.45, S.pitch + (e.clientY - drag.y) * 0.004));
  drag.x = e.clientX; drag.y = e.clientY;
});
canvas.addEventListener('pointerup', () => (drag = null));
canvas.addEventListener('wheel', (e) => { S.dist = Math.max(2.5, Math.min(400, S.dist * Math.exp(e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });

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
  $('bclean').textContent = S.cleaning ? 'Limpiar: sí' : 'Limpiar: no';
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
function openShop() { renderShop(); $('shop').classList.add('open'); }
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

$('warp').innerHTML = '<option value="">Elige un lugar…</option>' + PLACES.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('') + '<option value="random">Un lugar al azar</option>';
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
    for (const p of PLACES) { const d = surfaceDist(S.pos, latLonToDir(p.lat, p.lon)); if (!best || d < best.d) best = { d, p }; }
    $('near').textContent = best.d < 1000 ? `A ${fmt(best.d)} m de ${best.p.name}` : `A ${fmt(best.d / 1000)} km de ${best.p.name}`;
  }
}

// ---------------- Red ----------------
let lastCredits = null;
function onMsg(m) {
  switch (m.t) {
    case 'welcome':
      S.id = m.id; S.tools = m.tools; S.packs = m.packs; S.me = m.player; S.demo = m.demoPayments; S.stats = m;
      S.pos = m.pos; lastCredits = m.player.credits;
      try { localStorage.setItem('luna-token', m.token); } catch {}
      requestTerrain(S.pos);
      me.visible = true;
      setAvatarTool(me, S.me.tool);
      S.dist = toolCamDist(S.me.tool);
      break;
    case 'you': {
      const toolChanged = S.me && S.me.tool !== m.tool;
      S.me = m;
      if (lastCredits !== null && m.credits > lastCredits) toast(`+${fmt(m.credits - lastCredits)}`, 'gain');
      lastCredits = m.credits;
      setAvatarTool(me, m.tool);
      if (toolChanged) S.dist = toolCamDist(m.tool);
      if ($('shop').classList.contains('open')) renderShop();
      break;
    }
    case 'stats': S.stats = m; break;
    case 'players': syncOthers(m.list); break;
    case 'sectors': onSectors(m.list); break;
    case 'clean': applyClean(m.p, m.r); break;
    case 'correct': S.pos = m.p; break;
    case 'warp': S.pos = m.p; S.alt = 0; S.vy = 0; S.lastCleanPos = null; requestTerrain(S.pos); toast('¡Llegaste!'); break;
    case 'notice': toast(m.text); break;
    case 'checkout':
      if (m.mode === 'stripe' && m.url) location.href = m.url;
      else if (m.mode === 'demo') {
        payItem = m.item;
        $('paywhat').textContent = m.name;
        $('payprice').textContent = `US$ ${m.usd.toFixed(2)}`;
        $('pay').classList.add('open');
      }
      break;
  }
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
  if (!S.pos || !O) { renderer.render(scene, camera); return; }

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
  if (l > 0.05) {
    if (l > 1) { fwd /= l; side /= l; }
    const tool = S.tools[S.me.tool];
    const sp = tool.speed * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.6 : 1);
    const d = sp * dt;
    const ce = Math.sin(S.yaw), cn = Math.cos(S.yaw);
    const de = (ce * fwd + cn * side) * d, dn = (cn * fwd - ce * side) * d;
    S.pos = offsetDir(S.pos, de, dn, fr);
    S.walked += d;
    const target = Math.atan2(de, dn);
    let diff = ((target - S.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    S.heading += diff * Math.min(1, dt * 10);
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
      applyClean(S.pos, tool.radius);
      S.net.send({ t: 'clean', p: S.pos });
    }
  }
  if (now - S.lastSend > 100) {
    S.lastSend = now;
    S.net.send({ t: 'move', p: S.pos, h: S.heading, a: S.alt });
  }

  // Avatares
  placeAvatar(me, S.pos, S.alt, S.heading, t);
  for (const o of S.others.values()) {
    const k = Math.min(1, dt * 8);
    o.pos = normalize([o.pos[0] + (o.target[0] - o.pos[0]) * k, o.pos[1] + (o.target[1] - o.pos[1]) * k, o.pos[2] + (o.target[2] - o.pos[2]) * k]);
    placeAvatar(o.av, o.pos, o.a, o.h, t);
  }

  // Cámara en tercera persona
  const ground = terrainHeight(S.pos[0], S.pos[1], S.pos[2]);
  const pw = worldAt(S.pos, ground + S.alt);
  const ce = Math.sin(S.yaw), cn = Math.cos(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
  const off = [0, 1, 2].map((i) => (-(fr.n[i] * cn + fr.e[i] * ce) * cp + fr.u[i] * sp) * S.dist + fr.u[i] * 1.6);
  let cw = [pw[0] + off[0], pw[1] + off[1], pw[2] + off[2]];
  const cr = Math.hypot(...cw), cd = [cw[0] / cr, cw[1] / cr, cw[2] / cr];
  const minR = R + terrainHeight(cd[0], cd[1], cd[2]) + 0.6;
  if (cr < minR) cw = cw.map((v) => (v * minR) / cr);
  const camL = toLocal(cw);
  camera.position.copy(camL);
  camera.up.copy(toLocalVec(fr.u));
  camera.lookAt(toLocal(worldAt(S.pos, ground + S.alt + 1.4)));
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
  dust.update(dt, toLocalVec(fr.u));

  // Etiquetas de nombres
  const v = new THREE.Vector3();
  for (const o of S.others.values()) {
    v.copy(o.av.position).add(toLocalVec(frame(o.pos).u).multiplyScalar(2.3)).project(camera);
    const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && o.av.position.distanceTo(camL) < 400;
    o.label.style.display = vis ? '' : 'none';
    if (vis) o.label.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
  }

  renderer.render(scene, camera);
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
