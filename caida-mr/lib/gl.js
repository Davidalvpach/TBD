// gl.js: the 3-D half of a film (three.js). One WebGL renderer, shared environment light, an optional
// bloom chain, and the helpers a set needs. A set is a plain object:
//
//   { scene, camera, bloom?, bloomThreshold?, bloomRadius?, update(t, u, opts) }
//
// and renderSet(ctx, set, t, u, opts) calls set.update, renders, and draws the result onto the film's
// 2-D canvas, so 3-D and 2-D layers interleave in draw() in any order. update() must set EVERYTHING
// from (t, u, opts): no accumulated state, no clocks (see references/3d.md). Build sets once in init().
//
//   import * as G from './lib/gl.js';
//   M.film({ async init() { await G.initGL({ font: 'fonts/display.ttf' }); SET = mySet(); },
//            draw(ctx, u, t) { G.renderSet(ctx, SET, t, u, { ... }); M.text(ctx, ...); } });
//
// Setup: `npm i three opentype.js` in the project folder; scaffold.mjs --3d writes the import map.
// Render on the GPU (render.mjs does by default on macOS): software WebGL is ~80x slower.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as M from './motion.js';

export { THREE };
export let R = null, ENV = null, FONT = null;
let composer = null, renderPass = null, bloomPass = null;

// font: a TTF/OTF in the film folder, for 3-D type in the display face (needs opentype.js)
export async function initGL({ font = null, exposure = 1.0 } = {}) {
  const cv = document.createElement('canvas');
  cv.width = M.W; cv.height = M.H;
  // preserveDrawingBuffer: the WebGL canvas is read back into the 2-D canvas after every render
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  R.setPixelRatio(1);
  R.setSize(M.W, M.H, false);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.NeutralToneMapping;
  R.toneMappingExposure = exposure;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  ENV = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
  // bloom: sets with bloom > 0 render opaque through it; the rest render with a transparent clear
  composer = new EffectComposer(R, new THREE.WebGLRenderTarget(M.W, M.H, { type: THREE.HalfFloatType, samples: 4 }));
  renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  bloomPass = new UnrealBloomPass(new THREE.Vector2(M.W, M.H), 0.5, 0.5, 0.85);
  composer.addPass(renderPass); composer.addPass(bloomPass); composer.addPass(new OutputPass());
  if (font) {
    const [{ TTFLoader }, { Font }, tg] = await Promise.all([import('three/addons/loaders/TTFLoader.js'),
      import('three/addons/loaders/FontLoader.js'), import('three/addons/geometries/TextGeometry.js')]);
    FONT = new Font(await new Promise((res, rej) => new TTFLoader().load(font, res, undefined, rej)));
    TextGeometry = tg.TextGeometry;
  }
}

// update the set, render it, composite onto ctx (honours ctx's transform; opts.alpha / opts.blend)
export function renderSet(ctx, set, t, u, opts = {}) {
  set.update(t, u, opts);
  if (set.bloom) {
    renderPass.scene = set.scene; renderPass.camera = set.camera;
    bloomPass.strength = set.bloom; bloomPass.radius = set.bloomRadius ?? 0.5; bloomPass.threshold = set.bloomThreshold ?? 0.85;
    R.setClearColor(0x000000, 1);
    composer.render();
  } else {
    R.setClearColor(0x000000, 0);
    R.render(set.scene, set.camera);
  }
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  if (opts.blend) ctx.globalCompositeOperation = opts.blend;
  ctx.drawImage(R.domElement, 0, 0);
  ctx.restore();
}

export const camera = (fov = 35, near = 0.1, far = 400) => new THREE.PerspectiveCamera(fov, M.W / M.H, near, far);
// place a camera; roll in radians about the view axis
export function lookFrom(cam, [x, y, z], [tx, ty, tz], roll = 0) {
  cam.position.set(x, y, z);
  cam.up.set(Math.sin(roll), Math.cos(roll), 0);
  cam.lookAt(tx, ty, tz);
}
// a dolly-zoom (vertigo): keep a subject at distance d0 the same size while the camera sits at d
export const dollyFov = (fov0, d0, d) => (2 * Math.atan(Math.tan((fov0 * Math.PI) / 360) * (d0 / d)) * 180) / Math.PI;

