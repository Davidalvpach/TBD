import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Global look switch: LOOK.lowpoly = true gives faceted, matte, low-poly geometry (set it before building a scene).
export const LOOK = { lowpoly: false };

export const mat = (color, rough = 0.55, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: LOOK.lowpoly ? Math.max(rough, 0.75) : rough, metalness: 0, flatShading: LOOK.lowpoly, ...extra });

export function rbox(w, h, d, r, m, { cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, LOOK.lowpoly ? 1 : 4, Math.min(LOOK.lowpoly ? r * 0.7 : r, w / 2, h / 2, d / 2) * 0.999), m);
  mesh.castShadow = cast; mesh.receiveShadow = receive;
  return mesh;
}

export function cyl(rTop, rBot, h, m, seg = 32) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, LOOK.lowpoly ? Math.min(seg, 10) : seg), m);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// deterministic pseudo-random
export function rng(seed = 7) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// text drawn on a canvas -> texture
export function textTexture(lines, { w = 1024, h = 512, bg = null, color = '#ff7a1a', font = 'bold 120px "DejaVu Sans", Arial, sans-serif', radius = 60, stroke = null, lineGap = 1.15, align = 'center', padding = 60 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, radius); g.fill(); }
  lines = Array.isArray(lines) ? lines : [lines];
  // shrink font until all lines fit
  let size = parseInt(font.match(/(\d+)px/)[1], 10);
  const fam = font.replace(/\d+px/, '%PX%');
  const fit = () => { g.font = fam.replace('%PX%', size + 'px'); return Math.max(...lines.map(l => g.measureText(l).width)) <= w - padding * 2 && lines.length * size * lineGap <= h - padding; };
  while (!fit() && size > 20) size -= 4;
  g.textAlign = align; g.textBaseline = 'middle';
  const total = lines.length * size * lineGap;
  lines.forEach((l, i) => {
    const y = h / 2 - total / 2 + size * lineGap * (i + 0.5);
    const x = align === 'center' ? w / 2 : padding;
    if (stroke) { g.lineWidth = size * 0.16; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(l, x, y); }
    g.fillStyle = color; g.fillText(l, x, y);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// animation helpers
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const spring = (t, t0, amp = 1, freq = 9, damp = 5) => t < t0 ? 0 : amp * Math.exp(-damp * (t - t0)) * Math.sin(freq * (t - t0));
export const pulse = (t, a, b) => (t >= a && t < b) ? Math.sin(seg(t, a, b) * Math.PI) : 0;
