// El astronauta limpiador: un muñeco articulado hecho con piezas de Three.js
// (cadera, torso, cabeza, brazos y piernas con codo y rodilla) y sus animaciones:
// caminar a saltitos lunares, barrer, ir sentado en la barredora y saltar.
// El modelo mira hacia +Z, con Y hacia arriba y los pies en y = 0.
import * as THREE from 'three';

import { SUITS } from '../shared/progress.js';
import { matte as L, metal as P } from './mats.js';

export const MAT = {
  suit: L(0xeeebe4),
  suitShade: L(0xd6d2c8),
  joint: L(0x9aa1ab),
  glove: L(0xb8bec7),
  boot: L(0x5b616b),
  sole: L(0x24272c),
  dark: L(0x2b2f36),
  hivis: L(0xff7a1a, { emissive: 0x3a1500 }),
  reflect: P(0xe9eef5, { emissive: 0x30343a, metalness: 0.3 }),
  visor: P(0xd89a34, { roughness: 0.06, metalness: 1 }),
  gold: P(0xc8962e, { metalness: 1 }),
  lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.8, 3.2) }),
  led: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.6, 0.6) }),
  ledRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.25, 0.15) }),
  metal: P(0xa8afb8),
  wood: L(0x7a5232),
  bristle: L(0xd9b45a),
  glass: P(0x9fd4ff, { transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 }),
};

// ---------- Piezas ----------
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
export const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
export const cap = (r, len, mat, x, y, z) => mesh(new THREE.CapsuleGeometry(r, len, 4, 14), mat, x, y, z);
export const cyl = (r1, r2, h, mat, x, y, z, seg = 16) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z);
export const sph = (r, mat, x, y, z) => mesh(new THREE.SphereGeometry(r, 20, 14), mat, x, y, z);
export const ring = (r, t, mat, x, y, z) => mesh(new THREE.TorusGeometry(r, t, 8, 24), mat, x, y, z);
export const group = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

const JET = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3.2, 7), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });

function makeArm(side) {
  const shoulder = group(side * 0.37, 0.52, 0);
  shoulder.add(sph(0.12, MAT.suitShade));
  shoulder.add(cap(0.095, 0.2, MAT.suit, 0, -0.17, 0));
  shoulder.add(ring(0.1, 0.022, MAT.joint, 0, -0.03, 0)).children.at(-1).rotation.x = Math.PI / 2;
  const elbow = group(0, -0.33, 0);
  shoulder.add(elbow);
  elbow.add(sph(0.09, MAT.joint));
  elbow.add(cap(0.085, 0.16, MAT.suit, 0, -0.14, 0));
  elbow.add(ring(0.088, 0.02, MAT.hivis, 0, -0.22, 0)).children.at(-1).rotation.x = Math.PI / 2;
  const hand = group(0, -0.3, 0);
  elbow.add(hand);
  hand.add(box(0.11, 0.12, 0.13, MAT.glove, 0, -0.03, 0.01));
  hand.add(box(0.04, 0.08, 0.05, MAT.glove, -side * 0.065, -0.01, 0.05));
  return { shoulder, elbow, hand };
}

function makeLeg(side) {
  const hip = group(side * 0.15, -0.04, 0);
  hip.add(cap(0.12, 0.26, MAT.suit, 0, -0.22, 0));
  const knee = group(0, -0.44, 0);
  hip.add(knee);
  knee.add(sph(0.11, MAT.joint));
  knee.add(cap(0.105, 0.2, MAT.suit, 0, -0.17, 0));
  const ankle = group(0, -0.34, 0);
  knee.add(ankle);
  ankle.add(box(0.2, 0.15, 0.3, MAT.boot, 0, -0.03, 0.04));
  ankle.add(box(0.21, 0.04, 0.32, MAT.sole, 0, -0.11, 0.04));
  ankle.add(box(0.21, 0.035, 0.08, MAT.hivis, 0, 0.03, 0.15));
  return { hip, knee, ankle };
}

