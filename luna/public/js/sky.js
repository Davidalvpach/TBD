// Cielo: estrellas de distinto brillo y color, Vía Láctea, Sol y Tierra.
import * as THREE from 'three';
import { canvasTex, rng, noise3 } from './util.js';

// Continentes simplificados [lon, lat]
const LAND = [
  [[-168, 66], [-156, 71], [-125, 70], [-95, 72], [-82, 68], [-78, 62], [-65, 60], [-56, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-84, 30], [-97, 27], [-97, 20], [-90, 21], [-87, 16], [-83, 9], [-78, 8], [-86, 13], [-95, 16], [-105, 20], [-113, 29], [-117, 33], [-124, 40], [-124, 48], [-135, 58], [-152, 60], [-165, 60]],
  [[-78, 8], [-72, 12], [-60, 9], [-50, 1], [-35, -6], [-39, -16], [-48, -26], [-57, -36], [-65, -42], [-68, -54], [-74, -48], [-71, -30], [-71, -18], [-81, -5], [-79, 1]],
  [[-17, 15], [-16, 24], [-9, 32], [-1, 36], [10, 37], [20, 32], [32, 31], [37, 20], [43, 12], [51, 12], [41, -2], [40, -15], [33, -25], [27, -34], [18, -34], [12, -17], [9, 3], [-7, 5]],
  [[-9, 38], [-9, 43], [-1, 44], [-4, 48], [4, 52], [9, 55], [12, 60], [6, 62], [18, 70], [30, 71], [60, 69], [75, 73], [105, 77], [140, 73], [178, 68], [162, 60], [155, 52], [140, 54], [135, 44], [128, 38], [121, 38], [121, 28], [108, 20], [106, 10], [101, 3], [98, 15], [90, 22], [80, 14], [77, 8], [72, 20], [60, 25], [56, 26], [51, 24], [59, 22], [52, 16], [44, 13], [35, 28], [36, 36], [27, 37], [23, 38], [17, 41], [12, 44], [16, 38], [9, 44], [3, 42], [-2, 37]],
  [[114, -22], [122, -18], [131, -12], [137, -15], [142, -11], [146, -19], [153, -27], [148, -38], [140, -37], [131, -32], [116, -35]],
  [[-55, 60], [-43, 60], [-22, 70], [-18, 80], [-40, 83], [-65, 80], [-55, 70]],
  [[-180, -78], [-120, -74], [-60, -66], [0, -70], [60, -67], [120, -66], [180, -78], [180, -90], [-180, -90]],
  [[96, 5], [105, -6], [115, -8], [118, 5], [109, 2]], [[131, -1], [141, -3], [150, -10], [138, -8]],
  [[130, 32], [140, 36], [142, 44], [138, 37]], [[-5, 50], [1, 52], [-3, 58], [-6, 56]], [[44, -25], [50, -15], [47, -25]], [[173, -41], [177, -38], [168, -46]],
];

function earthTextures() {
  const W = 1024, H = 512;
  const map = canvasTex(W, H, (x) => {
    x.fillStyle = '#0b2f63'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff';
    const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
    const m = tmp.getContext('2d', { willReadFrequently: true });
    m.fillStyle = '#fff';
    for (const poly of LAND) { m.beginPath(); for (const [lo, la] of poly) m.lineTo(((lo + 180) / 360) * W, ((90 - la) / 180) * H); m.fill(); }
    const mask = m.getImageData(0, 0, W, H).data, img = x.getImageData(0, 0, W, H), d = img.data;
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const lat = 90 - (j / H) * 180, lon = (i / W) * 360 - 180, a = (lat * Math.PI) / 180, b = (lon * Math.PI) / 180;
        const X = Math.cos(a) * Math.cos(b), Y = Math.sin(a), Z = Math.cos(a) * Math.sin(b);
        // costas irregulares: la máscara se lee en un punto desplazado
        const wx = noise3(X * 9, Y * 9, Z * 9, 1) * 9 + noise3(X * 25, Y * 25, Z * 25, 2) * 4, wy = noise3(X * 9, Y * 9, Z * 9, 3) * 7;
        const land = mask[(Math.min(H - 1, Math.max(0, (j + wy) | 0)) * W + ((i + wx + W) | 0) % W) * 4 + 3] > 128;
        const v = noise3(X * 14, Y * 14, Z * 14, 4) * 0.5 + 0.5, al = Math.abs(lat), o = (j * W + i) * 4;
        let c = land ? [54 + v * 40, 84 + v * 26, 38 + v * 10] : [10 + v * 10, 42 + v * 16, 92 + v * 26];
        if (land) {
          const dry = Math.max(0, 1 - Math.abs(al - 24) / 11) * (v * 0.6 + 0.5);
          c = c.map((q, n) => q + ([188, 158, 104][n] - q) * Math.min(1, dry));
          const cold = Math.min(1, Math.max(0, (al - 52) / 14)); c = c.map((q, n) => q + ([120, 122, 100][n] - q) * cold);
        }
        if (al + v * 8 > (land ? 72 : 78)) c = [236, 242, 248];
        // nubes en bandas
        let cl = noise3(X * 4, Y * 9, Z * 4, 5) * 0.6 + noise3(X * 11, Y * 20, Z * 11, 6) * 0.35 + noise3(X * 30, Y * 40, Z * 30, 7) * 0.2;
        cl = Math.min(1, Math.max(0, (cl + 0.12 * Math.cos(a * 6)) * 2.4));
        for (let n = 0; n < 3; n++) d[o + n] = c[n] + (250 - c[n]) * cl;
        d[o + 3] = 255;
      }
    x.putImageData(img, 0, 0);
  });
  map.wrapS = THREE.RepeatWrapping;
  return map;
}
let earthMap = null;
export function makeEarth(radius) {
  earthMap ||= earthTextures();
  const g = new THREE.Group();
  const sun = { value: new THREE.Vector3(1, 0, 0) };
  const V = 'varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }';
  g.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), new THREE.ShaderMaterial({
    uniforms: { map: { value: earthMap }, sun }, vertexShader: V,
    fragmentShader: `uniform sampler2D map; uniform vec3 sun; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main(){ vec3 n = normalize(vN); float l = dot(n, sun); float d = smoothstep(-0.12, 0.35, l);
      vec3 c = texture2D(map, vUv).rgb; float rim = pow(1.0 - max(dot(n, vV), 0.0), 3.0);
      float sea = step(c.r * 1.6, c.b);
      vec3 o = c * d * 1.7 + vec3(0.25, 0.55, 1.2) * rim * d * 1.2 + sea * pow(max(dot(reflect(-sun, n), vV), 0.0), 24.0) * vec3(1.0, 0.9, 0.7) * 0.8;
      gl_FragColor = vec4(o + vec3(0.002, 0.004, 0.01), 1.0);
      #include <colorspace_fragment>
      }`,
  })));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.07, 48, 32), new THREE.ShaderMaterial({
    uniforms: { sun }, vertexShader: V, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    fragmentShader: `uniform vec3 sun; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 n = normalize(vN); float r = pow(max(dot(-n, vV), 0.0) * 2.6, 3.0); float d = smoothstep(-0.2, 0.5, dot(n, sun));
      gl_FragColor = vec4(vec3(0.2, 0.5, 1.0) * min(r, 1.0) * d, 1.0); }`,
  })));
  g.userData.sun = sun.value;
  return g;
}

