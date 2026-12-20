// El astronauta limpiador: un muñeco articulado hecho con piezas de Three.js
// (cadera, torso, cabeza, brazos y piernas con codo y rodilla) y sus animaciones:
// caminar a saltitos lunares, barrer, ir sentado en la barredora y saltar.
// El modelo mira hacia +Z, con Y hacia arriba y los pies en y = 0.
import * as THREE from 'three';

const L = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const P = (color, o = {}) => new THREE.MeshPhongMaterial({ color, ...o });
const MAT = {
  suit: L(0xeeebe4),
  suitShade: L(0xd6d2c8),
  joint: L(0x9aa1ab),
  glove: L(0xb8bec7),
  boot: L(0x5b616b),
  sole: L(0x24272c),
  dark: L(0x2b2f36),
  hivis: L(0xff7a1a, { emissive: 0x3a1500 }),
  reflect: P(0xe9eef5, { emissive: 0x30343a, specular: 0xffffff, shininess: 80 }),
  visor: P(0x1d1408, { specular: 0xffd27a, shininess: 120, emissive: 0x120a00 }),
  gold: P(0xc8962e, { specular: 0xffe3a0, shininess: 60 }),
  lamp: new THREE.MeshBasicMaterial({ color: 0xfff6d8 }),
  led: new THREE.MeshBasicMaterial({ color: 0x5cff8a }),
  ledRed: new THREE.MeshBasicMaterial({ color: 0xff4a3a }),
  metal: P(0xa8afb8, { specular: 0xffffff, shininess: 50 }),
  wood: L(0x7a5232),
  bristle: L(0xd9b45a),
  glass: new THREE.MeshPhongMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.35, shininess: 100, specular: 0xffffff }),
};

// ---------- Piezas ----------
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const cap = (r, len, mat, x, y, z) => mesh(new THREE.CapsuleGeometry(r, len, 4, 14), mat, x, y, z);
const cyl = (r1, r2, h, mat, x, y, z, seg = 16) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z);
const sph = (r, mat, x, y, z) => mesh(new THREE.SphereGeometry(r, 20, 14), mat, x, y, z);
const ring = (r, t, mat, x, y, z) => mesh(new THREE.TorusGeometry(r, t, 8, 24), mat, x, y, z);
const group = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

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

  root.userData = {
    hips, torso, head, armL, armR, legL, legR,
    tool: null, toolObj: null, inHand: null,
    phase: Math.random() * 6, speed: 0, seat: 0,
  };
  return root;
}

// ---------- Herramientas ----------
function makeBroom() {
  const g = new THREE.Group();
  g.add(cyl(0.022, 0.022, 1.35, MAT.wood, 0, -0.55, 0));
  g.add(cyl(0.03, 0.03, 0.12, MAT.hivis, 0, 0.05, 0));
  const head = group(0, -1.25, 0);
  head.add(box(0.5, 0.08, 0.1, MAT.hivis));
  head.add(box(0.48, 0.16, 0.07, MAT.bristle, 0, -0.11, 0));
  g.add(head);
  return g;
}
function makeNozzle() {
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
  const core = mesh(new THREE.CylinderGeometry(0.18, 0.18, 3000, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe0c0, transparent: true, opacity: 0.8, blending: add, depthWrite: false }), 0, 1500, 0);
  const glow = mesh(new THREE.CylinderGeometry(0.8, 0.8, 3000, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5a08, transparent: true, opacity: 0.35, blending: add, depthWrite: false }), 0, 1500, 0);
  const spot = mesh(new THREE.RingGeometry(0.5, 3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.6, blending: add, depthWrite: false }), 0, 0.08, 0);
  t.add(core, glow, spot);
  t.userData = { core, glow, spot };
  return t;
}

// Herramienta en la mano: control remoto pequeño
function makeRemote() {
  const g = new THREE.Group();
  g.add(box(0.1, 0.16, 0.04, MAT.dark, 0, -0.08, 0.05));
  g.add(box(0.06, 0.04, 0.01, MAT.led, 0, -0.05, 0.075));
  g.add(cyl(0.008, 0.008, 0.18, MAT.metal, 0.03, 0.06, 0.05));
  return g;
}

export function setAvatarTool(av, id) {
  const u = av.userData;
  if (u.tool === id) return;
  if (u.toolObj) av.remove(u.toolObj);
  if (u.inHand) u.inHand.parent.remove(u.inHand);
  u.tool = id;
  u.toolObj = null;
  u.inHand = null;
  if (id === 'escoba') u.inHand = makeBroom();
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
  if (u.inHand) u.armR.hand.add(u.inHand);
  u.seat = u.toolObj?.userData.seat ? 1 : 0;
}

// ---------- Animación ----------
const damp = (cur, target, k) => cur + (target - cur) * k;

// speed: m/s sobre el suelo · air: metros en el aire · cleaning: herramienta encendida
export function animateAvatar(av, speed, air, cleaning, dt, t) {
  const u = av.userData;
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
  if (!u.seat && !flying) {
    if (tool === 'escoba' || tool === 'aspiradora') {
      // barrer: brazo adelante, la escoba va de lado a lado
      const sweep = cleaning ? Math.sin(t * (tool === 'escoba' ? 5 : 3)) : 0;
      rArm = -0.55; rElb = -0.35; rArmZ = -0.15 + sweep * 0.25;
      lArm = -0.65; lElb = -0.6; lArmZ = -0.35;
      if (u.inHand) { u.inHand.rotation.x = 0.55; u.inHand.rotation.z = sweep * 0.15; }
    } else if (tool === 'dron' || tool === 'laser') {
      rArm = -1.1; rElb = -0.5; rArmZ = -0.1;
      if (u.inHand) u.inHand.rotation.x = 1.2;
    }
  }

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