export function makeAstronaut() {
  const root = new THREE.Group();
  const hips = group(0, 0.95, 0);
  root.add(hips);
  hips.add(cap(0.2, 0.22, MAT.suitShade, 0, 0, 0)).children.at(-1).rotation.z = Math.PI / 2;
  hips.add(box(0.46, 0.07, 0.3, MAT.dark, 0, 0.1, 0)); // cinturón
  hips.add(box(0.1, 0.07, 0.04, MAT.metal, 0, 0.1, 0.16));

  const torso = group(0, 0.12, 0);
  hips.add(torso);
  const chest = cap(0.3, 0.32, MAT.suit, 0, 0.3, 0);
  chest.scale.set(1.12, 1, 0.9);
  torso.add(chest);
  // chaleco reflectante de la cuadrilla
  const vest = cyl(0.335, 0.325, 0.42, MAT.hivis, 0, 0.3, 0, 24);
  vest.scale.z = 0.9;
  torso.add(vest);
  for (const y of [0.2, 0.38]) { const s = cyl(0.338, 0.338, 0.045, MAT.reflect, 0, y, 0, 24); s.scale.z = 0.9; torso.add(s); }
  // tablero del pecho
  torso.add(box(0.26, 0.14, 0.08, MAT.dark, 0, 0.5, 0.27));
  torso.add(box(0.05, 0.03, 0.01, MAT.led, -0.07, 0.52, 0.315));
  torso.add(box(0.05, 0.03, 0.01, MAT.ledRed, 0.0, 0.52, 0.315));
  torso.add(cyl(0.025, 0.025, 0.02, MAT.metal, 0.08, 0.5, 0.315).rotateX(Math.PI / 2));
  torso.add(ring(0.2, 0.04, MAT.joint, 0, 0.66, 0)).children.at(-1).rotation.x = Math.PI / 2; // cuello
  // mochila de soporte vital
  const pack = group(0, 0.38, -0.33);
  torso.add(pack);
  pack.add(box(0.56, 0.66, 0.26, MAT.suit));
  pack.add(box(0.5, 0.12, 0.27, MAT.suitShade, 0, 0.27, 0.005));
  pack.add(box(0.58, 0.05, 0.27, MAT.hivis, 0, -0.08, 0));
  pack.add(box(0.06, 0.06, 0.02, MAT.ledRed, 0.18, 0.2, -0.14));
  pack.add(cyl(0.012, 0.012, 0.5, MAT.metal, -0.2, 0.55, 0));
  pack.add(sph(0.025, MAT.ledRed, -0.2, 0.8, 0));

  // casco
  const head = group(0, 0.84, 0);
  torso.add(head);
  head.add(sph(0.27, MAT.suit));
  const visor = mesh(new THREE.SphereGeometry(0.245, 28, 16, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.2, Math.PI * 0.52), MAT.visor, 0, -0.005, 0.045);
  head.add(visor);
  const rim = ring(0.21, 0.022, MAT.gold, 0, 0.0, 0.17);
  rim.scale.set(1.08, 0.9, 1);
  head.add(rim);
  for (const s of [-1, 1]) {
    head.add(cyl(0.035, 0.035, 0.07, MAT.joint, s * 0.25, 0.08, 0.06).rotateZ(Math.PI / 2));
    const l = cyl(0.028, 0.028, 0.01, MAT.lamp, s * 0.25, 0.08, 0.1);
    l.rotation.x = Math.PI / 2;
    head.add(l);
  }

  const armL = makeArm(1), armR = makeArm(-1);
  torso.add(armL.shoulder, armR.shoulder);
  const legL = makeLeg(1), legR = makeLeg(-1);
  hips.add(legL.hip, legR.hip);

  // propulsor: dos llamas bajo la mochila
  const jets = group(0, 0, -0.33);
  torso.add(jets);
  for (const x of [-0.17, 0.17]) {
    torso.add(cyl(0.05, 0.075, 0.1, MAT.metal, x, 0.01, -0.33));
    const f = mesh(new THREE.ConeGeometry(0.07, 0.6, 10, 1, true).rotateX(Math.PI).translate(0, -0.33, 0), JET, x, 0, 0);
    jets.add(f);
  }
  jets.visible = false;
  castAll(root);

  root.userData = {
    jets, hips, torso, head, armL, armR, legL, legR,
    tool: null, toolObj: null, inHand: null,
    phase: Math.random() * 6, speed: 0, seat: 0,
  };
  return root;
}

