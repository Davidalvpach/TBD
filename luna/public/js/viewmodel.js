// Vista en primera persona: los brazos del traje y la herramienta delante de la
// cámara. Se dibuja en una segunda pasada, encima del mundo, para que la escoba
// no se meta dentro del terreno al mirar hacia abajo.
// Espacio de la cámara: -Z hacia delante, +Y arriba, +X a la derecha.
import * as THREE from 'three';
import { MAT, box, cap, cyl, ring, group, makeBroom, makeNozzle, makeRemote, setSuit } from './astronaut.js';

export const vmScene = new THREE.Scene();
export const vmCamera = new THREE.PerspectiveCamera(72, 1, 0.01, 10);
const amb = new THREE.AmbientLight(0xaab4c0, 0.2);
const key = new THREE.DirectionalLight(0xfff6ea, 2.2);
key.position.set(-1, 2, 1);
vmScene.add(amb, key);

const rig = new THREE.Group();
vmScene.add(rig);

function makeGlove(side) {
  const g = new THREE.Group();
  g.add(box(0.1, 0.11, 0.12, MAT.glove, 0, 0, 0));
  for (let i = 0; i < 4; i++) {
    const f = cap(0.017, 0.035, MAT.glove, -0.036 + i * 0.024, 0.01, -0.07);
    f.rotation.x = Math.PI / 2 - 0.9;
    g.add(f);
  }
  const thumb = cap(0.02, 0.04, MAT.glove, side * 0.055, 0.035, -0.03);
  thumb.rotation.z = side * 0.9;
  g.add(thumb);
  g.add(box(0.06, 0.025, 0.004, MAT.reflect, 0, 0.056, 0.01)); // parche reflectante
  const cuff = cyl(0.068, 0.062, 0.06, MAT.hivis, 0, 0, 0.09, 18);
  cuff.rotation.x = Math.PI / 2;
  g.add(cuff);
  return g;
}

// Manga: cápsula estirada entre dos puntos
function makeSleeve() {
  const g = new THREE.Group();
  const m = cap(0.06, 1, MAT.suit);
  g.add(m);
  const band = ring(0.063, 0.012, MAT.joint, 0, 0.3, 0);
  band.rotation.x = Math.PI / 2;
  g.add(band);
  g.userData.mesh = m;
  g.userData.band = band;
  return g;
}
const UP = new THREE.Vector3(0, 1, 0);
function stretch(sleeve, a, b) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  sleeve.position.copy(a).addScaledVector(d, 0.5);
  sleeve.quaternion.setFromUnitVectors(UP, d.normalize());
  sleeve.userData.mesh.scale.set(1, len / 1.15, 1);
  sleeve.userData.band.position.y = len * 0.3;
}

const gloveR = makeGlove(1), gloveL = makeGlove(-1);
gloveR.scale.setScalar(0.65);
gloveL.scale.setScalar(0.65);
const sleeveR = makeSleeve(), sleeveL = makeSleeve();
rig.add(gloveR, gloveL, sleeveR, sleeveL);
const pivot = new THREE.Group(); // punto de agarre de la mano derecha
rig.add(pivot);
let tool = null, item = null;

const SHOULDER_R = new THREE.Vector3(0.46, -0.52, -0.1);
const SHOULDER_L = new THREE.Vector3(-0.36, -0.58, -0.1);

