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
  const skin = std('#f3bf9a', { roughness: 0.55 }), skinDark = std('#ecac85', { roughness: 0.55, emissive: '#ffc53d', emissiveIntensity: 0 }), hair = std('#4a2e1e', { roughness: 0.65 });
  // face: slightly narrower toward a soft chin
  // face with a defined jaw: the lower half of the sphere is squared off (wide jaw angles, flat chin)
  const fg = new THREE.SphereGeometry(1, 96, 64), pa = fg.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    if (y < 0) {
      // target half-width: cheeks -> crisp jaw angle at y=-0.55 -> narrow square chin
      const c = Math.max(0.05, Math.sqrt(Math.max(0, 1 - y * y)));
      const w = y > -0.55 ? M.lerp(1.0, 0.97, -y / 0.55) : M.lerp(0.97, 0.42, M.E.inCubic(M.clamp((-y - 0.55) / 0.35)));
      const front = M.clamp((z + 0.3) / 0.9);
      x *= M.lerp(1, w / c, front);
      if (y < -0.86) y = -0.86 + (y + 0.86) * 0.15;
    }
    pa.setXYZ(i, x, y, z);
  }
  fg.computeVertexNormals();
  const face = mesh(fg, skin, 0, 0, 0, head); face.scale.set(0.88, 1.12, 0.95);
  // a soft chin line and jaw shading
  // cheeks with a little blush
  [-1, 1].forEach((s) => { const c = mesh(new THREE.SphereGeometry(0.16, 20, 14), std('#f29a8a', { transparent: true, opacity: 0.45, roughness: 0.8 }), s * 0.45, -0.2, 0.76, head); c.scale.set(1.1, 0.65, 0.4); });
  // hair: cap + layered swept quiff (several locks, not one blob)
  const cap = mesh(new THREE.SphereGeometry(1.03, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.44), hair, 0, 0.08, -0.06, head); cap.rotation.x = -0.5; cap.scale.set(0.97, 1, 1);
  // one big swept quiff over the forehead, plus a soft back volume
  const q = mesh(new THREE.SphereGeometry(0.62, 40, 24), hair, 0.12, 0.86, 0.3, head); q.scale.set(1.25, 0.42, 0.85); q.rotation.set(-0.35, 0, -0.18);
  const q2 = mesh(new THREE.SphereGeometry(0.4, 32, 20), hair, -0.36, 0.84, 0.42, head); q2.scale.set(1.0, 0.4, 0.7); q2.rotation.set(-0.4, 0, 0.35);
  [-1, 1].forEach((s) => mesh(new THREE.SphereGeometry(0.17, 16, 12), skin, s * 0.92, 0.0, 0.02, head).scale.set(0.45, 0.95, 0.75));
  // the star of the film: still big, but a friendly button shape
  const nose = new THREE.Group(); nose.position.set(0, -0.06, 0.93); head.add(nose); head.nose = nose;
  mesh(new THREE.SphereGeometry(0.19, 32, 24), skinDark, 0, -0.02, 0.07, nose).scale.set(1.0, 0.95, 1.05);
  mesh(new THREE.CapsuleGeometry(0.075, 0.2, 6, 12), skinDark, 0, 0.14, -0.02, nose).rotation.x = -0.35;
  [-1, 1].forEach((s) => mesh(new THREE.SphereGeometry(0.08, 14, 10), skinDark, s * 0.13, -0.08, 0.04, nose));
  [-1, 1].forEach((s) => mesh(new THREE.SphereGeometry(0.03, 10, 8), basic('#8a4a38'), s * 0.075, -0.13, 0.16, nose));
  // eyes: bigger irises, dark rim, two catchlights, lashes
  head.eyes = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.34, 0.2, 0.8); head.add(g);
    mesh(new THREE.SphereGeometry(0.21, 32, 24), std('#ffffff', { roughness: 0.2 }), 0, 0, 0, g).scale.set(1, 1.18, 0.72);
    const iris = new THREE.Group(); g.add(iris);
    mesh(new THREE.SphereGeometry(0.135, 32, 20), basic('#2a3f5c'), 0, 0, 0.1, iris).scale.set(1, 1.08, 0.5);
    mesh(new THREE.SphereGeometry(0.115, 32, 20), std('#4f9a7e', { roughness: 0.25, emissive: '#1d4a3a', emissiveIntensity: 0.4 }), 0, 0, 0.115, iris).scale.set(1, 1.08, 0.5);
    mesh(new THREE.SphereGeometry(0.06, 16, 12), basic('#0b0b0f'), 0, 0, 0.155, iris).scale.set(1, 1.1, 0.4);
    mesh(new THREE.SphereGeometry(0.03, 10, 8), basic('#ffffff'), 0.045, 0.05, 0.18, iris);
    mesh(new THREE.SphereGeometry(0.014, 8, 6), basic('#ffffff'), -0.035, -0.04, 0.18, iris);
    const lid = mesh(new THREE.SphereGeometry(0.225, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), skin, 0, 0, 0, g); lid.scale.set(1.04, 1.2, 1.0);
    const lidLo = mesh(new THREE.SphereGeometry(0.225, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), skin, 0, 0, 0, g); lidLo.scale.set(1.04, 1.2, 1.0);
    // lash line rides with the upper lid
    const lash = new THREE.Group(); lid.add(lash);
    const ll = mesh(new THREE.TorusGeometry(0.205, 0.018, 6, 24, Math.PI), basic('#1d120c'), 0, 0, 0.13, lash); ll.rotation.x = -0.6;
    [0.45, 0.0].forEach((a) => { const t = mesh(new THREE.ConeGeometry(0.018, 0.08, 6), basic('#1d120c'), s * Math.cos(a) * 0.2, Math.sin(a) * 0.2 + 0.03, 0.1, lash); t.rotation.z = -s * 1.2; });
    const brow = mesh(new THREE.CapsuleGeometry(0.045, 0.2, 4, 10), hair, 0, 0.36, 0.08, g); brow.rotation.z = Math.PI / 2;
    return { g, iris, lid, lidLo, brow, s };
  });
  // mouth: a confident lopsided smile with a hint of teeth, and an 'O'
  const smile = new THREE.Group(); smile.position.set(0.02, -0.46, 0.86); head.add(smile); head.smile = smile;
  const sm = mesh(new THREE.SphereGeometry(0.2, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), basic('#6e2a26'), 0, 0.03, 0.02, smile); sm.scale.set(1.25, 0.62, 0.3);
  const teeth = mesh(new THREE.SphereGeometry(0.2, 32, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI * 0.18), basic('#ffffff'), 0, 0.03, 0.03, smile); teeth.scale.set(1.2, 0.6, 0.3);
  smile.rotation.z = -0.06;
  const oh = mesh(new THREE.SphereGeometry(0.1, 20, 14), basic('#5a1f1f'), 0, -0.48, 0.86, head); oh.scale.set(0.9, 1.2, 0.4); head.oh = oh;
  // neck + hoodie with collar so the head never floats
  mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.6, 24), skin, 0, -1.15, -0.05, head);
  const shirt = std('#ffc53d', { roughness: 0.85 }), collar = std('#f0a81e', { roughness: 0.85 }); head.shirt = shirt; head.collar = collar;
  mesh(new THREE.SphereGeometry(1.1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), shirt, 0, -2.0, -0.05, head).scale.set(1.25, 0.8, 0.9);
  mesh(new THREE.TorusGeometry(0.42, 0.1, 12, 32), collar, 0, -1.38, 0.0, head).rotation.x = Math.PI / 2 - 0.15;
  // work name badge (shown in the opening shot)
  const badge = mesh(new THREE.BoxGeometry(0.42, 0.22, 0.04), std('#ffffff', { roughness: 0.5 }), 0.5, -1.62, 0.78, head); badge.rotation.set(-0.5, 0.42, 0); head.badge = badge;
  mesh(new THREE.BoxGeometry(0.3, 0.05, 0.01), basic('#16131f'), 0, 0.02, 0.025, badge);

  head.noseMat = skinDark;
  head.setExpr = ({ blinkL = 0, blinkR = 0, brow = 0, mouth = 0, look = [0, 0], cross = 0 } = {}) => {
    head.eyes.forEach((e) => { const b = e.s < 0 ? blinkL : blinkR; const k = M.clamp(b);
      e.lid.rotation.x = M.lerp(-1.25, 0, k); e.lidLo.rotation.x = M.lerp(1.25, 0.05, k);
      e.brow.position.y = 0.34 + brow * 0.07; e.brow.rotation.z = Math.PI / 2 + e.s * (0.12 + brow * -0.15);
      e.iris.rotation.set(-look[1] * 0.4, look[0] * 0.5 - e.s * cross * 0.85, 0); });
    smile.visible = mouth < 0.5; oh.visible = mouth >= 0.5; oh.scale.set(0.9, 1.2 * mouth, 0.4);
  };
  head.setExpr();
  return head;
}

