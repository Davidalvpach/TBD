// POV living room: what "you" see. Pure update(t, u, o).
import { THREE } from '../lib/gl.js';
import * as M from '../lib/motion.js';
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o));
const basic = (c) => new THREE.MeshBasicMaterial({ color: c });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
export function roomSet() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#f6e3c8');
  scene.add(new THREE.HemisphereLight('#fff6ea', '#9a7a5a', 1.1));
  const sun = new THREE.DirectionalLight('#ffe2b0', 2.2); sun.position.set(-3, 5, 4); scene.add(sun);
  const floor = tex(512, 512, (g, w, h) => { const r = M.mulberry32(3); for (let i = 0; i < 8; i++) { const l = (r() - 0.5) * 22; g.fillStyle = `rgb(${190 + l},${140 + l},${96 + l})`; g.fillRect(0, i * h / 8, w, h / 8 - 3); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, i * h / 8 + h / 8 - 3, w, 3); } }, [3, 3]);
  mesh(new THREE.PlaneGeometry(30, 30), std('#fff', { map: floor }), 0, 0, 0, scene).rotation.x = -Math.PI / 2;
  const wall = tex(256, 256, (g, w, h) => { g.fillStyle = '#7fb7a4'; g.fillRect(0, 0, w, h); g.fillStyle = '#74ab98'; for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 14, h); }, [6, 2]);
  mesh(new THREE.PlaneGeometry(30, 8), std('#fff', { map: wall }), 0, 4, -4, scene);
  // window with sky
  mesh(new THREE.PlaneGeometry(2.4, 2.0), basic('#9fd4ff'), -1.6, 2.6, -3.98, scene);
  mesh(new THREE.CircleGeometry(0.3, 24), basic('#fff6c8'), -1.1, 3.1, -3.97, scene);
  const wf = std('#ffffff'); [[0, 1.0, 2.6, 0.1], [0, -1.0, 2.6, 0.1], [0, 0, 2.6, 0.08], [-1.25, 0, 0.1, 2.1], [1.25, 0, 0.1, 2.1], [0, 0, 0.08, 2.1]].forEach(([x, y, w, h]) => mesh(new THREE.BoxGeometry(w, h, 0.08), wf, -1.6 + x, 2.6 + y, -3.95, scene));
  // framed picture
  mesh(new THREE.BoxGeometry(1.1, 0.8, 0.06), std('#3b2a20'), 1.6, 2.7, -3.96, scene);
  mesh(new THREE.PlaneGeometry(0.95, 0.65), std('#fff', { map: tex(128, 96, (g) => { g.fillStyle = '#ffd27a'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#e8735a'; g.beginPath(); g.arc(64, 60, 26, Math.PI, 0); g.fill(); g.fillStyle = '#5a9a8a'; g.fillRect(0, 60, 128, 36); }) }), 1.6, 2.7, -3.92, scene);
  // sofa
  const sofa = std('#e0645a'); mesh(new THREE.BoxGeometry(3.2, 0.5, 1.0), sofa, 0.2, 0.45, -3.3, scene); mesh(new THREE.BoxGeometry(3.2, 0.9, 0.3), sofa, 0.2, 0.95, -3.75, scene);
  [-1.45, 1.85].forEach((x) => mesh(new THREE.BoxGeometry(0.3, 0.75, 1.0), sofa, x, 0.6, -3.3, scene));
  [[-0.6, '#ffc53d'], [0.9, '#7b8cff']].forEach(([x, c]) => mesh(new THREE.BoxGeometry(0.6, 0.5, 0.18), std(c), x, 0.95, -3.5, scene).rotation.z = 0.1);
  // rug with a bold pattern (what the brain will have to "invent")
  const rug = tex(512, 512, (g, w, h) => { g.fillStyle = '#f2ede2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2b4c7e' : '#ffc53d'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - i * 30, 0, M.TAU); g.fill(); } });
  mesh(new THREE.CircleGeometry(1.8, 48), std('#fff', { map: rug }), 0.1, 0.01, -1.2, scene).rotation.x = -Math.PI / 2;
  // plant + lamp
  mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.55, 20), std('#c98a5a'), 2.4, 0.28, -2.8, scene);
  const r = M.mulberry32(5); for (let i = 0; i < 8; i++) mesh(new THREE.SphereGeometry(0.3, 12, 10), std('#4f9a5a'), 2.4 + (r() - 0.5) * 0.6, 0.9 + r() * 0.8, -2.8 + (r() - 0.5) * 0.5, scene).scale.set(0.6, 1.3, 0.6);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), std('#333'), -2.4, 0.85, -2.9, scene);
  mesh(new THREE.ConeGeometry(0.35, 0.4, 24, 1, true), std('#fff2c8', { emissive: '#ffd27a', emissiveIntensity: 0.4, side: THREE.DoubleSide }), -2.4, 1.85, -2.9, scene);
  // coffee table with a mug
  mesh(new THREE.BoxGeometry(1.4, 0.08, 0.7), std('#8a5a3a'), 0.1, 0.45, -1.4, scene);
  [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]].forEach(([x, z]) => mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), std('#6a4a30'), 0.1 + x, 0.21, -1.4 + z, scene));
  mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.18, 16), std('#ffffff'), 0.35, 0.58, -1.35, scene);
  const camera = new THREE.PerspectiveCamera(60, M.W / M.H, 0.05, 100);
  return { scene, camera,
    // handheld POV: gentle seeded drift; o.look shifts the gaze
    update(t, u, o = {}) {
      const dx = M.noise1(t * 0.35, 2) * 0.06, dy = M.noise1(t * 0.3, 7) * 0.04;
      camera.position.set(0 + dx, 1.6 + dy, 2.6 - (o.push || 0));
      camera.lookAt(0.1 + dx * 2 + (o.lookX || 0), 1.05 + dy * 2, -2);
    } };
}
