// Revelado de la imagen: se dibuja en alto rango dinámico, se añade el resplandor
// de lo muy brillante (Sol, meteoritos, láser) y se convierte a color de pantalla.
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
  let main = null, mips = [], samples = 4;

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
  const out = mat({ t: { value: null }, b: { value: null }, bloom: { value: 0.16 }, exposure: { value: 1.25 }, time: { value: 0 }, vig: { value: 0.32 } }, `
    uniform sampler2D t; uniform sampler2D b; uniform float bloom; uniform float exposure; uniform float time; uniform float vig; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec3 c = texture2D(t, vUv).rgb + texture2D(b, vUv).rgb * bloom;
      vec2 q = vUv - 0.5;
      c *= 1.0 - vig * smoothstep(0.15, 0.75, dot(q, q) * 1.6);
      c = aces(c * exposure);
      gl_FragColor = sRGBTransferOETF(vec4(c, 1.0));
      gl_FragColor.rgb += (h(gl_FragCoord.xy) - 0.5) / 90.0; }`);

  function size() {
    const v = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (main && main.width === v.x && main.height === v.y && main.samples === samples) return;
    main?.dispose(); mips.forEach((m) => m.dispose());
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    main = new THREE.WebGLRenderTarget(v.x, v.y, { type: THREE.HalfFloatType, samples });
    mips = [];
    for (let i = 1; i <= LEVELS; i++) mips.push(new THREE.WebGLRenderTarget(Math.max(1, v.x >> i), Math.max(1, v.y >> i), o));
  }
  function pass(m, target) {
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(qs, qc);
  }
  // draw(): dibuja las escenas en el destino que ya está puesto
  function render(draw, t) {
    size();
    renderer.setRenderTarget(main);
    renderer.clear();
    draw();
    let src = main;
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
    out.uniforms.t.value = main.texture;
    out.uniforms.b.value = mips[0].texture;
    out.uniforms.time.value = t % 10;
    pass(out, null);
  }
  return { render, setSamples: (n) => { samples = n; }, uniforms: out.uniforms };
}