export function makeStars(radius) {
  const g = new THREE.Group(), rnd = rng(77), n = 7000;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), siz = new Float32Array(n);
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.05, 0.4, 0.3)), v = new THREE.Vector3();
  const tint = [[1, 0.78, 0.6], [1, 0.93, 0.82], [1, 1, 1], [0.8, 0.88, 1], [0.66, 0.78, 1]];
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.2832, band = i > 3200;
    const y = band ? (rnd() + rnd() + rnd() - 1.5) * 0.3 : rnd() * 2 - 1, r = Math.sqrt(Math.max(0, 1 - y * y));
    v.set(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(tilt).multiplyScalar(radius);
    v.toArray(pos, i * 3);
    const mag = rnd() ** (band ? 14 : 7), c = tint[(rnd() * 5) | 0], b = 0.12 + mag * 2.6;
    col.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
    siz[i] = 1.1 + mag * 2.4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(siz, 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: { k: { value: Math.min(2, devicePixelRatio) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float size; attribute vec3 color; uniform float k; varying vec3 c; void main(){ c = color; gl_PointSize = size * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 c; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(c * (1.0 - smoothstep(0.4, 1.0, d)), 1.0); }',
  }));
  pts.frustumCulled = false;
  g.add(pts);
  // Vía Láctea: banda difusa con nubes de polvo
  const W = 512, H = 128;
  const tex = canvasTex(W, H, (x) => {
    const img = x.createImageData(W, H);
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const a = (i / W) * 6.2832, X = Math.cos(a) * 3, Z = Math.sin(a) * 3, y = (j / H - 0.5) * 2;
        const f = noise3(X * 1.5, y * 3, Z * 1.5, 21) * 0.5 + noise3(X * 4, y * 8, Z * 4, 22) * 0.3 + noise3(X * 9, y * 16, Z * 9, 23) * 0.2;
        const lane = Math.max(0, 1 - Math.abs(y + f * 0.35) * 7), core = 1 + 0.9 * Math.max(0, Math.cos(a));
        const b = Math.max(0, Math.exp(-y * y * 9) * (0.55 + f * 1.1) * core * (1 - lane * 0.65)) * Math.max(0, 1 - Math.abs(y));
        img.data.set([b * 150, b * 138, b * 142, 255], (j * W + i) * 4);
      }
    x.putImageData(img, 0, 0);
  });
  tex.wrapS = THREE.RepeatWrapping;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 1.02, radius * 1.5, 64, 1, true),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 }));
  band.quaternion.copy(tilt);
  band.frustumCulled = false;
  g.add(band);
  return g;
}

export function makeSun(dist) {
  const g = new THREE.Group();
  const disc = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(64, 64, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); }),
    color: new THREE.Color(38, 35, 30), depthWrite: false, transparent: true,
  }));
  disc.scale.setScalar(dist * 0.014);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(256, 256, (x, w) => {
      const c = w / 2, gr = x.createRadialGradient(c, c, 0, c, c, c);
      gr.addColorStop(0, 'rgba(255,240,210,0.6)'); gr.addColorStop(0.12, 'rgba(255,230,190,0.16)'); gr.addColorStop(1, 'rgba(255,220,170,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, w);
      x.translate(c, c);
      for (let i = 0; i < 8; i++) {
        x.rotate(Math.PI / 4);
        const l = x.createLinearGradient(0, 0, c * (i % 2 ? 0.6 : 1), 0);
        l.addColorStop(0, 'rgba(255,244,220,0.5)'); l.addColorStop(1, 'rgba(255,244,220,0)');
        x.fillStyle = l; x.beginPath(); x.moveTo(0, -2.4); x.lineTo(c, 0); x.lineTo(0, 2.4); x.fill();
      }
    }),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  halo.scale.setScalar(dist * 0.3);
  g.add(halo, disc);
  return g;
}