// ---------- Herramientas ----------
// Escoba lunar "LUNA-1": mango telescópico de aluminio con empuñaduras de goma,
// seguro del telescopio, casquillo atornillado, cabezal naranja con franja
// reflectante y etiqueta, y 54 mechones de cerdas (raíz oscura, punta dorada
// con polvo lunar) que se doblan al barrer.
// El origen es la punta del mango; el mango baja por -Y hasta el cabezal.
let broomLabel = null;
function labelTexture() {
  if (broomLabel) return broomLabel;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 48;
  const x = c.getContext('2d');
  x.fillStyle = '#ff7a1a'; x.fillRect(0, 0, 256, 48);
  x.fillStyle = '#1a0d00';
  x.font = 'bold 30px "Chakra Petch", Arial, sans-serif';
  x.textBaseline = 'middle';
  x.fillText('LUNA-1', 14, 26);
  x.beginPath(); x.arc(220, 24, 15, 0, 7); x.fill();
  x.fillStyle = '#ff7a1a'; x.beginPath(); x.arc(226, 20, 13, 0, 7); x.fill(); // luna creciente
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 44, 256, 4);
  broomLabel = new THREE.CanvasTexture(c);
  broomLabel.colorSpace = THREE.SRGBColorSpace;
  return broomLabel;
}

export function makeBroom() {
  const g = new THREE.Group();
  // remate superior: tapa y argolla para colgarla
  g.add(cyl(0.032, 0.03, 0.05, MAT.dark, 0, 0, 0));
  const loop = ring(0.028, 0.007, MAT.metal, 0, 0.05, 0);
  g.add(loop);
  // empuñadura superior de goma con estrías
  g.add(cyl(0.029, 0.029, 0.3, MAT.hivis, 0, -0.18, 0));
  for (let i = 0; i < 6; i++) { const r = ring(0.029, 0.005, MAT.dark, 0, -0.06 - i * 0.045, 0); r.rotation.x = Math.PI / 2; g.add(r); }
  // tubo interior (aluminio)
  g.add(cyl(0.019, 0.019, 0.5, MAT.metal, 0, -0.58, 0, 12));
  // empuñadura del medio, para la otra mano
  g.add(cyl(0.027, 0.027, 0.16, MAT.hivis, 0, -0.62, 0));
  for (const y of [-0.55, -0.69]) { const r = ring(0.027, 0.006, MAT.dark, 0, y, 0); r.rotation.x = Math.PI / 2; g.add(r); }
  // seguro del telescopio con palanca
  g.add(cyl(0.032, 0.032, 0.07, MAT.dark, 0, -0.86, 0));
  const lever = box(0.018, 0.09, 0.02, MAT.hivis, 0.036, -0.85, 0);
  lever.rotation.z = 0.15;
  g.add(lever);
  // tubo exterior con franja reflectante y marcas de medida
  g.add(cyl(0.024, 0.024, 0.62, MAT.metal, 0, -1.2, 0, 12));
  g.add(cyl(0.0245, 0.0245, 0.06, MAT.reflect, 0, -1.08, 0, 12));
  for (let i = 0; i < 5; i++) g.add(box(0.004, 0.012, 0.012, MAT.dark, 0, -0.95 - i * 0.04, 0.022));
  // casquillo cónico atornillado
  g.add(cyl(0.026, 0.05, 0.11, MAT.metal, 0, -1.56, 0));
  for (const s of [-1, 1]) g.add(sph(0.011, MAT.dark, s * 0.04, -1.58, 0.02));

  // cabezal
  const head = group(0, -1.66, 0);
  g.add(head);
  const shell = cap(0.06, 0.46, MAT.hivis);
  shell.rotation.z = Math.PI / 2;
  shell.scale.set(1, 1, 0.95);
  head.add(shell);
  head.add(box(0.5, 0.022, 0.125, MAT.reflect, 0, 0.045, 0));
  head.add(box(0.6, 0.03, 0.135, MAT.dark, 0, -0.055, 0)); // parachoques
  head.add(box(0.03, 0.018, 0.02, MAT.led, 0.2, 0.06, 0.04));
  const labelMat = new THREE.MeshBasicMaterial({ map: labelTexture() });
  for (const s of [-1, 1]) {
    const lab = mesh(new THREE.PlaneGeometry(0.3, 0.056), labelMat, 0, 0.005, s * 0.0585);
    if (s < 0) lab.rotation.y = Math.PI;
    head.add(lab);
  }
  // cerdas: 3 filas x 18 mechones, abiertas hacia los lados
  const brush = group(0, -0.07, 0);
  head.add(brush);
  const N = 54;
  const roots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.016, 0.05, 0.016), L(0x3a2a1a), N);
  const tips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.12, 0.014).translate(0, -0.06, 0), L(0xffffff), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  let i = 0, seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 18; k++, i++) {
      const x = -0.27 + (k / 17) * 0.54, z = (row - 1) * 0.036;
      e.set((row - 1) * 0.12 + (rnd() - 0.5) * 0.1, 0, -x * 0.5 + (rnd() - 0.5) * 0.08);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, -0.01, z), q, new THREE.Vector3(1, 1, 1));
      roots.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, -0.03, z), q, new THREE.Vector3(1, 0.85 + rnd() * 0.3, 1));
      tips.setMatrixAt(i, m);
      col.setHSL(0.12 + rnd() * 0.02, 0.6, 0.48 + rnd() * 0.12);
      if (rnd() < 0.25) col.lerp(new THREE.Color(0x9a9a98), 0.6); // polvo lunar
      tips.setColorAt(i, col);
    }
  brush.add(roots, tips);
  g.userData = { brush, head };
  return g;
}
export function makeNozzle() {
  const g = new THREE.Group();
  g.add(cyl(0.035, 0.035, 1.1, MAT.metal, 0, -0.5, 0));
  g.add(box(0.42, 0.07, 0.16, MAT.dark, 0, -1.08, 0.04));
  g.add(box(0.42, 0.02, 0.04, MAT.hivis, 0, -1.04, 0.1));
  return g;
}

