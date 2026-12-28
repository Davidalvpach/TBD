// Materiales compartidos: tela mate y metal con reflejos del entorno lunar.
import * as THREE from 'three';
import { noise3 } from './util.js';

// Mapa de rugosidad y suciedad hecho con ruido: r = roce fino, g = manchas de polvo.
// Se proyecta por los tres lados del objeto, así no hacen falta coordenadas UV.
let wearTex = null;
function wearMap() {
  if (wearTex) return wearTex;
  const S = 256, px = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const fine = noise3(u * 32, v * 32, 0.5, 70, 32) * 0.5 + noise3(u * 90, v * 12, 0.5, 71, 12) * 0.35;
      const spots = noise3(u * 5, v * 5, 0.5, 72, 5) * 0.6 + noise3(u * 13, v * 13, 0.5, 73, 13) * 0.4;
      px.set([128 + fine * 127, 128 + spots * 127, 0, 255], (y * S + x) * 4);
    }
  const t = wearTex = new THREE.DataTexture(px, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
function addWear(shader) {
  shader.uniforms.wearMap = { value: wearMap() };
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP; varying vec3 vWearN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWearP = position; vWearN = normal;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D wearMap; varying vec3 vWearP; varying vec3 vWearN;')
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec3 wk = abs(vWearN) + 0.001; wk /= wk.x + wk.y + wk.z;
      vec2 wear = texture2D(wearMap, vWearP.yz * 1.3).rg * wk.x + texture2D(wearMap, vWearP.xz * 1.3).rg * wk.y + texture2D(wearMap, vWearP.xy * 1.3).rg * wk.z;
      float dusty = smoothstep(0.5, 0.75, wear.g);
      roughnessFactor = clamp(roughnessFactor * (0.55 + 0.9 * wear.r) + dusty * 0.3, 0.04, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.17), dusty * 0.22) * (0.9 + 0.2 * wear.r);`);
}
const std = (o) => { const m = new THREE.MeshStandardMaterial(o); m.onBeforeCompile = addWear; return m; };
export const matte = (color, o = {}) => std({ color, roughness: 0.88, metalness: 0, ...o });
export const metal = (color, o = {}) => std({ color, roughness: 0.32, metalness: 0.85, ...o });

// Lámina arrugada: mapa de relieve para el aislante dorado de las naves
let crumple = null;
export function foilBump() {
  if (crumple) return crumple;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
  let s = 9;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const g = Math.floor(rnd() * 255), a = rnd() * 128, b = rnd() * 128;
    x.fillStyle = `rgba(${g},${g},${g},0.5)`;
    x.beginPath(); x.moveTo(a, b); x.lineTo(a + (rnd() - 0.5) * 44, b + (rnd() - 0.5) * 44); x.lineTo(a + (rnd() - 0.5) * 44, b + (rnd() - 0.5) * 44); x.fill();
  }
  crumple = new THREE.CanvasTexture(c);
  crumple.wrapS = crumple.wrapT = THREE.RepeatWrapping;
  crumple.repeat.set(2, 1);
  return crumple;
}

// HDRI del lugar: panorámica de 360° en alto rango dinámico, calculada con la
// posición real del Sol y de la Tierra. Da la luz ambiental y los reflejos.
// El disco del Sol no va aquí: su luz directa ya la pone la luz con sombras.
export function makeHDRI(renderer, sun, earth) {
  const W = 256, H = 128, px = new Float32Array(W * H * 4), d = new THREE.Vector3();
  const day = Math.max(0, Math.min(1, sun.y * 8 + 0.1));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const la = ((y + 0.5) / H - 0.5) * Math.PI, lo = ((x + 0.5) / W - 0.5) * Math.PI * 2;
      d.set(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
      const hill = 0.02 + 0.035 * noise3(d.x * 3, 1.5, d.z * 3, 80) + 0.015 * noise3(d.x * 11, 2.5, d.z * 11, 81);
      let c;
      if (d.y < hill) {
        // suelo: más claro mirando de espaldas al Sol
        const k = 1 / Math.max(0.06, -d.y + 0.06), n = 1 + 0.4 * noise3(d.x * k * 1.5, 0.5, d.z * k * 1.5, 82);
        const back = 0.75 + 0.5 * Math.max(0, -(d.x * sun.x + d.z * sun.z));
        const g = (0.02 + 0.42 * day * back) * n;
        c = [g, g * 0.95, g * 0.88];
      } else {
        const st = Math.max(0, noise3(d.x * 40, d.y * 40, d.z * 40, 83) - 0.72) * 0.5;
        c = [0.006 + st, 0.007 + st, 0.011 + st];
        const e = Math.max(0, (d.dot(earth) - 0.985) / 0.015); // la Tierra, agrandada para que se note en los visores
        c = [c[0] + e * 0.5, c[1] + e * 1.1, c[2] + e * 2.4];
        const s = Math.max(0, d.dot(sun)) ** 60 * 1.6 * day; // resplandor alrededor del Sol
        c = [c[0] + s, c[1] + s * 0.94, c[2] + s * 0.82];
      }
      px.set([c[0], c[1], c[2], 1], (y * W + x) * 4);
    }
  const eq = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.FloatType);
  eq.mapping = THREE.EquirectangularReflectionMapping;
  eq.needsUpdate = true;
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromEquirectangular(eq);
  p.dispose(); eq.dispose();
  return rt;
}
