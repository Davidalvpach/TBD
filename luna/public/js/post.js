// Revelado de la imagen, en alto rango dinámico:
//  1. el mundo con su profundidad   2. oclusión ambiental y luz en el polvo (a media resolución)
//  3. mezcla y desenfoque de movimiento   4. manos en primera persona   5. resplandor
//  6. etalonaje de color, viñeta y grano
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const mat = (uniforms, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, ...o });
const LEVELS = 5;

export function createPost(renderer) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const qs = new THREE.Scene();
  qs.add(quad);
  const qc = new THREE.Camera();
  let main = null, mips = [], samples = 4, half = [], comp = null, vm = null;
  const M4 = () => ({ value: new THREE.Matrix4() }), V3 = () => ({ value: new THREE.Vector3() });
  const shared = { depth: { value: null }, invVP: M4(), camP: V3(), px: { value: new THREE.Vector2() } };
  const WORLD = `uniform sampler2D depth; uniform mat4 invVP; uniform vec3 camP; uniform vec2 px; varying vec2 vUv;
    vec3 worldAt(vec2 uv, float d) { vec4 p = invVP * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;

  // Oclusión ambiental + luz volumétrica: r = oclusión, g = Sol, b = foco, a = distancia
  const air = mat({ ...shared, proj: { value: 1 }, shadowMap: { value: null }, shadowM: M4(), sunDir: V3(), day: { value: 0 }, floorP: V3(), lampP: V3(), lampI: { value: 0 }, time: { value: 0 } }, `${WORLD}
    uniform float proj, day, lampI, time; uniform sampler2D shadowMap; uniform mat4 shadowM; uniform vec3 sunDir, floorP, lampP;
    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main() {
      float d = texture2D(depth, vUv).r; vec3 P = worldAt(vUv, min(d, 0.999999)) - camP; float dist = length(P); vec3 dir = P / dist;
      float jit = ign(gl_FragCoord.xy), ao = 1.0;
      if (dist < 70.0) {
        // normal reconstruida con el vecino más cercano en profundidad
        vec3 r = worldAt(vUv + vec2(px.x, 0.0), texture2D(depth, vUv + vec2(px.x, 0.0)).r) - camP, l = worldAt(vUv - vec2(px.x, 0.0), texture2D(depth, vUv - vec2(px.x, 0.0)).r) - camP;
        vec3 u = worldAt(vUv + vec2(0.0, px.y), texture2D(depth, vUv + vec2(0.0, px.y)).r) - camP, b = worldAt(vUv - vec2(0.0, px.y), texture2D(depth, vUv - vec2(0.0, px.y)).r) - camP;
        vec3 dx = abs(length(r) - dist) < abs(length(l) - dist) ? r - P : P - l, dy = abs(length(u) - dist) < abs(length(b) - dist) ? u - P : P - b;
        vec3 n = normalize(cross(dx, dy));
        float R = 0.35 + dist * 0.03, rad = min(R * proj / dist, 0.16), sum = 0.0;
        for (int i = 0; i < 12; i++) {
          float k = (float(i) + jit) / 12.0, th = float(i) * 2.39996323 + jit * 6.2831853;
          vec2 uv = vUv + vec2(cos(th) * px.x / px.y, sin(th)) * rad * k;
          vec3 v = worldAt(uv, texture2D(depth, uv).r) - camP - P; float vv = dot(v, v);
          sum += max(0.0, dot(v, n) / sqrt(vv + 0.0001) - 0.12) * smoothstep(R * R, 0.0, vv);
        }
        ao = mix(clamp(1.0 - sum / 12.0 * 2.6, 0.0, 1.0), 1.0, smoothstep(45.0, 70.0, dist));
      }
      // polvo flotando a ras de suelo: se ilumina salvo donde algo le hace sombra
      float far = min(dist, 48.0), st = far / 14.0, vol = 0.0;
      if (day > 0.0) {
        for (int i = 0; i < 14; i++) {
          vec3 q = camP + dir * (float(i) + jit) * st;
          vec4 s = shadowM * vec4(q, 1.0); s.xyz /= s.w;
          float lit = all(greaterThan(s.xyz, vec3(0.0))) && all(lessThan(s.xyz, vec3(1.0))) ? step(s.z - 0.0003, texture2D(shadowMap, s.xy).r) : 1.0;
          float wisps = 0.75 + 0.25 * sin(q.x * 0.5 + time * 0.2) * sin(q.z * 0.43 - time * 0.13);
          vol += lit * wisps * exp(-max(q.y - floorP.y + 0.5, 0.0) / 3.5) * st;
        }
        float mu = dot(dir, sunDir), g = 0.68;
        vol *= day * 0.00085 * (0.25 + (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5));
      }
      // foco de los sitios: integral exacta de una luz puntual a lo largo de la mirada
      float lamp = 0.0;
      if (lampI > 0.0) {
        vec3 q = camP - lampP; float b = dot(q, dir), c = sqrt(max(dot(q, q) - b * b, 4.0));
        lamp = lampI * (atan((min(dist, 400.0) + b) / c) - atan(b / c)) / c;
      }
      gl_FragColor = vec4(ao, vol, lamp, min(dist, 3000.0)); // el búfer no admite más de 65504
    }`);
  const blur = mat({ t: { value: null }, dirP: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 dirP; varying vec2 vUv;
    void main() { vec4 c = texture2D(t, vUv); vec3 s = c.rgb; float w = 1.0;
      for (int i = -4; i <= 4; i++) { if (i == 0) continue;
        vec4 q = texture2D(t, vUv + dirP * float(i)); float k = exp(-float(i * i) / 10.0) * max(0.0, 1.0 - abs(q.a - c.a) / (0.06 * c.a + 0.05)); s += q.rgb * k; w += k; }
      gl_FragColor = vec4(s / w, c.a); }`);
  // Mezcla y desenfoque de movimiento por cámara. El astronauta (focus) queda nítido.
  const mix_ = mat({ ...shared, t: { value: null }, air: { value: null }, prevVP: M4(), blurK: { value: 0 }, focus: V3(), focusR: { value: 0 }, fx: { value: 1 } }, `${WORLD}
    uniform sampler2D t, air; uniform mat4 prevVP; uniform float blurK, focusR, fx; uniform vec3 focus;
    void main() {
      vec3 c = texture2D(t, vUv).rgb;
      if (blurK > 0.0) {
        vec3 P = worldAt(vUv, min(texture2D(depth, vUv).r, 0.999999)); vec4 q = prevVP * vec4(P, 1.0);
        vec2 v = q.w > 0.0 ? (vUv - (q.xy / q.w * 0.5 + 0.5)) * blurK : vec2(0.0);
        float l = length(v); v *= min(1.0, 0.035 / max(l, 1e-6));
        if (focusR > 0.0) v *= smoothstep(focusR, focusR * 1.6, distance(P, focus));
        if (l > 0.0006) {
          float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
          for (int i = 1; i < 9; i++) c += min(texture2D(t, vUv + v * ((float(i) + j) / 9.0 - 0.5)).rgb, vec3(12.0));
          c /= 9.0;
        }
      }
      if (fx > 0.0) {
        vec4 a = texture2D(air, vUv);
        float l = max(c.r, max(c.g, c.b));
        c *= mix(1.0, a.r, 0.95 - 0.35 * smoothstep(0.3, 1.2, l)); // donde da el Sol la oclusión pesa menos
        c += a.g * vec3(1.0, 0.86, 0.68) + a.b * vec3(1.0, 0.93, 0.8);
      }
      gl_FragColor = vec4(c, 1.0);
    }`);
  const over = mat({ t: { value: null } }, 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });

  const down = mat({ t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } }, `
    uniform sampler2D t; uniform vec2 px; uniform float cut; varying vec2 vUv;
    vec3 s(vec2 o){ return min(texture2D(t, vUv + o * px).rgb, vec3(40.0)); }
    void main(){
      vec3 a = s(vec2(0.0)) * 0.25 + (s(vec2(1.0, 1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, -1.0))) * 0.125
        + (s(vec2(2.0, 0.0)) + s(vec2(-2.0, 0.0)) + s(vec2(0.0, 2.0)) + s(vec2(0.0, -2.0))) * 0.0625;
      if (cut > 0.0) { float l = max(a.r, max(a.g, a.b)); a *= max(0.0, l - cut) / max(l, 0.001); }
      gl_FragColor = vec4(a, 1.0); }`);
  const up = mat({ t: { value: null }, px: { value: new THREE.Vector2() } }, `
    uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    void main(){
      vec3 a = texture2D(t, vUv).rgb * 0.25;
      a += (texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb) * 0.125;
      a += (texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb) * 0.0625;
      gl_FragColor = vec4(a, 1.0); }`, { blending: THREE.AdditiveBlending, transparent: true });
  const out = mat({ t: { value: null }, b: { value: null }, bloom: { value: 0.16 }, exposure: { value: 1.25 }, time: { value: 0 }, vig: { value: 0.32 }, night: { value: 0 } }, `
    uniform sampler2D t; uniform sampler2D b; uniform float bloom; uniform float exposure; uniform float time; uniform float vig; uniform float night; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec3 c = texture2D(t, vUv).rgb + texture2D(b, vUv).rgb * bloom;
      vec2 q = vUv - 0.5;
      c *= 1.0 - vig * smoothstep(0.15, 0.75, dot(q, q) * 1.6);
      c = aces(c * exposure);
      // etalonaje: sombras frías, luces cálidas, contraste suave y color más vivo
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.14);
      c *= mix(mix(vec3(0.86, 0.97, 1.16), vec3(1.035, 1.0, 0.945), smoothstep(0.02, 0.5, l)), vec3(0.88, 0.98, 1.14), night * 0.6);
      c = clamp(c, 0.0, 1.0);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.16) + vec3(0.0012, 0.002, 0.0038) * (1.0 - l);
      gl_FragColor = sRGBTransferOETF(vec4(c, 1.0));
      gl_FragColor.rgb += (h(gl_FragCoord.xy) - 0.5) / 90.0; }`);

  function size() {
    const v = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (main && main.width === v.x && main.height === v.y && main.samples === samples) return;
    main?.depthTexture?.dispose(); main?.dispose(); mips.forEach((m) => m.dispose()); half.forEach((m) => m.dispose()); comp?.dispose(); vm?.dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    main = new THREE.WebGLRenderTarget(v.x, v.y, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(v.x, v.y, THREE.UnsignedIntType) });
    comp = new THREE.WebGLRenderTarget(v.x, v.y, o);
    vm = new THREE.WebGLRenderTarget(v.x, v.y, { type: THREE.HalfFloatType, samples });
    half = [0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(1, v.x >> 1), Math.max(1, v.y >> 1), o));
    mips = [];
    for (let i = 1; i <= LEVELS; i++) mips.push(new THREE.WebGLRenderTarget(Math.max(1, v.x >> i), Math.max(1, v.y >> i), o));
  }
  function pass(m, target) {
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(qs, qc);
  }
  const vp = new THREE.Matrix4(), prev = new THREE.Matrix4();
  let hasPrev = false;
  // world, hands: funciones que dibujan. s: datos de la escena para los efectos (null = sin efectos)
  function render({ world, hands = null, camera, s = null, t, dt = 0 }) {
    size();
    renderer.setRenderTarget(main);
    renderer.clear();
    world();
    let base = main;
    if (s) {
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      shared.depth.value = main.depthTexture;
      shared.invVP.value.copy(vp).invert();
      shared.camP.value.setFromMatrixPosition(camera.matrixWorld);
      shared.px.value.set(1 / main.width, 1 / main.height);
      const light = s.sun.shadow, map = light.map?.depthTexture;
      const fx = s.effects && map;
      if (fx) {
        const A = air.uniforms;
        A.proj.value = camera.projectionMatrix.elements[5] * 0.5;
        A.shadowMap.value = map; A.shadowM.value.copy(light.matrix);
        A.sunDir.value.copy(s.sunDir); A.day.value = s.day; A.floorP.value.copy(s.floor); A.time.value = t;
        A.lampP.value.copy(s.lamp.position); A.lampI.value = s.lamp.intensity * 0.00018 * (1 - 0.8 * s.day);
        pass(air, half[0]);
        for (const [a, b, x, y] of [[0, 1, 1, 0], [1, 0, 0, 1]]) {
          blur.uniforms.t.value = half[a].texture; blur.uniforms.dirP.value.set(x / half[0].width, y / half[0].height);
          pass(blur, half[b]);
        }
      }
      const M = mix_.uniforms;
      M.t.value = main.texture; M.air.value = half[0].texture; M.fx.value = fx ? 1 : 0;
      M.prevVP.value.copy(prev);
      // obturador de 1/100 s: el desenfoque no depende de los cuadros por segundo
      M.blurK.value = s.motion && hasPrev && dt > 0 ? Math.min(1, 0.01 / dt) : 0;
      M.focus.value.copy(s.focus); M.focusR.value = hands ? 0 : s.focusR;
      pass(mix_, comp);
      prev.copy(vp); hasPrev = true;
      base = comp;
      if (hands) {
        renderer.setRenderTarget(vm);
        renderer.setClearAlpha(0); renderer.clear(); hands(); renderer.setClearAlpha(1);
        over.uniforms.t.value = vm.texture;
        pass(over, comp);
      }
    }
    let src = base;
    for (let i = 0; i < LEVELS; i++) {
      down.uniforms.t.value = src.texture;
      down.uniforms.px.value.set(1 / src.width, 1 / src.height);
      down.uniforms.cut.value = i === 0 ? 1.0 : 0;
      pass(down, mips[i]);
      src = mips[i];
    }
    for (let i = LEVELS - 1; i > 0; i--) {
      up.uniforms.t.value = mips[i].texture;
      up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height);
      pass(up, mips[i - 1]);
    }
    out.uniforms.t.value = base.texture;
    out.uniforms.night.value = s ? 1 - s.day : 0;
    out.uniforms.b.value = mips[0].texture;
    out.uniforms.time.value = t % 10;
    pass(out, null);
  }
  // al mover el origen del mundo no hay cuadro anterior con el que comparar
  return { render, cut: () => { hasPrev = false; }, setSamples: (n) => { samples = n; }, uniforms: out.uniforms };
}