function makeRover() {
  const t = new THREE.Group();
  t.add(box(2.1, 0.35, 3.0, MAT.hivis, 0, 0.75, 0));
  t.add(box(2.0, 0.25, 2.9, MAT.dark, 0, 0.5, 0));
  t.add(box(1.6, 0.06, 2.6, MAT.reflect, 0, 0.94, -0.1)); // plataforma
  t.add(box(0.7, 0.12, 0.6, MAT.dark, 0, 1.03, -0.35)); // asiento
  t.add(box(0.7, 0.6, 0.1, MAT.dark, 0, 1.32, -0.65));
  // tanque de polvo
  const tank = cyl(0.45, 0.45, 1.6, MAT.suit, 0, 1.25, -1.15, 20);
  tank.rotation.z = Math.PI / 2;
  t.add(tank, box(1.62, 0.08, 0.92, MAT.hivis, 0, 1.25, -1.15));
  // volante
  t.add(cyl(0.03, 0.03, 0.7, MAT.metal, 0, 1.25, 0.45).rotateX(-0.5));
  const wheel = ring(0.18, 0.025, MAT.dark, 0, 1.56, 0.29);
  wheel.rotation.x = -0.5 - Math.PI / 2;
  t.add(wheel);
  const wheels = [];
  for (const [x, z] of [[-1.15, 1.05], [1.15, 1.05], [-1.15, -1.05], [1.15, -1.05]]) {
    const w = group(x, 0.45, z);
    const tire = cyl(0.45, 0.45, 0.3, MAT.sole, 0, 0, 0, 20);
    tire.rotation.z = Math.PI / 2;
    const hub = cyl(0.2, 0.2, 0.32, MAT.metal, 0, 0, 0, 12);
    hub.rotation.z = Math.PI / 2;
    w.add(tire, hub);
    t.add(w);
    wheels.push(w);
  }
  const brush = group(0, 0.3, 1.75);
  const roll = cyl(0.3, 0.3, 2.3, MAT.bristle, 0, 0, 0, 14);
  roll.rotation.z = Math.PI / 2;
  brush.add(roll);
  for (let i = 0; i < 6; i++) { const s = box(2.32, 0.05, 0.05, MAT.dark); s.rotation.x = (i / 6) * Math.PI; brush.add(s); }
  t.add(brush, box(2.4, 0.1, 0.5, MAT.hivis, 0, 0.62, 1.7));
  const beacon = mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a1a }), 0.8, 1.62, -0.7);
  t.add(beacon, cyl(0.03, 0.03, 0.6, MAT.metal, 0.8, 1.32, -0.7));
  t.userData = { seat: 0.13, wheels, brush, beacon };
  return t;
}

