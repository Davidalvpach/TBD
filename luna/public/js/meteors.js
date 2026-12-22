// Lluvias de meteoritos: columna de luz sobre la zona, meteoritos que caen con
// estela, destello al impactar y fragmentos brillantes que valen créditos.
import * as THREE from 'three';
import { frame, offsetDir, terrainHeight } from '../shared/moon.js';

function glowTex(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner); g.addColorStop(0.35, outer); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const FIRE = glowTex('rgba(255,255,240,1)', 'rgba(255,140,40,0.6)');
const CYAN = glowTex('rgba(230,255,255,1)', 'rgba(60,220,255,0.5)');
const add = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true };

export function createMeteors({ scene, toLocal, toLocalVec, worldAt }) {
  const ground = (d, h = 0) => toLocal(worldAt(d, terrainHeight(...d) + h));
  const up = (d) => toLocalVec(d).normalize();
  let ev = null;

  // Columna de luz que se ve desde lejos
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 32, 1, true),
    new THREE.ShaderMaterial({
      ...add, side: THREE.DoubleSide,
      uniforms: { time: { value: 0 }, fade: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float time; uniform float fade; varying vec2 vUv;
        void main(){ float a = pow(1.0 - vUv.y, 5.0) * (0.3 + 0.06 * sin(time * 3.0 + vUv.x * 40.0));
        gl_FragColor = vec4(1.0, 0.45, 0.1, a * fade); }`,
    }),
  );
  pillar.visible = false;
  pillar.frustumCulled = false;
  scene.add(pillar);

  // Meteoritos en el aire
  const rocks = [];
  const rockGeo = new THREE.DodecahedronGeometry(0.6, 0);
  const rockMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 7, 2.5) });
  const trailGeo = new THREE.CylinderGeometry(0.05, 0.7, 1, 10, 1, true).translate(0, -0.5, 0);
  const trailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.6, 0.4), opacity: 0.55, ...add });
  function meteor(p, ms) {
    const fr = frame(p);
    const a = Math.random() * Math.PI * 2;
    const g = new THREE.Group();
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: FIRE, ...add }));
    glow.scale.setScalar(7);
    const trail = new THREE.Mesh(trailGeo, trailMat);
    trail.scale.set(1, 60, 1);
    g.add(rock, glow, trail);
    g.frustumCulled = false;
    scene.add(g);
    // llega en diagonal desde unos 700 m de altura
    rocks.push({ g, trail, p, from: offsetDir(p, Math.cos(a) * 380, Math.sin(a) * 380, fr), t: 0, dur: ms / 1000 });
  }

  // Destellos de impacto
  const flashes = [];
  const flashLight = new THREE.PointLight(0xffa050, 0, 120, 1.5);
  scene.add(flashLight);
  const ringGeo = new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2);
  function impact(p, r) {
    const pos = ground(p, 0.3);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: FIRE, ...add }));
    s.position.copy(pos);
    const wave = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffc080, side: THREE.DoubleSide, ...add }));
    wave.position.copy(pos);
    wave.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up(p));
    scene.add(s, wave);
    flashes.push({ s, wave, t: 0, r });
    flashLight.position.copy(pos).addScaledVector(up(p), 3);
    flashLight.intensity = 900;
    return pos;
  }

  // Fragmentos: cristales que flotan y brillan
  const frags = new Map();
  const fragGeo = new THREE.OctahedronGeometry(0.28, 0);
  const fragMat = new THREE.MeshStandardMaterial({ color: 0x6fe8ff, emissive: 0x2fd0ff, emissiveIntensity: 1.8, roughness: 0.1 });
  function addFrags(list) {
    for (const f of list) {
      if (frags.has(f.id)) continue;
      const g = new THREE.Group();
      const m = new THREE.Mesh(fragGeo, fragMat);
      m.scale.set(1, 1.6, 1);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: CYAN, ...add }));
      glow.scale.setScalar(2.2);
      g.add(m, glow);
      scene.add(g);
      frags.set(f.id, { ...f, g, m, ph: Math.random() * 6 });
    }
  }
  function removeFrag(id, to) {
    const f = frags.get(id);
    if (!f) return null;
    frags.delete(id);
    if (to) flying.push({ g: f.g, from: f.g.position.clone(), to, t: 0 });
    else scene.remove(f.g);
    return f;
  }
  const flying = [];

  function setEvent(e) {
    ev = e;
    pillar.visible = !!e;
    if (!e) {
      for (const id of [...frags.keys()]) removeFrag(id);
      for (const r of rocks) scene.remove(r.g);
      rocks.length = 0;
    }
  }

  const camShake = { v: 0 };
  function update(dt, t, camPos) {
    if (ev) {
      const u = up(ev.p), base = ground(ev.p);
      // de cerca la columna casi desaparece para no tapar la vista
      pillar.material.uniforms.fade.value = Math.max(0.12, Math.min(1, (base.distanceTo(camPos) - 120) / 500));
      pillar.position.copy(base).addScaledVector(u, 1500);
      pillar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), u);
      pillar.scale.set(ev.r * 0.18, 3000, ev.r * 0.18);
      pillar.material.uniforms.time.value = t;
    }
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i];
      r.t += dt / r.dur;
      if (r.t >= 1) { scene.remove(r.g); rocks.splice(i, 1); continue; }
      const a = ground(r.from, 700), b = ground(r.p, 0.3);
      r.g.position.lerpVectors(a, b, r.t);
      r.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.sub(a).normalize());
      r.g.children[0].rotation.x += dt * 8;
    }
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.t += dt;
      const k = f.t / 1.2;
      f.s.scale.setScalar(4 + k * 30);
      f.s.material.opacity = Math.max(0, 1 - k);
      f.wave.scale.setScalar(1 + k * f.r * 4);
      f.wave.material.opacity = Math.max(0, 0.9 - k);
      if (k >= 1) { scene.remove(f.s, f.wave); flashes.splice(i, 1); }
    }
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 1500);
    for (const f of frags.values()) {
      f.g.position.copy(ground(f.p, 0.55 + Math.sin(t * 2 + f.ph) * 0.12));
      f.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up(f.p));
      f.m.rotation.y = t * 1.5 + f.ph;
    }
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.t += dt / 0.5;
      if (f.t >= 1) { scene.remove(f.g); flying.splice(i, 1); continue; }
      f.g.position.lerpVectors(f.from, f.to(), f.t * f.t);
      f.g.scale.setScalar(1 - f.t * 0.8);
    }
    camShake.v = Math.max(0, camShake.v - dt * 2);
  }

  return { setEvent, meteor, impact, addFrags, removeFrag, update, camShake, get event() { return ev; } };
}