export function keyLights(scene, { key = 2.6, rim = 2.2, fill = 0.4, keyPos = [-4, 6, 6], rimPos = [5, 3, -6], keyColor = 0xfff4ea, rimColor = 0xffd2bc } = {}) {
  const k = new THREE.DirectionalLight(keyColor, key); k.position.set(...keyPos); scene.add(k);
  const r = new THREE.DirectionalLight(rimColor, rim); r.position.set(...rimPos); scene.add(r);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1410, fill));
  return { key: k, rim: r };
}

// 3-D type in the display face, centred on its bounding box (cached); needs initGL({ font })
const textCache = new Map();
let TextGeometry = null;
export function text3D(str, size = 1, depth = 0.25, bevel = 0.03, curve = 6) {
  if (!FONT || !TextGeometry) throw new Error('text3D: pass initGL({ font: "fonts/display.ttf" })');
  const key = `${str}|${size}|${depth}|${bevel}|${curve}`;
  if (textCache.has(key)) return textCache.get(key);
  const g = new TextGeometry(str, { font: FONT, size, depth, curveSegments: curve, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 3 });
  g.computeBoundingBox();
  const b = g.boundingBox;
  g.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -(b.max.z + b.min.z) / 2);
  textCache.set(key, g);
  return g;
}
// one mesh per glyph, laid out like the string (so each letter can fly in on its own spring)
export function glyphs3D(str, size, depth, material, bevel = 0.03) {
  const group = new THREE.Group();
  const adv = [...str].map((ch) => (ch === ' ' ? size * 0.35 : FONT.data.glyphs[ch] ? (FONT.data.glyphs[ch].ha * size) / FONT.data.resolution : size * 0.6));
  const total = adv.reduce((a, b) => a + b, 0);
  let x = -total / 2;
  const glyphs = [];
  [...str].forEach((ch, i) => {
    if (ch !== ' ') {
      const m = new THREE.Mesh(text3D(ch, size, depth, bevel), material);
      m.userData.home = new THREE.Vector3(x + adv[i] / 2, 0, 0);
      m.position.copy(m.userData.home);
      group.add(m); glyphs.push(m);
    }
    x += adv[i];
  });
  return { group, glyphs, width: total };
}

// 2-D drawn into a texture each frame (a character card, a screen, a sign): tex.draw((c, w, h) => {...})
export function canvasTexture(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.draw = (fn) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); fn(c, w, h); tex.needsUpdate = true; };
  tex.ctx = c; tex.cv = cv;
  return tex;
}
// canvas pixels are sRGB; a ShaderMaterial attribute or uniform colour must be linear
export const srgbToLinear = (v255) => (v255 / 255) ** 2.2;

// A 2-D figure standing in a 3-D set: a card that always faces the camera, plus the angle the camera
// sees it from, so the drawing can turn its head/body by that much. A billboard alone, seen while the
// camera orbits, reads as a cardboard cut-out; turning the drawing with the view reads as a figure.
export function billboard(mesh, cam) { mesh.lookAt(cam.position.x, mesh.position.y, cam.position.z); }
export const viewYaw = (camPos, objPos) => Math.atan2(camPos[0] - objPos[0], camPos[2] - objPos[2]);