export function setViewTool(id) {
  if (tool === id) return;
  tool = id;
  if (item) pivot.remove(item);
  item = null;
  rig.visible = id !== 'barredora';
  if (id === 'escoba' || id === 'aspiradora') {
    item = id === 'escoba' ? makeBroom() : makeNozzle();
    item.scale.setScalar(id === 'escoba' ? 0.7 : 0.85);
    // truco de cámara: el cabezal se inclina para que se vean la etiqueta y las cerdas
    if (item.userData.head) item.userData.head.rotation.x = -1.2;
    // de la mano (abajo a la derecha) hacia delante, con el cabezal a la vista
    // eje del mango hacia arriba; el ancho del cabezal, de frente a la cámara
    const y = new THREE.Vector3(0.3, 0.45, 0.84).normalize();
    const x = new THREE.Vector3().crossVectors(y, new THREE.Vector3(0, 0, -1)).normalize().negate();
    const z = new THREE.Vector3().crossVectors(x, y);
    item.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    pivot.position.set(0.28, -0.06, -0.5);
  } else {
    item = makeRemote();
    item.scale.setScalar(1.6);
    item.rotation.x = 1.25;
    pivot.position.set(0.2, -0.2, -0.45);
    // pantalla del control
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#071510'; x.fillRect(0, 0, 128, 64);
    x.strokeStyle = '#5cff8a'; x.lineWidth = 3;
    x.beginPath(); x.arc(64, 32, 18, 0, 7); x.moveTo(30, 32); x.lineTo(98, 32); x.moveTo(64, 6); x.lineTo(64, 58); x.stroke();
    x.fillStyle = '#5cff8a'; x.font = 'bold 13px sans-serif'; x.fillText(id === 'laser' ? 'LÁSER' : 'DRON', 4, 14);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.04), new THREE.MeshBasicMaterial({ map: tex }));
    screen.position.set(0, -0.1, 0.071);
    item.add(screen);
  }
  if (item) { pivot.add(item); item.traverse((o) => { o.userData.noSuit = true; }); }
}
export const setViewSuit = (id) => setSuit(rig, id, rig);

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);
// El guante mira con la muñeca (+Z) hacia el hombro; la manga va del hombro al puño.
function placeHand(glove, sleeve, at, shoulder) {
  const toShoulder = new THREE.Vector3().subVectors(shoulder, at).normalize();
  glove.position.copy(at);
  glove.quaternion.setFromUnitVectors(Z, toShoulder);
  stretch(sleeve, shoulder, at.clone().addScaledVector(toShoulder, 0.08));
}
// phase: fase del paso · walk: 0..1 · cleaning · light: 0..1 (de día o de noche)
export function updateViewmodel(dt, t, phase, walk, cleaning, light, aspect) {
  if (vmCamera.aspect !== aspect) { vmCamera.aspect = aspect; vmCamera.updateProjectionMatrix(); }
  key.intensity = 0.5 + 2.2 * light;
  amb.intensity = 0.12 + 0.12 * light;
  vmScene.environmentIntensity = 0.3 + 0.3 * light;
  // balanceo al caminar
  rig.position.set(Math.sin(phase) * 0.025 * walk, -Math.abs(Math.cos(phase)) * 0.035 * walk, 0);
  rig.rotation.z = Math.sin(phase) * 0.015 * walk;
  if (!item) return;
  const sweeping = (tool === 'escoba' || tool === 'aspiradora') && cleaning;
  const sw = sweeping ? Math.sin(t * (tool === 'escoba' ? 4.5 : 3)) : 0;
  pivot.rotation.set(0, sw * 0.32, sw * 0.08);
  const brush = item.userData.brush;
  if (brush) brush.rotation.z = -Math.cos(t * 4.5) * 0.4 * (sweeping ? 1 : 0);

  // mano derecha en el punto de agarre; la izquierda más abajo, sobre la empuñadura del medio
  pivot.updateMatrixWorld(true);
  tmpA.set(0, 0, 0).applyMatrix4(pivot.matrixWorld).sub(rig.position);
  placeHand(gloveR, sleeveR, tmpA, SHOULDER_R);
  const two = tool === 'escoba' || tool === 'aspiradora';
  gloveL.visible = sleeveL.visible = two;
  if (two) {
    tmpB.set(0, tool === 'escoba' ? -0.7 : -0.55, 0).applyMatrix4(item.matrixWorld).sub(rig.position);
    placeHand(gloveL, sleeveL, tmpB, SHOULDER_L);
  }
}
