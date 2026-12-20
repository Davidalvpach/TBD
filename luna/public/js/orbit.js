// Vista orbital: la Luna entera vista desde el espacio (en kilómetros), con lo
// limpiado por todos, los astronautas conectados, los sitios históricos y las
// lluvias de meteoritos.
import * as THREE from 'three';
import { latLonToDir, dirToLatLon, sunDir, normalize } from '../shared/moon.js';
import { SITES, BIN_W, BIN_H } from '../shared/world.js';

const RK = 1737.4; // radio en km

function sprite(color, size, ring = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  if (ring) { x.strokeStyle = color; x.lineWidth = 7; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.stroke(); }
  else {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(0.3, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, sizeAttenuation: false }));
  s.scale.setScalar(size);
  return s;
}
const v3 = (d, r = RK) => new THREE.Vector3(d[0] * r, d[1] * r, d[2] * r);

export function createOrbit({ renderer, labelsEl, onWarp }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 10, 1e6);
  const sd = sunDir();
  const sun = new THREE.DirectionalLight(0xfff6ea, 2.4);
  sun.position.set(sd[0], sd[1], sd[2]);
  scene.add(sun, new THREE.AmbientLight(0x8090a8, 0.22));

  // estrellas
  {
    const n = 4000, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = normalize([Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1]);
      p.set([v[0] * 5e5, v[1] * 5e5, v[2] * 5e5], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.3, sizeAttenuation: false })));
  }
  // la Tierra, a su distancia real (384.400 km) en la dirección +x
  const earth = new THREE.Mesh(new THREE.SphereGeometry(6371, 48, 32), new THREE.MeshLambertMaterial({ color: 0x3a6fb5, emissive: 0x0a1830 }));
  earth.position.set(384400, 0, 0);
  scene.add(earth);

  // la Luna: textura generada con la misma fórmula del terreno
  const moonMat = new THREE.MeshLambertMaterial({ color: 0x9a9a98 });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(RK, 160, 80), moonMat);
  scene.add(moon);
  function setMap(d) {
    const c = document.createElement('canvas');
    c.width = d.W; c.height = d.H;
    c.getContext('2d').putImageData(new ImageData(d.px, d.W, d.H), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    moonMat.map = t;
    moonMat.color.set(0xffffff);
    moonMat.needsUpdate = true;
  }

  // capa de lo limpiado: un cuadro por grado, brillo según cuánto se limpió
  const binData = new Uint8Array(BIN_W * BIN_H * 4);
  const binTex = new THREE.DataTexture(binData, BIN_W, BIN_H, THREE.RGBAFormat);
  binTex.magFilter = THREE.NearestFilter;
  binTex.flipY = false;
  const cleanLayer = new THREE.Mesh(new THREE.SphereGeometry(RK * 1.002, 160, 80), new THREE.MeshBasicMaterial({ map: binTex, transparent: true, depthWrite: false }));
  scene.add(cleanLayer);
  let binsTotal = 0;
  function setBins(bins) {
    binData.fill(0);
    binsTotal = 0;
    for (const [i, n] of bins) {
      if (n <= 0) continue;
      binsTotal++;
      // la textura se voltea: la fila 0 de los datos queda abajo (sur)
      const y = Math.floor(i / BIN_W), x = i % BIN_W, row = BIN_H - 1 - y;
      const a = Math.min(1, 0.45 + Math.log10(n + 1) / 9);
      const o = (row * BIN_W + x) * 4;
      binData[o] = 90; binData[o + 1] = 235; binData[o + 2] = 255; binData[o + 3] = a * 255;
    }
    binTex.needsUpdate = true;
  }

  // marcadores
  const meMark = sprite('#ff7a1a', 0.035);
  const evMark = sprite('#ff5a1a', 0.06, true);
  scene.add(meMark, evMark);
  const others = [];
  const siteMarks = SITES.map((s) => {
    const m = sprite('#f2c14e', 0.022);
    m.position.copy(v3(s.dir, RK * 1.004));
    scene.add(m);
    const el = document.createElement('button');
    el.className = 'olabel';
    el.textContent = `${s.name}`;
    el.title = `Viajar a ${s.name} (${s.year})`;
    el.addEventListener('click', () => onWarp(s.id));
    labelsEl.append(el);
    return { s, m, el };
  });
  const meLabel = document.createElement('div');
  meLabel.className = 'olabel me';
  meLabel.textContent = 'Tú';
  labelsEl.append(meLabel);
  const evLabel = document.createElement('button');
  evLabel.className = 'olabel ev';
  evLabel.textContent = 'Lluvia de meteoritos';
  evLabel.addEventListener('click', () => onWarp('event'));
  labelsEl.append(evLabel);

  // cámara alrededor de la Luna
  const cam = { lat: 0, lon: 0, dist: 5200, target: 5200, t: 0 };
  let drag = null, active = false;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { if (active) drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', () => (drag = null));
  addEventListener('pointermove', (e) => {
    if (!active || !drag) return;
    const k = (cam.dist - RK) / 9000;
    cam.lon -= (e.clientX - drag.x) * k * 0.9;
    cam.lat = Math.max(-85, Math.min(85, cam.lat + (e.clientY - drag.y) * k * 0.9));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  el.addEventListener('wheel', (e) => {
    if (!active) return;
    e.preventDefault();
    cam.target = Math.max(2300, Math.min(14000, cam.target * Math.exp(e.deltaY * 0.001)));
  }, { passive: false });

  function open(pos) {
    active = true;
    const [lat, lon] = dirToLatLon(pos);
    cam.lat = lat; cam.lon = lon;
    cam.dist = RK + 60; // empieza pegada al suelo y se aleja
    cam.target = 5200;
    labelsEl.style.display = '';
  }
  function close() { active = false; labelsEl.style.display = 'none'; }

  const tmp = new THREE.Vector3();
  function render(dt, t, { pos, all, myId, event }) {
    cam.dist += (cam.target - cam.dist) * Math.min(1, dt * 2.2);
    const d = latLonToDir(cam.lat, cam.lon);
    camera.position.copy(v3(d, cam.dist));
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    camera.aspect = innerWidth / innerHeight;
    // en pantallas verticales se conserva el ancho visible
    camera.fov = camera.aspect < 1 ? (2 * Math.atan(Math.tan((20 * Math.PI) / 180) / camera.aspect) * 180) / Math.PI : 40;
    camera.updateProjectionMatrix();

    if (pos) meMark.position.copy(v3(pos, RK * 1.006));
    meMark.scale.setScalar(0.03 + 0.008 * Math.sin(t * 5));
    evMark.visible = !!event;
    if (event) {
      evMark.position.copy(v3(event.p, RK * 1.006));
      evMark.scale.setScalar(0.05 + 0.015 * Math.sin(t * 6));
    }
    let n = 0;
    for (const [id, lat, lon] of all || []) {
      if (id === myId) continue;
      let m = others[n];
      if (!m) { m = others[n] = sprite('#ffffff', 0.016); scene.add(m); }
      m.visible = true;
      m.position.copy(v3(latLonToDir(lat, lon), RK * 1.005));
      n++;
    }
    for (let i = n; i < others.length; i++) others[i].visible = false;

    // etiquetas: solo las de la cara visible
    const camDir = camera.position.clone().normalize();
    const place = (label, p, show) => {
      tmp.copy(p).normalize();
      const front = tmp.dot(camDir) > 0.25;
      if (!show || !front) { label.style.display = 'none'; return; }
      tmp.copy(p).project(camera);
      label.style.display = '';
      label.style.transform = `translate(${(tmp.x * 0.5 + 0.5) * innerWidth}px, ${(-tmp.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -150%)`;
    };
    for (const sm of siteMarks) place(sm.el, sm.m.position, cam.dist < 9000);
    place(meLabel, meMark.position, true);
    place(evLabel, evMark.position, !!event);

    renderer.clear();
    renderer.render(scene, camera);
  }

  return { open, close, render, setMap, setBins, get active() { return active; }, get bins() { return binsTotal; } };
}