// ---------------------------------------------------------------- the look: contact shadows + lens blur, in one pass
// opts: { focus (distance in metres), ap (blur strength), max (px), ao, haze: [color, start, end, amount], sat }
let look = null;
function makeLook() {
  const o = { type: THREE.HalfFloatType, samples: 4 }, rt = new THREE.WebGLRenderTarget(M.W, M.H, o); rt.depthTexture = new THREE.DepthTexture(M.W, M.H, THREE.UnsignedIntType);
  const ao = new THREE.WebGLRenderTarget(M.W >> 1, M.H >> 1), q = new THREE.PlaneGeometry(2, 2), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const U = { tC: { value: rt.texture }, tD: { value: rt.depthTexture }, tA: { value: ao.texture }, near: { value: 0.1 }, far: { value: 100 }, px: { value: new THREE.Vector2(1 / M.W, 1 / M.H) }, tanF: { value: new THREE.Vector2(1, 1) }, focus: { value: 2 }, ap: { value: 0 }, mx: { value: 12 }, aoK: { value: 1 }, aoR: { value: 0.16 }, sat: { value: 1.06 } };
  const V = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', Z = 'uniform sampler2D tD; uniform float near, far; float lz(vec2 u){ float d = texture2D(tD, u).x; return near * far / (far - d * (far - near)); }';
  const A = new THREE.ShaderMaterial({ uniforms: U, vertexShader: V, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: `varying vec2 v; uniform vec2 px, tanF; uniform float aoR; ${Z}
    vec3 P(vec2 u){ float z = lz(u); return vec3((u * 2.0 - 1.0) * tanF * z, -z); }
    void main(){ vec3 p = P(v); if (-p.z > far * 0.5) { gl_FragColor = vec4(1.0); return; }
      vec3 dx1 = P(v + vec2(px.x * 2.0, 0.0)) - p, dx2 = p - P(v - vec2(px.x * 2.0, 0.0)), dy1 = P(v + vec2(0.0, px.y * 2.0)) - p, dy2 = p - P(v - vec2(0.0, px.y * 2.0));
      vec3 n = normalize(cross(abs(dx1.z) < abs(dx2.z) ? dx1 : dx2, abs(dy1.z) < abs(dy2.z) ? dy1 : dy2));
      float ign = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2832, occ = 0.0; vec2 r = aoR / (tanF * -p.z) * 0.5; r = min(r, vec2(0.12));
      for (int i = 0; i < 10; i++) { float k = (float(i) + 0.5) / 10.0, a = ign + float(i) * 2.39996; vec3 d = P(v + vec2(cos(a), sin(a)) * r * sqrt(k)) - p; float l = length(d); occ += max(0.0, dot(d, n) - 0.012 * -p.z * 0.4) / (l + 1e-4) * smoothstep(aoR * 1.6, aoR * 0.2, l); }
      gl_FragColor = vec4(vec3(clamp(1.0 - occ / 10.0 * 2.1, 0.0, 1.0)), 1.0); }` });
  const F = new THREE.ShaderMaterial({ uniforms: U, vertexShader: V, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 v; uniform sampler2D tC, tA; uniform vec2 px; uniform float focus, ap, mx, aoK, sat; ${Z}
    float coc(float z){ return clamp(ap * abs(z - focus) / z - 0.6, 0.0, mx); }
    float occ(vec2 u){ vec2 o = px * 2.0; return (texture2D(tA, u + o * vec2(-.9, -.5)).r + texture2D(tA, u + o * vec2(.9, -.5)).r + texture2D(tA, u + o * vec2(-.5, .9)).r + texture2D(tA, u + o * vec2(.5, .9)).r) * 0.25; }
    vec3 C(vec2 u){ return min(texture2D(tC, u).rgb, vec3(4.0)); }
    void main(){ float z0 = lz(v), c0 = coc(z0); vec3 col = C(v); float tot = 1.0;
      if (ap > 0.0) { float a = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) * 6.2832; 
        for (int i = 1; i < 30; i++) { float r = mx * sqrt(float(i) / 29.0); a += 2.39996; vec2 u = v + vec2(cos(a), sin(a)) * r * px; float z = lz(u), c = coc(z); if (z > z0) c = min(c, c0 * 2.0); float m = smoothstep(r - 1.0, r + 1.0, c); col += mix(col / tot, C(u), m); tot += 1.0; } }
      col /= tot; float o = mix(1.0, occ(v), aoK); col *= mix(vec3(0.36, 0.22, 0.30), vec3(1.0), o); float g = dot(col, vec3(0.3, 0.59, 0.11)); col = max(vec3(0.0), mix(vec3(g), col, sat));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const sc = (m) => { const s = new THREE.Scene(); const k = new THREE.Mesh(q, m); k.frustumCulled = false; s.add(k); return s; }; return { rt, ao, U, cam, sA: sc(A), sF: sc(F) };
}
export function renderLook(ctx, scene, cam, o = {}) {
  look = look || makeLook(); const { U, rt, ao } = look; U.near.value = cam.near; U.far.value = cam.far; const th = Math.tan(cam.fov * Math.PI / 360); U.tanF.value.set(th * cam.aspect, th);
  U.focus.value = o.focus ?? 2; U.ap.value = o.ap ?? 0; U.mx.value = o.max ?? 12; U.aoK.value = o.ao ?? 1; U.aoR.value = o.aoR ?? 0.16; U.sat.value = o.sat ?? 1.06;
  R.setClearColor(0x000000, 1); R.setRenderTarget(rt); R.render(scene, cam); R.setRenderTarget(ao); R.render(look.sA, look.cam); R.setRenderTarget(null); R.render(look.sF, look.cam);
  ctx.save(); ctx.globalAlpha = o.alpha ?? 1; ctx.drawImage(R.domElement, 0, 0); ctx.restore();
}
