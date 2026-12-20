// Cut-away eyeball, front up, optic nerve down. Pure update(t, u, o).
import { THREE } from '../lib/gl.js';
import * as M from '../lib/motion.js';
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55 }, o));
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function bgTex(stops) { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); stops.forEach(([p, col]) => gr.addColorStop(p, col)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// back half only (z <= 0), so the camera on +z looks into the eye
const half = (r, w = 64, h = 48) => new THREE.SphereGeometry(r, w, h, Math.PI, Math.PI);
export const EYE = { disc: [0.3, -0.92, 0.0], fovea: [0, -0.97, 0], lens: [0, 0.62, 0] };
export function eyeSet() {
  const scene = new THREE.Scene(); scene.background = bgTex([[0, '#1c2560'], [1, '#0b1030']]);
  scene.add(new THREE.HemisphereLight('#ffffff', '#303060', 1.1));
  const key = new THREE.DirectionalLight('#fff2e0', 2.2); key.position.set(-2, 3, 5); scene.add(key);
  const eye = new THREE.Group(); scene.add(eye);
  const side = { side: THREE.DoubleSide };
  mesh(half(1), std('#f7f4ef', side), 0, 0, 0, eye);
  mesh(half(0.965), std('#7a1f2a', side), 0, 0, 0, eye);
  mesh(half(0.94), std('#f08a8a', { ...side, emissive: '#5a1010', emissiveIntensity: 0.3 }), 0, 0, 0, eye);
  const rim = mesh(new THREE.RingGeometry(0.94, 1.0, 64), std('#ffffff', side), 0, 0, 0.001, eye);
  // retina blood vessels (thin tubes radiating from the disc)
  const vessel = std('#b0303a'); const rr = M.mulberry32(11);
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (rr() - 0.5) * 2.2, pts = []; for (let k = 0; k < 8; k++) { const th = a + (k / 7) * (rr() - 0.5) * 0.6, phi = 0.35 + k * 0.12; pts.push(new THREE.Vector3(Math.sin(phi) * Math.cos(th) * 0.93 + 0.3 * (1 - k / 7), -Math.cos(phi) * 0.93, -Math.abs(Math.sin(phi) * Math.sin(th)) * 0.93)); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.012, 6), vessel, 0, 0, 0, eye); }
  // front: cornea, iris, lens
  const cornea = mesh(new THREE.SphereGeometry(0.5, 40, 24, Math.PI, Math.PI, 0, Math.PI / 2), std('#bfe6ff', { transparent: true, opacity: 0.35, side: THREE.DoubleSide, roughness: 0.1 }), 0, 0.68, 0, eye); cornea.scale.set(1, 0.6, 1);
  [-1, 1].forEach((s) => mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), std('#4f9a7e'), s * 0.36, 0.83, -0.02, eye));
  const lens = mesh(new THREE.SphereGeometry(0.32, 40, 24, Math.PI, Math.PI), std('#cfe9ff', { transparent: true, opacity: 0.6, side: THREE.DoubleSide, roughness: 0.15 }), 0, 0.62, 0, eye); lens.scale.set(1, 0.42, 1);
  // optic nerve leaving off-centre at the back, and the disc where it leaves (the blind spot)
  const nerve = mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.4, 32, 1, true, Math.PI, Math.PI), std('#f2d27a', side), 0.32, -1.55, 0, eye); nerve.rotation.z = -0.12;
  const disc = mesh(new THREE.SphereGeometry(0.13, 24, 16, Math.PI, Math.PI), std('#ffe27a', { emissive: '#ffb020', emissiveIntensity: 0.5 }), ...EYE.disc, eye); disc.scale.set(1, 0.35, 1);
  mesh(new THREE.SphereGeometry(0.07, 16, 12, Math.PI, Math.PI), std('#5a0f18'), ...EYE.fovea, eye).scale.set(1, 0.3, 1);
  const camera = new THREE.PerspectiveCamera(40, M.W / M.H, 0.1, 100);
  return { scene, camera, eye, discMesh: disc,
    update(t, u, o = {}) {
      eye.rotation.y = o.yaw || 0;
      disc.material.emissiveIntensity = 0.5 + (o.discGlow || 0);
      camera.position.set(...o.cam[0]); camera.lookAt(...o.cam[1]);
    } };
}
