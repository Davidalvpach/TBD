// "Nico": the cartoon head of the nose film. Every update() is a pure function of (t, u, opts).
import { THREE } from '../lib/gl.js';
import * as M from '../lib/motion.js';

const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0 }, o));
const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function bgTex(stops) { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); stops.forEach(([p, col]) => gr.addColorStop(p, col)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export const cam = () => new THREE.PerspectiveCamera(40, M.W / M.H, 0.1, 200);

// expression: { blinkL, blinkR (0 open .. 1 closed), brow (-1 frown .. 1 raised), mouth (0 smile .. 1 open 'O'), look: [x, y] }
export function makeHead() {
  const head = new THREE.Group();
  const skin = std('#f2b48c', { roughness: 0.6 }), skinDark = std('#e39a72'), hair = std('#3b2a20', { roughness: 0.9 });
  mesh(new THREE.SphereGeometry(1, 48, 32), skin, 0, 0, 0, head).scale.set(1, 1.08, 0.98);
  // hair: a cap plus a front tuft
  const cap = mesh(new THREE.SphereGeometry(1.04, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42), hair, 0, 0.06, -0.04, head); cap.rotation.x = -0.5;
  mesh(new THREE.SphereGeometry(0.34, 20, 14), hair, 0.18, 0.92, 0.38, head).scale.set(1.4, 0.55, 0.9);
  [-1, 1].forEach((s) => mesh(new THREE.SphereGeometry(0.2, 16, 12), skin, s * 0.98, 0.02, 0, head).scale.set(0.5, 1, 0.8));
  // the star of the film
  const nose = new THREE.Group(); nose.position.set(0, -0.08, 0.95); head.add(nose); head.nose = nose;
  mesh(new THREE.SphereGeometry(0.26, 32, 24), skinDark, 0, 0, 0.06, nose).scale.set(0.95, 1.05, 1.15);
  mesh(new THREE.SphereGeometry(0.12, 16, 12), skinDark, 0, 0.2, -0.02, nose).scale.set(0.9, 1.6, 0.9);
  [-1, 1].forEach((s) => mesh(new THREE.SphereGeometry(0.055, 12, 8), basic('#7a3b2a'), s * 0.11, -0.13, 0.17, nose));
  // eyes with lids
  head.eyes = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.36, 0.22, 0.78); head.add(g);
    mesh(new THREE.SphereGeometry(0.22, 32, 24), std('#ffffff', { roughness: 0.25 }), 0, 0, 0, g).scale.set(1, 1.15, 0.7);
    const iris = new THREE.Group(); g.add(iris);
    mesh(new THREE.SphereGeometry(0.11, 24, 16), std('#5a8fd6', { roughness: 0.3 }), 0, 0, 0.13, iris).scale.set(1, 1, 0.5);
    mesh(new THREE.SphereGeometry(0.06, 16, 12), basic('#111'), 0, 0, 0.175, iris).scale.set(1, 1, 0.4);
    mesh(new THREE.SphereGeometry(0.025, 8, 6), basic('#ffffff'), 0.03, 0.04, 0.2, iris);
    const lid = mesh(new THREE.SphereGeometry(0.235, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), skin, 0, 0, 0, g); lid.scale.set(1.04, 1.18, 1.05);
    const lidLo = mesh(new THREE.SphereGeometry(0.235, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin, 0, 0, 0, g); lidLo.scale.set(1.04, 1.18, 1.05);
    const brow = mesh(new THREE.CapsuleGeometry(0.035, 0.22, 4, 8), hair, 0, 0.36, 0.08, g); brow.rotation.z = Math.PI / 2;
    return { g, iris, lid, lidLo, brow, s };
  });
  // mouth: a smile arc and an 'O'
  const smile = mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24, Math.PI), basic('#7a2f2a'), 0, -0.46, 0.86, head); smile.rotation.z = Math.PI; head.smile = smile;
  const oh = mesh(new THREE.SphereGeometry(0.11, 20, 14), basic('#5a1f1f'), 0, -0.5, 0.86, head); oh.scale.set(0.9, 1.2, 0.4); head.oh = oh;
  // neck + shirt so the head never floats
  mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.6, 24), skin, 0, -1.2, -0.05, head);
  mesh(new THREE.SphereGeometry(1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), std('#ffc53d'), 0, -2.05, -0.05, head).scale.set(1.2, 0.8, 0.9);

  head.setExpr = ({ blinkL = 0, blinkR = 0, brow = 0, mouth = 0, look = [0, 0] } = {}) => {
    head.eyes.forEach((e) => { const b = e.s < 0 ? blinkL : blinkR; const k = M.clamp(b);
      e.lid.rotation.x = M.lerp(-1.35, 0, k); e.lidLo.rotation.x = M.lerp(1.2, 0.05, k);
      e.brow.position.y = 0.36 + brow * 0.07; e.brow.rotation.z = Math.PI / 2 + e.s * brow * -0.15;
      e.iris.rotation.set(-look[1] * 0.4, look[0] * 0.5, 0); });
    smile.visible = mouth < 0.5; oh.visible = mouth >= 0.5; oh.scale.set(0.9, 1.2 * mouth, 0.4);
  };
  head.setExpr();
  return head;
}

// studio set for the head shots: soft gradient backdrop, key + rim light
export function headSet() {
  const scene = new THREE.Scene(); scene.background = bgTex([[0, '#2b3a8f'], [1, '#121a45']]);
  scene.add(new THREE.HemisphereLight('#ffffff', '#30305a', 1.0));
  const key = new THREE.DirectionalLight('#fff2e0', 2.4); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#8fb4ff', 2.0); rim.position.set(4, 2, -4); scene.add(rim);
  const head = makeHead(); scene.add(head);
  const camera = cam();
  return { scene, camera, head,
    // o.cam [pos, target]; o.yaw head turn; o.expr expression
    update(t, u, o = {}) {
      head.rotation.set(o.pitch || 0, o.yaw || 0, o.roll || 0);
      head.position.y = 0.02 * Math.sin(t * 1.6);
      head.setExpr(o.expr || {});
      camera.position.set(...o.cam[0]); camera.lookAt(...o.cam[1]);
    } };
}