// studio set for the head shots: soft gradient backdrop, key + rim light
export function headSet() {
  const scene = new THREE.Scene(); const BG = bgTex([[0, '#2b3a8f'], [1, '#121a45']]); scene.background = BG;
  const hemi = new THREE.HemisphereLight('#ffffff', '#30305a', 1.0); scene.add(hemi);
  const key = new THREE.DirectionalLight('#fff2e0', 2.4); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#8fb4ff', 2.0); rim.position.set(4, 2, -4); scene.add(rim);
  const head = makeHead(); scene.add(head);
  // vision cones: one per eye, pointing forward, wide enough to contain the nose
  const coneMat = new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const cones = head.eyes.map((e) => { const g = new THREE.Group(); e.g.add(g);
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4, 40, 1, true), coneMat); c.rotation.x = -Math.PI / 2; c.position.z = 2.05; c.rotation.y = 0; g.add(c);
    g.rotation.set(0.32, -e.s * 0.12, 0); return g; });
  const camera = cam();
  return { scene, camera, head,
    // o.cam [pos, target]; o.yaw head turn; o.expr expression
    update(t, u, o = {}) {
      scene.background = o.nobg ? null : BG;
      head.shirt.color.set(o.shirt || '#ffc53d'); head.collar.color.set(o.collar || '#f0a81e'); head.badge.visible = !!o.badge;
      key.intensity = o.key ?? 2.4; rim.intensity = o.rim ?? 2.0; hemi.intensity = o.hemi ?? 1.0; rim.color.set(o.rimColor || '#8fb4ff');
      head.rotation.set(o.pitch || 0, o.yaw || 0, o.roll || 0);
      head.position.set(o.pos ? o.pos[0] : 0, (o.pos ? o.pos[1] : 0) + 0.02 * Math.sin(t * 1.6), o.pos ? o.pos[2] : 0);
      head.setExpr(o.expr || {});
      const ck = o.cones || 0; cones.forEach((g) => { g.visible = ck > 0.01; g.scale.set(0.55 * ck, 0.55 * ck, 0.8 * ck); }); coneMat.opacity = 0.2 * Math.min(1, ck);
      head.noseMat.emissiveIntensity = o.glow || 0;
      camera.position.set(...o.cam[0]); camera.lookAt(...o.cam[1]); camera.updateMatrixWorld();
    },
    // screen position (px) of a point in the head's local frame, after update()
    proj(p = [0, 0, 0]) { head.updateMatrixWorld(); const v = new THREE.Vector3(...p).applyMatrix4(head.matrixWorld).project(camera); return [(v.x + 1) / 2 * M.W, (1 - v.y) / 2 * M.H]; } };
}
