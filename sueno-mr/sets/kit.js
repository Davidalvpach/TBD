// Shared builders: vertex-coloured static geometry, tapered tubes, canvas textures.
import { THREE } from '../lib/gl.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as M from '../lib/motion.js';

export const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0, envMapIntensity: 0.5 }, o));
export const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
export function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = shadow; if (parent) parent.add(m); return m;
}
const _c = new THREE.Color();
function tint(g, color) {
  g = g.index ? g.toNonIndexed() : g; _c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// collects coloured primitives and bakes them into one mesh
export class Builder {
  constructor() { this.g = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    const q = tint(geo.clone(), color); q.applyMatrix4(m); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k);
    this.g.push(q); return this;
  }
  box(w, h, d, x, y, z, color, o = {}) { return this.add(o.r ? new RoundedBoxGeometry(w, h, d, 3, o.r) : new THREE.BoxGeometry(w, h, d), color, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0); }
  cyl(r0, r1, h, x, y, z, color, o = {}) { return this.add(new THREE.CylinderGeometry(r0, r1, h, o.seg || 24), color, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0); }
  ball(r, x, y, z, color, s = 1) { return this.add(new THREE.SphereGeometry(r, 20, 14), color, x, y, z, 0, 0, 0, s); }
  bake(mat = null, parent = null, shadow = true) {
    const m = new THREE.Mesh(mergeGeometries(this.g), mat || std('#ffffff', { vertexColors: true })); m.castShadow = shadow; m.receiveShadow = shadow; if (parent) parent.add(m); return m;
  }
}
export const glowMat = () => new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true });

// a tube through points with a radius profile r(u); flat squashes it along the binormal
export function taper(points, r, seg = 24, rad = 12, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), fr = curve.computeFrenetFrames(seg, false), pos = [], idx = [];
  for (let i = 0; i <= seg; i++) { const u = i / seg, p = curve.getPointAt(u), R = Math.max(0.0005, typeof r === 'function' ? r(u) : r);
    for (let j = 0; j < rad; j++) { const a = j / rad * M.TAU, n = fr.normals[i], b = fr.binormals[i], c = Math.cos(a) * R, s = Math.sin(a) * R * flat; pos.push(p.x + n.x * c + b.x * s, p.y + n.y * c + b.y * s, p.z + n.z * c + b.z * s); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export function smooth(pts, n = 40) { const c = new THREE.CatmullRomCurve3(pts.map(([r, y]) => new THREE.Vector3(r, y, 0))); return c.getPoints(n).map((p) => [Math.max(0, p.x), p.y]); }

export function tex(w, h, fn, o = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); fn(c, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.repeat); }
  t.redraw = (f) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); f(c, w, h); t.needsUpdate = true; }; return t;
}
export function txt(c, s, x, y, size, color, o = {}) {
  c.font = `${o.w || 800} ${size}px ${o.f || 'Display'}`; c.textAlign = o.a || 'center'; c.textBaseline = 'middle'; c.fillStyle = color;
  if (o.max) { const tw = c.measureText(s).width; if (tw > o.max) c.font = `${o.w || 800} ${size * o.max / tw}px ${o.f || 'Display'}`; } c.fillText(s, x, y);
}
export const plane = (w, h, mat, x, y, z, ry = 0, parent = null, shadow = false) => { const m = mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z, parent, shadow); m.rotation.y = ry; return m; };
export const glowTex = () => tex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
