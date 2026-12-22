// Materiales compartidos: tela mate y metal con reflejos del entorno lunar.
import * as THREE from 'three';

export const matte = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0, ...o });
export const metal = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.85, ...o });
export const foil = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 1, ...o });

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

// Entorno para los reflejos: cielo negro, suelo gris iluminado, Sol y Tierra
export function makeEnvironment(renderer) {
  const s = new THREE.Scene();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d);
      float g = smoothstep(0.03, -0.12, n.y);
      vec3 c = mix(vec3(0.012, 0.015, 0.022), vec3(0.36, 0.34, 0.31) * (0.75 + 0.25 * sin(n.x * 9.0) * sin(n.z * 7.0)), g);
      c += vec3(14.0, 13.0, 11.0) * smoothstep(0.985, 0.995, dot(n, normalize(vec3(0.75, 0.55, 0.2))));
      c += vec3(0.3, 0.6, 1.2) * smoothstep(0.97, 0.99, dot(n, normalize(vec3(-0.35, 0.8, -0.3))));
      gl_FragColor = vec4(c, 1.0); }`,
  }));
  s.add(ball);
  const p = new THREE.PMREMGenerator(renderer);
  const t = p.fromScene(s, 0.02).texture;
  p.dispose();
  return t;
}