function makeDrone() {
  const t = new THREE.Group();
  const d = group(0, 5, 0);
  d.add(box(0.7, 0.18, 0.7, MAT.hivis));
  d.add(sph(0.22, MAT.dark, 0, 0.12, 0));
  d.add(box(0.12, 0.06, 0.02, MAT.led, 0, 0.0, 0.36));
  const rotors = [];
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
    const arm = box(0.62, 0.05, 0.06, MAT.dark, x / 2, 0.02, z / 2);
    arm.rotation.y = Math.atan2(-z, x);
    d.add(arm, cyl(0.06, 0.06, 0.1, MAT.dark, x, 0.08, z));
    const r = group(x, 0.14, z);
    r.add(box(0.62, 0.01, 0.06, MAT.joint), box(0.06, 0.01, 0.62, MAT.joint));
    r.add(mesh(new THREE.CircleGeometry(0.33, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false })));
    d.add(r);
    rotors.push(r);
  }
  const beam = mesh(new THREE.ConeGeometry(3.2, 5, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9a40, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }), 0, -2.6, 0);
  d.add(beam);
  t.add(d);
  t.userData = { drone: d, rotors };
  return t;
}

function makeLaser() {
  const t = new THREE.Group();
  const add = THREE.AdditiveBlending;
  const core = mesh(new THREE.CylinderGeometry(0.18, 0.18, 3000, 10, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 5, 3), transparent: true, opacity: 0.8, blending: add, depthWrite: false }), 0, 1500, 0);
  const glow = mesh(new THREE.CylinderGeometry(0.8, 0.8, 3000, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.8, 0.1), transparent: true, opacity: 0.35, blending: add, depthWrite: false }), 0, 1500, 0);
  const spot = mesh(new THREE.RingGeometry(0.5, 3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.6, blending: add, depthWrite: false }), 0, 0.08, 0);
  t.add(core, glow, spot);
  t.userData = { core, glow, spot };
  return t;
}

// Herramienta en la mano: control remoto pequeño
export function makeRemote() {
  const g = new THREE.Group();
  g.add(box(0.1, 0.16, 0.04, MAT.dark, 0, -0.08, 0.05));
  g.add(box(0.06, 0.04, 0.01, MAT.led, 0, -0.05, 0.075));
  g.add(cyl(0.008, 0.008, 0.18, MAT.metal, 0.03, 0.06, 0.05));
  return g;
}

// Cambia los colores del traje (los materiales se comparten entre quienes llevan el mismo)
const suitMats = {};
export function setSuit(av, id, root = av.userData.hips) {
  if (!SUITS[id] || av.userData.suit === id) return;
  av.userData.suit = id;
  const m = suitMats[id] ||= (() => {
    const { c, metal } = SUITS[id], mk = metal ? P : L;
    return id === 'clasico' ? [MAT.suit, MAT.suitShade, MAT.hivis] : [mk(c[0]), mk(c[1]), L(c[2], { emissive: c[2], emissiveIntensity: 0.12 })];
  })();
  const slot = (x) => [MAT.suit, MAT.suitShade, MAT.hivis].indexOf(x);
  root.traverse((o) => {
    if (!o.isMesh || o.userData.noSuit) return;
    o.userData.slot ??= slot(o.material);
    if (o.userData.slot >= 0) o.material = m[o.userData.slot];
  });
}
const castAll = (g) => g.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.material.isMeshBasicMaterial) o.castShadow = o.receiveShadow = true; });

