// Old Blue: paper pop-up book, 9:16. Scene setup + timeline + render(t) (deterministic: a pure function of t)
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp, lerp, seg, ss, eio, eo, back, spring, mulberry, track, TAU } from './js/lib.js';
import * as A from './js/art.js';
import * as D from './js/props.js';
import { makeBook, texOf, BW, BD, PG } from './js/book.js';
import { cutMesh, blobShadow, thread } from './js/cutmesh.js';
import { makePost } from './js/post.js';
import { WORDS } from './words.js';

const W = 1080, H = 1920, DUR = +(new URLSearchParams(location.search).get('dur') || 39.0);
const ASSET = '/core/assets/polyhaven/';
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').appendChild(renderer.domElement);
const OX = document.getElementById('ov').getContext('2d');
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(30, W / H, .004, 30);
const post = makePost(renderer, scene, cam, W, H);
post.dof.gat.material.uniforms.res.value.set(W, H);

// ---------- Assets ----------
await Promise.all(['600 80px Fredoka', '700 80px Fredoka', '80px "Lilita One"', '80px "IM Fell English"', 'italic 80px "IM Fell English"'].map(f => document.fonts.load(f, 'Aa1980')));
const hdr = await new RGBELoader().loadAsync(ASSET + 'lythwood_lounge_2k.hdr'); hdr.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = hdr; scene.background = hdr; scene.backgroundBlurriness = .25;
scene.backgroundRotation.set(0, 2.3, 0); scene.environmentRotation.set(0, 2.3, 0);
const tl = new THREE.TextureLoader();
const wt = n => { const t = tl.load(ASSET + `walnut_${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.2, 1.4); t.anisotropy = 12; return t; };
const wdiff = wt('diff'); wdiff.colorSpace = THREE.SRGBColorSpace;
const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, .04, 1.7), new THREE.MeshStandardMaterial({ map: wdiff, normalMap: wt('nor'), roughnessMap: wt('rough'), color: '#c9a88a', envMapIntensity: .8 }));
desk.position.set(0, -.02, .25); desk.receiveShadow = true; scene.add(desk);
const gl = new GLTFLoader();
async function prop(name, x, z, s, ry) {
  const m = (await gl.loadAsync(ASSET + `${name}/${name}.gltf`)).scene; m.position.set(x, 0, z); m.scale.setScalar(s); m.rotation.y = ry;
  m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(m); return m;
}
const lamp = await prop('desk_lamp_arm_01', -.347, .51, .55, -.76);
lamp.traverse(o => { if (o.isMesh && o.material.name.includes('light')) { o.material = o.material.clone(); o.material.emissive = new THREE.Color('#ffd9a0'); o.material.emissiveIntensity = 6; } });


// ---------- Book ----------
const book = makeBook(A.coverArt(BW, BD)); scene.add(book.root);
book.setOpen(Math.PI / 2);
const P = A.pageArt(BW, BD), T = {};
for (const k in P) T[k] = texOf(P[k]);
T.blank = texOf((() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#f5eedc'; x.fillRect(0, 0, 1024, 700); return c; })());
const S = book.stage;
// dusk overlay on the backdrop
const duskMat = new THREE.MeshStandardMaterial({ map: T.duskA, transparent: true, opacity: 0, roughness: .92, depthWrite: false });
const dusk = new THREE.Mesh(new THREE.PlaneGeometry(BW - .006, BD - .004), duskMat); dusk.position.set(0, BD / 2, .0008); book.sky.add(dusk);

// ---------- Pop-up pieces ----------
const POPS = [];
const texCache = new Map();
const tx = item => { if (!texCache.has(item)) texCache.set(item, texOf(item.c)); return texCache.get(item); };
function pop(item, x, y, z, o = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const inner = new THREE.Group(); g.add(inner);
  const m = cutMesh(item, { tex: tx(item), backCol: o.backCol }); inner.add(m);
  (o.parent || S).add(g);
  const r = { g, inner, m, t0: o.t0, tf: o.tf ?? 1e9, dir: o.dir ?? (z > .15 ? -1 : 1), sway: o.sway || 0, ph: o.ph ?? x * 40 };
  POPS.push(r); return r;
}
const popK = (r, t) => Math.min(back(seg(t, r.t0, r.t0 + .55), 1.7), 1 - ss(seg(t, r.tf, r.tf + .4)));
function updatePops(t) {
  for (const r of POPS) { const k = popK(r, t); r.g.visible = k > .002; if (!r.g.visible) continue; r.g.rotation.x = r.dir * Math.PI / 2 * (1 - k); if (r.sway) r.inner.rotation.z = Math.sin(t * 1.6 + r.ph) * r.sway * k; }
}

// timing (seconds; matched to the voice words in words.js)
const LEAF = [.4, 1.5];                      // opening curl
const TURN = [15.85, 17.05];                 // page turn to the biologist spread
const CLOSE = [28.55, 30.0];                 // half-close and re-open on the island
const FOLD_A = 15.45, RISE_B = 16.75, FOLD_B = 28.4, RISE_C = 29.75;

// art
const ART = {
  robin: A.robin(), ob: A.robin({ band: true, old: true }), tit: A.robin({ tit: true }), bio: A.biologist(), nest: A.nest(), egg: A.egg(),
  stumpA: A.stump(.04, .026), stumpB: A.stump(.042, .02), board: {}, post: A.post(.036), name: A.nameSign(), bulb: A.bulb(),
  hillG: D.hill(.21, .075, '#8fbf5f', '#6f9e45', 3, { bumps: 2 }), hillO: D.hill(.19, .06, '#d1a463', '#a97c42', 7, { bumps: 2, tufts: 4 }),
  tree: D.lolliTree(.075, '#4f9a4a', '#3c7d39', 5), tree2: D.lolliTree(.06, '#5aa84f', '#428a3c', 9), bush: D.bush(.05, .022, '#5aa84f', '#428a3c', 4), bush2: D.bush(.04, .018, '#4f9a4a', '#3c7d39', 8, '#e8513f'),
  waves: D.waveStrip(.43, .01, '#4a90c8', '#3a75a8', 3, 14), pine: D.pine(.07, '#4f8f46', '#3a7036', 4), fern: D.fern(.028, 6),
};
const BOARD_VALUES = [['1980', ''], ['5', 'quedan'], ['12', ''], ['30', ''], ['55', ''], ['90', ''], ['130', ''], ['175', ''], ['220', ''], ['265', ''], ['300', 'hoy']];
BOARD_VALUES.forEach(([n, c]) => ART.board[n] = A.counterBoard(n, c));

// scenery for the island spreads (A and C)
function island(t0, tf) {
  pop(ART.hillG, -.08, 0, .025, { t0: t0, tf }); pop(ART.hillO, .1, 0, .035, { t0: t0 + .06, tf });
  pop(ART.tree, -.15, 0, .07, { t0: t0 + .14, tf, sway: .02 }); pop(ART.tree2, .155, 0, .08, { t0: t0 + .18, tf, sway: .02 });
  pop(ART.bush, -.125, 0, .135, { t0: t0 + .26, tf }); pop(ART.bush2, .135, 0, .14, { t0: t0 + .3, tf });
  pop(ART.waves, 0, 0, .288, { t0: t0 + .42, tf, dir: -1 });
}
island(1.15, FOLD_A); island(RISE_C, 1e9);

// counter sign (post + flipping board)
function counter(x, z, t0, tf) {
  const p = pop(ART.post, x, 0, z, { t0, tf });
  const board = new THREE.Group(); board.position.set(0, .036, .0015); p.inner.add(board);
  const pivot = new THREE.Group(); board.add(pivot);
  const faces = {}; for (const [n] of BOARD_VALUES) { const m = cutMesh(ART.board[n], { tex: tx(ART.board[n]) }); m.visible = false; m.position.y = .002; pivot.add(m); faces[n] = m; }
  return { p, pivot, faces };
}
const CNT_A = counter(-.045, .085, 1.45, FOLD_A), CNT_C = counter(-.025, .07, RISE_C + .3, 1e9);
// value schedule: [time of flip, value]
const FLIPS_A = [[0, '1980'], [2.62, '5']];
const FLIPS_C = [[0, '5']]; { const vals = BOARD_VALUES.slice(2).map(v => v[0]); vals.forEach((v, i) => FLIPS_C.push([31.2 + 1.05 * eo(i / (vals.length - 1)), v])); }
function updCounter(C, flips, t) {
  let i = 0; while (i + 1 < flips.length && t >= flips[i + 1][0]) i++;
  const tf = flips[i][0], dt = t - tf, d = .09;
  let ang = 0, show = flips[i][1];
  if (i > 0 && dt < d) { const u = dt / d; if (u < .5) { show = flips[i - 1][1]; ang = u * 2 * Math.PI / 2; } else ang = -(1 - u) * 2 * Math.PI / 2; }
  for (const n in C.faces) C.faces[n].visible = n === show;
  C.pivot.rotation.x = ang;
}

// ---------- Spread A: five robins ----------
const RA = [[-.075, .19], [-.04, .17], [-.005, .2], [.03, .17], [.065, .19]];
const robinsA = RA.map(([x, z], i) => { const r = pop(i === 2 ? ART.ob : ART.robin, x, 0, z, { t0: 2.62 + [2, 1, 0, 3, 4][i] * .1, tf: FOLD_A + .05, dir: -1 }); r.sh = blobShadow(.016, .35); S.add(r.sh); return r; });
const nestA = pop(ART.nest, .04, 0, .225, { t0: 11.8, tf: FOLD_A + .1, dir: -1 });
const eggA = cutMesh(ART.egg, { tex: tx(ART.egg) }); eggA.position.set(0, .007, -.004); nestA.inner.add(eggA);
const hop = (t, a, b, h) => Math.sin(Math.PI * seg(t, a, b)) * h;
const flipTo = (t, a, from, to) => lerp(from, to, ss(seg(t, a, a + .22)));
function robinA(i, t) {
  let dx = 0, dz = 0, y = 0, face = 1;
  if (i === 2) {
    dz = .03 * ss(seg(t, 5.7, 6.15)); y = hop(t, 5.7, 5.93, .006) + hop(t, 5.93, 6.15, .006);
    const m = ss(seg(t, 12.35, 12.8)); dx += .045 * m; dz += (-.008) * m; y += .006 * m + hop(t, 12.35, 12.8, .012);
    const o = ss(seg(t, 13.65, 14.05)); dx += (-.052) * o; dz += (.006) * o; y += -.006 * o + hop(t, 13.65, 14.05, .012);
  } else {
    const away = i < 2 ? -1 : 1; dx = away * .006 * ss(seg(t, 5.8, 6.1)); y = hop(t, 5.8, 6.05, .004);
    if (i > 2) face = flipTo(t, 5.85, 1, -1);
  }
  return { dx, dz, y, face };
}

// ---------- Spread B: the biologist ----------
const OBN = [-.06, .12], FON = [.06, .235];
const stOB = pop(ART.stumpA, OBN[0], 0, OBN[1], { t0: RISE_B + .1, tf: FOLD_B });
const stFO = pop(ART.stumpB, FON[0], 0, FON[1], { t0: RISE_B + .2, tf: FOLD_B, dir: -1 });
const nOB = pop(ART.nest, OBN[0], .026, OBN[1] + .002, { t0: RISE_B + .3, tf: FOLD_B });
const nFO = pop(ART.nest, FON[0], .02, FON[1] + .002, { t0: RISE_B + .4, tf: FOLD_B, dir: -1 });
const bio = pop(ART.bio, .02, 0, .115, { t0: RISE_B + .6, tf: FOLD_B });
pop(ART.pine, -.15, 0, .05, { t0: RISE_B, tf: FOLD_B, sway: .015 }); pop(ART.tree, .155, 0, .06, { t0: RISE_B + .05, tf: FOLD_B, sway: .02 });
pop(ART.bush, -.13, 0, .2, { t0: RISE_B + .15, tf: FOLD_B, dir: -1 }); pop(ART.bush2, .14, 0, .16, { t0: RISE_B + .2, tf: FOLD_B, dir: -1 });
pop(ART.fern, -.02, 0, .25, { t0: RISE_B + .3, tf: FOLD_B, dir: -1 }); pop(ART.fern, .12, 0, .26, { t0: RISE_B + .35, tf: FOLD_B, dir: -1 });
const obB = pop(ART.ob, OBN[0] - .036, 0, OBN[1] + .01, { t0: RISE_B + .5, tf: FOLD_B }); obB.sh = blobShadow(.016, .35); S.add(obB.sh);
const titB = pop(ART.tit, FON[0] + .038, 0, FON[1] + .006, { t0: 22.7, tf: FOLD_B, dir: -1 }); titB.sh = blobShadow(.015, .35); S.add(titB.sh);
// eggs: each travels on a string from her nest to the foster nest
const EGGS = [{ app: RISE_B + .3, lift: 20.5, land: 22.3, slot: -.009 }, { app: 26.3, lift: 26.95, land: 27.6, slot: .0 }, { app: 27.64, lift: 27.72, land: 28.3, slot: .009 }];
for (const e of EGGS) {
  e.g = new THREE.Group(); S.add(e.g);
  e.m = cutMesh(ART.egg, { tex: tx(ART.egg) }); e.g.add(e.m);
  e.th = thread(.35); e.th.position.y = .014; e.g.add(e.th);
}
const P0 = new THREE.Vector3(OBN[0], .026 + .007, OBN[1] - .002), PB = n => new THREE.Vector3(FON[0] + n, .02 + .007, FON[1] - .002);
function eggPos(e, t) {
  const p1 = PB(e.slot), u = seg(t, e.lift, e.land), lift = .02;
  if (t < e.lift) return { p: P0.clone(), string: 0 };
  const a = Math.min(u / .2, 1), b = clamp((u - .2) / .65), c = clamp((u - .85) / .15);
  const p = P0.clone(); p.y += lift * eo(a);
  const bb = eio(b); p.x = lerp(P0.x, p1.x, bb); p.z = lerp(P0.z, p1.z, bb); p.y += Math.sin(Math.PI * bb) * .045 + (p1.y - P0.y) * bb;
  p.y -= lift * eio(c);
  return { p, string: 1 - seg(t, e.land + .05, e.land + .35), swing: Math.sin((t - e.lift) * 9) * .25 * (1 - c) };
}
// idea bulb above the biologist
const bulbG = new THREE.Group(); S.add(bulbG);
const bulbM = cutMesh(ART.bulb, { tex: tx(ART.bulb) }); bulbG.add(bulbM);
const bulbTh = thread(.3); bulbTh.position.y = .0; bulbG.add(bulbTh);
const bulbGlow = new THREE.PointLight('#ffd27a', 0, .15, 2); bulbG.add(bulbGlow); bulbGlow.position.set(0, -.017, .01);

// ---------- Spread C: the crowded island ----------
const CROWD = [];
{
  const R = mulberry(77);
  for (let z = .075; z <= .26; z += .026) for (let x = -.19; x <= .19; x += .03) {
    const jx = x + (R() - .5) * .016, jz = z + (R() - .5) * .01;
    const ex = jx / .2, ez = (jz - .14) / .125; if (ex * ex + ez * ez > 1) continue;
    if (Math.hypot(jx, (jz - .235) * 1.4) < .045 || (Math.abs(jx) < .055 && jz > .19)) continue;   // room around Old Blue
    if (Math.hypot(jx + .025, jz - .07) < .03) continue;            // the counter post
    if (Math.abs(jx) > .11 && jz < .1) continue;                    // trees
    CROWD.push({ x: jx, z: jz, s: .72 + R() * .14, face: R() < .5 ? 1 : -1, ph: R() * TAU });
  }
}
const crowd = CROWD.map(c => { const r = pop(ART.robin, c.x, 0, c.z, { t0: 30.0 + (c.z - .075) / .185 * .85 + (Math.abs(c.x) * .4), tf: 1e9, dir: -1 }); r.m.scale.setScalar(c.s); r.c = c; return r; });
const obC = pop(ART.ob, 0, 0, .235, { t0: 30.95, tf: 1e9, dir: -1 }); obC.m.scale.setScalar(1.08); obC.sh = blobShadow(.018, .35); S.add(obC.sh);
// the robins turn to face her, in a wave from her outward
const turnT = c => 34.0 + Math.hypot(c.x, (c.z - .235)) * 5.5;

// name sign "OLD BLUE" (drops twice: spread A and the ending)
const nameG = new THREE.Group(); scene.add(nameG);
const nameM = cutMesh(ART.name, { tex: tx(ART.name) }); nameG.add(nameM);
for (const sx of [-.03, .03]) { const th = thread(.3); th.position.set(sx, .009, 0); nameG.add(th); }
const DROPS = [{ t0: 9.0, t1: 11.55, x: -.005, y: PG + .076, z: .215 }, { t0: 34.85, t1: 1e9, x: 0, y: PG + .08, z: .215 }];

// glint on the blue band (additive star)
const glintTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.translate(64, 64); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 7 : 60; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); const g = x.createRadialGradient(0, 0, 0, 0, 0, 40); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const glint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glintTex, color: new THREE.Color(1.6, 2.0, 2.6), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); scene.add(glint);

// ---------- Lights ----------
const lampHead = new THREE.Vector3(-.28, .375, .44);
const spot = new THREE.SpotLight('#fff0dc', 0, 3, .75, .55, 2); spot.position.copy(lampHead); spot.target.position.set(.02, 0, .2);
spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -.00006; spot.shadow.normalBias = .0004; spot.shadow.radius = 5; spot.shadow.camera.near = .05; spot.shadow.camera.far = 2;
scene.add(spot, spot.target);
const sun = new THREE.DirectionalLight('#fff3e0', 0); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.00008; sun.shadow.normalBias = .0003; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -.3, right: .3, top: .3, bottom: -.3, near: .1, far: 3 }); sun.target.position.set(0, .05, .12); scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#cfe6ff', '#caa27a', 0); scene.add(hemi);
function lightsAt(t) {
  const dk = ss(seg(t, 12.2, 14.2)) * (1 - ss(seg(t, TURN[0] + .3, TURN[1])));
  const gold = ss(seg(t, CLOSE[1] - .3, CLOSE[1] + 1.5));
  const closeDim = Math.sin(Math.PI * seg(t, CLOSE[0], CLOSE[1])) * .35;
  return {
    sunI: (2.5 - dk * 1.5 + gold * .2) * (1 - closeDim), sunCol: new THREE.Color('#fff3e0').lerp(new THREE.Color('#ff9f5e'), dk).lerp(new THREE.Color('#fff0cf'), gold),
    sunPos: [.3 - dk * .1, .6 - dk * .3, .75], lampI: .15 + dk * 1.0 + closeDim * 1.2, hemiI: .55 - dk * .3, envI: .35 - dk * .1, dusk: dk,
  };
}

// ---------- Camera: shots of keys [t, pos xyz, target xyz, fov, aperture] ----------
const SH = [
  [[0, 0, .46, .5, 0, .015, .17, 30, 1.2], [1.0, 0, .32, .6, 0, .035, .15, 30, 1.2], [1.8, 0, .2, .64, 0, .05, .13, 30, 1.3], [2.6, 0, .155, .6, -.01, .05, .14, 30, 1.4], [4.4, -.02, .135, .55, -.015, .045, .15, 30, 1.5]],
  [[4.4, -.1, .11, .42, -.06, .047, .18, 30, 3], [6.3, -.012, .1, .45, -.005, .047, .21, 30, 3.5], [8.3, .005, .1, .47, -.005, .047, .22, 30, 3.5]],
  [[8.3, .0, .1, .58, -.005, .05, .23, 30, 5], [11.7, -.005, .09, .5, -.005, .05, .23, 30, 5]],
  [[11.7, .02, .1, .5, .02, .04, .225, 30, 5], [14.6, .03, .09, .45, .03, .038, .225, 30, 5.5], [15.85, .04, .075, .37, .04, .03, .224, 30, 6]],
  [[15.85, .17, .24, .64, -.03, .045, .14, 30, 1.4], [18.0, .12, .19, .56, -.03, .05, .15, 30, 1.6], [20.4, .09, .16, .52, -.015, .05, .16, 30, 2]],
  [[20.4, .26, .31, .5, -.02, .045, .15, 30, 2], [24.7, .24, .29, .48, -.02, .045, .15, 30, 2]],
  [[24.7, 0, .2, .74, 0, .05, .16, 30, 1.5], [28.55, 0, .195, .72, 0, .05, .16, 30, 1.5]],
  [[28.55, 0, .26, .9, 0, .08, .1, 30, 1], [30.0, 0, .14, .66, 0, .05, .14, 30, 1.2]],
  [[30.0, 0, .1, .52, 0, .045, .15, 30, 1.6], [32.0, 0, .15, .62, 0, .05, .14, 30, 1.5], [34.0, 0, .22, .72, 0, .052, .13, 30, 1.2]],
  [[34.0, 0, .12, .6, 0, .045, .2, 30, 3.5], [36.8, 0, .1, .52, 0, .045, .21, 30, 3.5], [39.0, 0, .105, .54, 0, .047, .21, 30, 3.5]],
];
const SHOTS = SH.map(k => ({ t0: k[0][0], f: track(k.map(q => [q[0], q.slice(1)])) }));
function camAt(t) { let s = SHOTS[0]; for (const q of SHOTS) if (t >= q.t0) s = q; const v = s.f(t); return { pos: new THREE.Vector3(v[0], v[1], v[2]), tgt: new THREE.Vector3(v[3], v[4], v[5]), fov: v[6], aper: v[7] }; }

// ---------- Captions: word by word, upper third ----------
const TOK = [];
for (let i = 0; i < WORDS.length; i++) {
  const [w, a, b] = WORDS[i];
  if (w === 'mil' && WORDS[i + 1] && WORDS[i + 1][0] === 'novecientos') { TOK.push(['1980,', a, WORDS[i + 2][2]]); i += 2; continue; }
  if (w === 'trescientos') { TOK.push(['300', a, b]); continue; }
  TOK.push([w, a, b]);
}
const GROUPS = []; { let g = [];
  for (let i = 0; i < TOK.length; i++) { g.push(TOK[i]); const nx = TOK[i + 1], punct = /[,.…]$/.test(TOK[i][0]), gap = nx ? nx[1] - TOK[i][2] : 9;
    if (g.length >= 3 || punct || gap > .3 || !nx) { GROUPS.push(g); g = []; } } }
GROUPS.forEach((g, i) => { g.t0 = g[0][1]; g.t1 = Math.min(g[g.length - 1][2] + .5, GROUPS[i + 1] ? GROUPS[i + 1][0][1] : 1e9); });
window.CUES = GROUPS.map(g => ({ t0: g.t0, t1: g.t1, text: g.map(w => w[0]).join(' ') }));
function drawCaptions(t) {
  const g = GROUPS.find(q => t >= q.t0 && t < q.t1); if (!g) return null;
  const fs = 84; OX.font = `700 ${fs}px Fredoka`; OX.textBaseline = 'alphabetic';
  const shown = g.filter(w => t >= w[1] - .02), sp = fs * .28;
  const widths = g.map(w => OX.measureText(w[0]).width), total = widths.reduce((a, b) => a + b, 0) + sp * (g.length - 1);
  let lines = [[0, g.length]]; if (total > W - 140) { const half = Math.ceil(g.length / 2); lines = [[0, half], [half, g.length]]; }
  const y0 = lines.length > 1 ? 350 : 400;
  lines.forEach(([a, b], li) => {
    const lw = widths.slice(a, b).reduce((p, q) => p + q, 0) + sp * (b - a - 1); let x = (W - lw) / 2; const y = y0 + li * fs * 1.1;
    for (let i = a; i < b; i++) {
      const w = g[i]; if (!shown.includes(w)) { x += widths[i] + sp; continue; }
      const cur = shown[shown.length - 1] === w, k = cur ? back(seg(t, w[1] - .02, w[1] + .14), 2.2) : 1, s = .7 + .3 * k;
      OX.save(); OX.translate(x + widths[i] / 2, y - fs * .35); OX.scale(s, s); OX.translate(-widths[i] / 2, fs * .35);
      OX.globalAlpha = cur ? 1 : .7;
      OX.lineJoin = 'round'; OX.shadowColor = 'rgba(30,15,8,.45)'; OX.shadowBlur = 18; OX.shadowOffsetY = 6;
      OX.lineWidth = 16; OX.strokeStyle = '#3a2418'; OX.strokeText(w[0], 0, 0);
      OX.shadowColor = 'transparent'; OX.fillStyle = '#fff4dc'; OX.fillText(w[0], 0, 0);
      OX.restore(); x += widths[i] + sp;
    }
  });
  return g;
}

// ---------- Sound events (for mix.py) ----------
const EV = [];
EV.push({ t: LEAF[0] + .1, type: 'page', d: LEAF[1] - LEAF[0] }, { t: LEAF[1] - .05, type: 'thump' });
EV.push({ t: TURN[0] + .1, type: 'page', d: TURN[1] - TURN[0] }, { t: TURN[1] - .05, type: 'thump' });
EV.push({ t: CLOSE[0] + .05, type: 'creak', d: 1.2 }, { t: CLOSE[0] + .5, type: 'whoosh' }, { t: CLOSE[1] - .1, type: 'thump' });
{ const pts = POPS.filter(r => r.t0 < DUR).map(r => r.t0 + .12).sort((a, b) => a - b); let last = -9; for (const p of pts) if (p - last > .07) { EV.push({ t: p, type: 'pop' }); last = p; } }
for (const [t] of FLIPS_A.slice(1)) EV.push({ t, type: 'flap' }); for (const [t] of FLIPS_C.slice(1)) EV.push({ t, type: 'flap' });
for (const t of [5.7, 5.93, 12.35, 13.65, 23.66, 26.6]) EV.push({ t: t + .2, type: 'hop' });
for (const d of DROPS) EV.push({ t: d.t0 + .25, type: 'swing' });
EV.push({ t: 10.3, type: 'glint' }, { t: 35.3, type: 'glint' }, { t: 19.74, type: 'ding' });
for (const e of EGGS) { EV.push({ t: e.lift, type: 'tink' }, { t: e.land, type: 'tok' }); if (e.app > 20) EV.push({ t: e.app, type: 'pop' }); }
for (const c of CROWD) EV.push({ t: turnT(c), type: 'card' });
EV.sort((a, b) => a.t - b.t);
window.EV = EV; window.DUR = DUR;

// ---------- Render ----------
const tmp = new THREE.Vector3();
function toScreen(v) { const p = v.clone().project(cam); return [(p.x * .5 + .5) * W, (-p.y * .5 + .5) * H]; }
const robinIdle = (r, t, i) => { r.inner.rotation.z = Math.sin(t * 2.2 + i * 1.7) * .035; };
function placeShadow(r, on) { r.sh.visible = on && r.g.visible; if (r.sh.visible) { r.g.getWorldPosition(tmp); r.sh.position.set(r.g.position.x + r.inner.position.x, .0004, r.g.position.z + r.inner.position.z); const k = popK(r, Tnow); r.sh.scale.setScalar(k * clamp(1 - r.inner.position.y * 30, .4, 1)); } }
let Tnow = 0;

window.render = function (t) {
  Tnow = t;
  // book: opening curl, page turn, half-close
  const half = Math.sin(Math.PI * seg(t, CLOSE[0], CLOSE[1]));
  book.setOpen(Math.PI / 2 - half * .7);
  const spread = t < TURN[0] + .45 ? 0 : t < CLOSE[0] + .72 ? 1 : 2;
  book.groundMat.map = [T.groundA, T.groundB, T.groundA][spread]; book.groundMat.needsUpdate = true;
  book.backMat.map = t < LEAF[1] - .3 ? T.blank : [T.skyA, T.skyB, T.skyA][spread]; book.backMat.needsUpdate = true;
  let leafU = 0, lf = null, lb = null;
  if (t < LEAF[1]) { leafU = eio(seg(t, LEAF[0], LEAF[1] - .3)); lf = T.title; lb = T.skyA; }
  else if (t >= TURN[0] + .45 && t < TURN[1] - .3) { leafU = eio(seg(t, TURN[0] + .45, TURN[1] - .3)); lf = T.groundA; lb = T.skyB; book.backMat.map = T.skyA; }
  if (t < LEAF[0]) { leafU = .001; }
  if (lf) { book.leafFront.material.map = lf; book.leafBack.material.map = lb; book.leafFront.material.emissiveMap = lf; book.leafBack.material.emissiveMap = lb; book.leafFront.material.needsUpdate = book.leafBack.material.needsUpdate = true; }
  book.setLeaf(leafU >= 1 ? 1 : leafU);
  if (t < LEAF[0]) { book.leafFront.visible = book.leafBack.visible = false; book.groundMat.map = T.title; }
  updatePops(t);
  // counters
  updCounter(CNT_A, FLIPS_A, t); updCounter(CNT_C, FLIPS_C, t);
  // spread A robins
  robinsA.forEach((r, i) => { const s = robinA(i, t); r.inner.position.set(s.dx, s.y, s.dz); r.m.scale.x = s.face; robinIdle(r, t, i); placeShadow(r, true); });
  eggA.visible = t > 11.9;
  // spread B
  obB.inner.position.set(0, hop(t, 26.0, 26.25, .006), 0); robinIdle(obB, t, 7); placeShadow(obB, true);
  { let dx = 0, y = 0; const on = ss(seg(t, 23.66, 24.05)), off = ss(seg(t, 26.6, 26.95)); dx = (-.036) * (on - off); y = (.026) * (on - off) + hop(t, 23.66, 24.05, .012) + hop(t, 26.6, 26.95, .012);
    titB.inner.position.set(dx, y, -.008 * (on - off)); titB.m.scale.x = -1; robinIdle(titB, t, 9); placeShadow(titB, y < .004); }
  for (const e of EGGS) {
    const vis = t > e.app && t < FOLD_B + .3 && (t > RISE_B + .5);
    e.g.visible = vis; if (!vis) continue;
    const q = eggPos(e, t); e.g.position.copy(q.p); const k = e.app > 20 ? back(seg(t, e.app, e.app + .3), 2) : popK(nOB, t);
    const fold = 1 - ss(seg(t, FOLD_B, FOLD_B + .3)); e.g.scale.setScalar(Math.max(.001, k * fold));
    e.th.visible = q.string > .01; e.th.scale.y = Math.max(.001, q.string); e.g.rotation.z = q.swing || 0;
  }
  { const k = spring(t - 19.74, 5, .4), up = ss(seg(t, 20.5, 21.1)); bulbG.visible = t > 19.74 && t < 21.2;
    bulbG.position.set(.012, .17 - .05 * k + up * .2, .115); bulbG.rotation.z = Math.sin((t - 19.74) * 6) * .2 * Math.exp(-(t - 19.74) * 2);
    bulbGlow.intensity = t > 19.9 ? .04 * (1 - up) : 0; bulbM.children[0].material.emissive = new THREE.Color('#ffcf5a'); bulbM.children[0].material.emissiveIntensity = t > 19.9 ? .5 * (1 - up) : 0; }
  // spread C
  for (const r of crowd) { const c = r.c, tt = turnT(c), target = c.x < 0 ? 1 : -1; r.m.scale.x = flipTo(t, tt, c.face, c.face === target ? c.face : target) * c.s; r.inner.position.y = hop(t, tt - .05, tt + .2, .003); r.inner.rotation.z = Math.sin(t * 2.4 + c.ph) * .03; }
  robinIdle(obC, t, 3); placeShadow(obC, true); obC.inner.position.y = hop(t, 35.0, 35.25, .005);
  // name sign
  { let d = null; for (const q of DROPS) if (t >= q.t0 && t < q.t1 + .5) d = q;
    nameG.visible = !!d; if (d) { const k = spring(t - d.t0, 5, .38), up = ss(seg(t, d.t1, d.t1 + .5)); nameG.position.set(d.x, d.y + (1 - k) * .06 + up * .15, d.z); nameG.rotation.z = Math.sin((t - d.t0) * 5) * .12 * Math.exp(-(t - d.t0) * 1.4); } }
  // glint on the band
  { const g1 = Math.sin(Math.PI * seg(t, 10.25, 10.85)), g2 = Math.sin(Math.PI * seg(t, 35.25, 35.85)), g = Math.max(g1, g2);
    glint.visible = g > .01; if (glint.visible) { const r = g1 > g2 ? robinsA[2] : obC; const sx = r.m.scale.x * (r === obC ? 1 : 1); const p = new THREE.Vector3(r.g.position.x + r.inner.position.x + .006 * sx, r.inner.position.y + .0055, r.g.position.z + r.inner.position.z + .002); S.localToWorld(p); glint.position.copy(p); glint.quaternion.copy(cam.quaternion); glint.rotation.z = t * 2; glint.scale.setScalar(.014 * g); } }
  // lights
  const Lt = lightsAt(t);
  sun.intensity = Lt.sunI; sun.color.copy(Lt.sunCol); sun.position.set(...Lt.sunPos);
  spot.intensity = Lt.lampI * 2.2; hemi.intensity = Lt.hemiI; scene.environmentIntensity = Lt.envI; scene.backgroundIntensity = .6 + Lt.envI * .4;
  duskMat.opacity = Lt.dusk * .9; dusk.visible = Lt.dusk > .01;
  // camera
  const C = camAt(t);
  cam.position.copy(C.pos); cam.fov = C.fov; cam.lookAt(C.tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  if (glint.visible) glint.quaternion.copy(cam.quaternion), glint.rotateZ(t * 2);
  post.dof.focus = C.pos.distanceTo(C.tgt); post.dof.aper = C.aper; post.dof.maxCoc = 14;
  post.vig.uniforms.fade.value = 1 - seg(t, DUR - .7, DUR); post.vig.uniforms.warm.value = .12 + Lt.dusk * .2; post.vig.uniforms.amt.value = .4;
  post.bloom.strength = .2;
  scene.updateMatrixWorld(true);
  post.composer.render();
  OX.clearRect(0, 0, W, H);
  drawCaptions(t);
  if (t > DUR - .7) { OX.fillStyle = `rgba(0,0,0,${seg(t, DUR - .7, DUR)})`; OX.fillRect(0, 0, W, H); }
};

// on-screen texts (for readcheck): the counter and the name sign
window.TEXTS = t => {
  const out = [];
  const box = (obj, id, text, pass) => { obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj); const a = toScreen(b.min), c = toScreen(b.max); out.push({ id, text, x0: Math.min(a[0], c[0]), y0: Math.min(a[1], c[1]), x1: Math.max(a[0], c[0]), y1: Math.max(a[1], c[1]), pass }); };
  if (nameG.visible) box(nameM, 'name', 'OLD BLUE');
  return out;
};
window.render(0);
window.READY = true;