export function setAvatarTool(av, id) {
  const u = av.userData;
  if (u.tool === id) return;
  if (u.toolObj) av.remove(u.toolObj);
  if (u.inHand) u.inHand.parent.remove(u.inHand);
  u.tool = id;
  u.toolObj = null;
  u.inHand = null;
  if (id === 'escoba') { u.inHand = makeBroom(); u.inHand.scale.setScalar(0.8); }
  else if (id === 'aspiradora') {
    u.inHand = makeNozzle();
    u.toolObj = new THREE.Group();
    const tank = cyl(0.17, 0.17, 0.62, MAT.hivis, 0, 1.55, -0.55, 18);
    u.toolObj.add(tank, cyl(0.175, 0.175, 0.05, MAT.reflect, 0, 1.7, -0.55, 18), cyl(0.12, 0.12, 0.05, MAT.dark, 0, 1.88, -0.55));
    const hose = new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, 1.3, -0.6), new THREE.Vector3(0.45, 1.0, -0.35), new THREE.Vector3(0.5, 0.95, 0.05), new THREE.Vector3(0.42, 1.0, 0.3)]);
    u.toolObj.add(new THREE.Mesh(new THREE.TubeGeometry(hose, 24, 0.035, 8), MAT.dark));
  } else if (id === 'barredora') u.toolObj = makeRover();
  else if (id === 'dron') { u.toolObj = makeDrone(); u.inHand = makeRemote(); }
  else if (id === 'laser') { u.toolObj = makeLaser(); u.inHand = makeRemote(); }
  if (u.toolObj) av.add(u.toolObj);
  if (u.inHand) { u.armR.hand.add(u.inHand); u.inHand.traverse((o) => { o.userData.noSuit = true; }); castAll(u.inHand); }
  if (u.toolObj) castAll(u.toolObj);
  u.seat = u.toolObj?.userData.seat ? 1 : 0;
}

// ---------- Animación ----------
const damp = (cur, target, k) => cur + (target - cur) * k;

// speed: m/s sobre el suelo · air: metros en el aire · cleaning: herramienta encendida
export function animateAvatar(av, speed, air, cleaning, dt, t, emote = '') {
  const u = av.userData;
  if (emote !== u.emote) { u.emote = emote; u.emoteT = 0; }
  u.emoteT = (u.emoteT || 0) + dt;
  // llama del propulsor: visible mientras sube o flota alto
  u.jets.visible = !!u.thrust;
  if (u.thrust) u.jets.scale.y = 0.7 + Math.random() * 0.6;
  const k = Math.min(1, dt * 10);
  u.speed = damp(u.speed, speed, Math.min(1, dt * 6));
  const s = u.speed;
  const walk = u.seat ? 0 : Math.min(1, s / 3);
  // paso de astronauta: zancadas largas y lentas, con saltito
  u.phase += dt * (1.2 + Math.min(s, 8) * 0.9);
  const ph = u.phase;
  const sw = Math.sin(ph), cw = Math.cos(ph);
  const flying = air > 0.15;

  let hipY = 0.95, torsoX = 0, lean = 0;
  const L = u.legL, R = u.legR, AL = u.armL, AR = u.armR;
  let lHip = 0, rHip = 0, lKnee = 0, rKnee = 0, lArm = 0, rArm = 0, lElb = -0.15, rElb = -0.15, rArmZ = 0, lArmZ = 0.12;

  if (u.seat) {
    // sentado en la barredora, manos al volante
    hipY = 1.12;
    lHip = rHip = -1.45; lKnee = rKnee = 1.45;
    lArm = rArm = -1.0; lElb = rElb = -0.7; lArmZ = 0.25; rArmZ = -0.25;
    torsoX = Math.sin(t * 7) * 0.015 * Math.min(1, s);
  } else if (flying) {
    lHip = -0.5; rHip = -0.2; lKnee = 0.9; rKnee = 0.5;
    lArm = rArm = -0.4; lArmZ = 0.5; rArmZ = -0.5;
  } else {
    lHip = sw * 0.55 * walk; rHip = -sw * 0.55 * walk;
    lKnee = Math.max(0, -cw) * 0.9 * walk + 0.05; rKnee = Math.max(0, cw) * 0.9 * walk + 0.05;
    lArm = -sw * 0.45 * walk; rArm = sw * 0.45 * walk;
    hipY = 0.95 + Math.abs(cw) * 0.07 * walk - 0.03 * walk + Math.sin(t * 1.6) * 0.006;
    lean = 0.12 * walk;
  }

  // brazo derecho según la herramienta
  const tool = u.tool;
  let hipsRotY = 0, hipsZ = 0, headY = 0, torsoZ = 0;
  const em = !u.seat && !flying && walk < 0.3 ? emote : '';
  if (!u.seat && !flying && !em) {
    if (tool === 'escoba' || tool === 'aspiradora') {
      // barrer: brazo adelante, la escoba va de lado a lado
      const sweep = cleaning ? Math.sin(t * (tool === 'escoba' ? 5 : 3)) : 0;
      rArm = -0.55; rElb = -0.35; rArmZ = -0.15 + sweep * 0.25;
      lArm = -0.65; lElb = -0.6; lArmZ = -0.35;
      if (u.inHand) {
        u.inHand.rotation.x = 0.55; u.inHand.rotation.z = sweep * 0.15;
        if (u.inHand.userData.brush) u.inHand.userData.brush.rotation.z = -Math.cos(t * 5) * 0.35 * (cleaning ? 1 : 0);
      }
    } else if (tool === 'dron' || tool === 'laser') {
      rArm = -1.1; rElb = -0.5; rArmZ = -0.1;
      if (u.inHand) u.inHand.rotation.x = 1.2;
    }
  }

  // gestos y bailes
  if (em) {
    const e = u.emoteT;
    if (u.inHand) u.inHand.rotation.set(0.3, 0, 0);
    if (em === 'saludar') {
      rArm = -0.3; rArmZ = -2.55 + Math.sin(e * 9) * 0.35; rElb = -0.35;
      lArm = 0; lArmZ = 0.12; headY = -0.25;
    } else if (em === 'aplaudir') {
      const c = (Math.sin(e * 13) + 1) * 0.5;
      lArm = rArm = -1.25; lElb = rElb = -0.55;
      lArmZ = -0.15 - c * 0.35; rArmZ = 0.15 + c * 0.35;
      hipY = 0.95 + Math.abs(Math.sin(e * 6.5)) * 0.03;
    } else if (em === 'senalar') {
      rArm = -1.75; rArmZ = 0.1; rElb = 0; lArm = 0.1; lArmZ = 0.7; lElb = -1.3; headY = 0.1;
      torsoX = -0.08;
    } else if (em === 'robot') {
      const b = Math.floor(e * 2.4);
      const st = b % 4;
      lArm = st === 0 || st === 3 ? -1.57 : 0; rArm = st === 1 || st === 2 ? -1.57 : 0;
      lElb = st % 2 ? -1.57 : 0; rElb = st % 2 ? 0 : -1.57;
      lArmZ = 0.1; rArmZ = -0.1;
      headY = [0.5, 0, -0.5, 0][st]; hipsRotY = [0, 0.4, 0, -0.4][st];
      hipY = 0.95 - (b % 2) * 0.06; lKnee = rKnee = (b % 2) * 0.15;
    } else if (em === 'moonwalk') {
      const q = e * 3.2, a = Math.sin(q), c = Math.cos(q);
      lHip = a * 0.3; rHip = -a * 0.3;
      lKnee = Math.max(0, a) * 0.8; rKnee = Math.max(0, -a) * 0.8;
      hipsZ = ((e * 0.5) % 1) * -0.6 + 0.3; // se desliza hacia atrás en bucle
      lArm = a * 0.4; rArm = -a * 0.4; lArmZ = 0.2; rArmZ = -0.2;
      hipY = 0.93 + Math.abs(c) * 0.03; torsoX = 0.1; headY = Math.sin(q * 0.5) * 0.2;
    } else if (em === 'giro') {
      const k2 = Math.min(1, e / 3);
      hipsRotY = (k2 * k2 * (3 - 2 * k2)) * Math.PI * 4;
      rArm = -1.3; rElb = -0.2; rArmZ = -0.4; lArm = 0; lArmZ = 1.3; lElb = 0;
      hipY = 0.95 + Math.sin(k2 * Math.PI) * 0.15;
      lHip = -0.3; lKnee = 0.6;
      if (u.inHand) u.inHand.rotation.set(1.4, 0, 0);
    } else if (em === 'sentarse') {
      hipY = 0.24; lHip = rHip = -1.45; lKnee = 0.25; rKnee = 0.6;
      lArm = rArm = 0.55; lElb = rElb = 0; lArmZ = 0.3; rArmZ = -0.3; torsoX = -0.2;
      headY = Math.sin(t * 0.3) * 0.4;
    }
    lean = 0;
  }
  const ry = Math.atan2(Math.sin(u.hips.rotation.y), Math.cos(u.hips.rotation.y));
  u.hips.rotation.y = em === 'giro' || em === 'robot' ? hipsRotY : damp(ry, 0, k);
  u.hips.position.z = em === 'moonwalk' ? hipsZ : damp(u.hips.position.z, 0, k);
  u.head.rotation.y = damp(u.head.rotation.y, headY, k);
  u.torso.rotation.z = damp(u.torso.rotation.z, torsoZ, k);
  u.hips.position.y = damp(u.hips.position.y, hipY, k);
  u.torso.rotation.x = damp(u.torso.rotation.x, lean + torsoX, k);
  u.torso.rotation.y = Math.sin(ph) * 0.08 * walk;
  u.head.rotation.x = damp(u.head.rotation.x, -lean * 0.6, k);
  L.hip.rotation.x = damp(L.hip.rotation.x, lHip, k);
  R.hip.rotation.x = damp(R.hip.rotation.x, rHip, k);
  L.knee.rotation.x = damp(L.knee.rotation.x, lKnee, k);
  R.knee.rotation.x = damp(R.knee.rotation.x, rKnee, k);
  L.ankle.rotation.x = -(L.hip.rotation.x + L.knee.rotation.x) * 0.5;
  R.ankle.rotation.x = -(R.hip.rotation.x + R.knee.rotation.x) * 0.5;
  AL.shoulder.rotation.x = damp(AL.shoulder.rotation.x, lArm, k);
  AR.shoulder.rotation.x = damp(AR.shoulder.rotation.x, rArm, k);
  AL.shoulder.rotation.z = damp(AL.shoulder.rotation.z, lArmZ, k);
  AR.shoulder.rotation.z = damp(AR.shoulder.rotation.z, rArmZ, k);
  AL.elbow.rotation.x = damp(AL.elbow.rotation.x, lElb, k);
  AR.elbow.rotation.x = damp(AR.elbow.rotation.x, rElb, k);

  // piezas animadas de las herramientas
  const d = u.toolObj?.userData;
  if (!d) return;
  if (d.wheels) {
    for (const w of d.wheels) w.rotation.x += (s / 0.45) * dt;
    d.brush.rotation.x += (cleaning ? 14 : 0) * dt;
    d.beacon.material.color.setHSL(0.07, 1, 0.35 + 0.25 * Math.max(0, Math.sin(t * 8)));
  }
  if (d.drone) {
    d.drone.position.y = 5 + Math.sin(t * 2) * 0.25;
    d.drone.rotation.z = Math.sin(t * 1.3) * 0.05;
    for (const r of d.rotors) r.rotation.y += dt * 40;
  }
  if (d.core) {
    const on = cleaning ? 1 : 0.15;
    d.core.material.opacity = on * (0.7 + 0.2 * Math.sin(t * 30));
    d.glow.material.opacity = on * (0.2 + 0.08 * Math.sin(t * 9));
    d.spot.material.opacity = on * 0.45;
    d.spot.rotation.y += dt * 2;
    const sc = 1 + 0.15 * Math.sin(t * 6);
    d.spot.scale.set(sc, 1, sc);
  }
}
