// El suelo lunar: material del terreno con grano de regolito, sombras del Sol,
// huellas, zonas limpias, marcas de impacto y los círculos de juego.
import * as THREE from 'three';
import { rng, noise3 } from './util.js';

const TILES = [2.7, 19, 150]; // metros que cubre la textura de detalle en cada escala
const NOISE_M = [40, 700]; // metros por celda del ruido calculado en la GPU (cerca y lejos)
const TRAIL = 1024, TRAIL_M = 48; // mapa de huellas: 1024 px para 48 m

// Relieve fino repetible: grano, piedrecitas y cráteres diminutos → normal + altura + tono
function detailTexture() {
  const S = 512, h = new Float32Array(S * S), rnd = rng(5);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let v = 0, a = 1;
      for (let o = 0; o < 6; o++) { const f = 4 << o; v += noise3((x / S) * f, (y / S) * f, 0.5, 40 + o, f) * a; a *= 0.6; }
      h[y * S + x] = v * 0.42;
    }
  const stamp = (cx, cy, r, fn) => {
    for (let y = Math.floor(-r * 1.6); y <= r * 1.6; y++)
      for (let x = Math.floor(-r * 1.6); x <= r * 1.6; x++) h[((cy + y + S) % S) * S + ((cx + x + S) % S)] += fn(Math.hypot(x, y) / r);
  };
  for (let i = 0; i < 230; i++) { // hoyitos con borde
    const r = 3 + rnd() ** 4 * 34;
    stamp((rnd() * S) | 0, (rnd() * S) | 0, r, (d) => (d < 1 ? (d * d - 1) * 0.05 * r : 0) + Math.exp(-(((d - 1) / 0.25) ** 2)) * 0.017 * r);
  }
  for (let i = 0; i < 900; i++) { const r = 1.5 + rnd() ** 3 * 5; stamp((rnd() * S) | 0, (rnd() * S) | 0, r, (d) => (d < 1 ? Math.sqrt(1 - d * d) * 0.2 * r : 0)); }
  const px = new Uint8Array(S * S * 4), at = (x, y) => h[((y + S) % S) * S + ((x + S) % S)];
  const b = (v) => Math.max(0, Math.min(255, v * 127 + 128));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++)
      px.set([b((at(x + 1, y) - at(x - 1, y)) * 0.9), b((at(x, y + 1) - at(x, y - 1)) * 0.9), b(at(x, y) * 0.5), b(noise3((x / S) * 8, (y / S) * 8, 3.5, 90, 8) * 0.6 + noise3((x / S) * 64, (y / S) * 64, 3.5, 91, 64) * 0.4)], (y * S + x) * 4);
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export function createGround(TEX, cleanTex) {
  const v3 = () => ({ value: new THREE.Vector3() });
  const trail = new Uint8Array(TRAIL * TRAIL).fill(128);
  const trailTex = new THREE.DataTexture(trail, TRAIL, TRAIL, THREE.RedFormat);
  trailTex.wrapS = trailTex.wrapT = THREE.RepeatWrapping;
  trailTex.magFilter = trailTex.minFilter = THREE.LinearFilter;
  trailTex.needsUpdate = true;

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    cleanTex: { value: cleanTex }, detail: { value: detailTexture() }, trailTex: { value: trailTex }, trailOff: { value: new THREE.Vector2() },
    nOff: { value: NOISE_M.map(() => new THREE.Vector2()) }, octaves: { value: 6 }, scorchN: { value: 0 },
    off: { value: TILES.map(() => new THREE.Vector2()) },
    sunDir: v3(), camPos: v3(), myPos: v3(), ringC: v3(), ringR: { value: 0 }, time: { value: 0 },
    siteC: v3(), siteR: { value: 0 }, evC: v3(), evR: { value: 0 },
    scanC: v3(), scanR: { value: 0 }, scanA: { value: 0 },
    scorch: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, 0)) }, // x, z, radio, calor
  };
  const material = new THREE.ShaderMaterial({
    uniforms, lights: true,
    vertexShader: /* glsl */ `
      attribute float alb;
      varying vec3 vPos; varying vec3 vN; varying float vAlb; varying vec3 vView;
      #include <common>
      #include <shadowmap_pars_vertex>
      void main() {
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        #include <worldpos_vertex>
        #include <shadowmap_vertex>
        vPos = position; vN = normal; vAlb = alb; vView = mvPosition.xyz;
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform sampler2D cleanTex, detail, trailTex; uniform vec2 off[3]; uniform vec2 nOff[2]; uniform int octaves, scorchN; uniform vec2 trailOff;
      uniform vec3 sunDir, camPos, myPos, ringC, siteC, evC, scanC;
      uniform float ringR, time, siteR, evR, scanR, scanA;
      uniform vec4 scorch[10];
      varying vec3 vPos; varying vec3 vN; varying float vAlb; varying vec3 vView;
      float trailAt(vec2 p) { return texture2D(trailTex, p / ${TRAIL_M.toFixed(1)} + trailOff).r - 0.502; }
      // Ruido de gradiente en 2D que se repite cada 256 celdas: x = valor, yz = pendiente
      vec2 gdir(ivec2 c, uint s) {
        uvec2 q = uvec2(c & 255);
        uint h = q.x * 374761393u + q.y * 668265263u + s * 1274126177u;
        h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16;
        float a = float(h & 1023u) * 0.00613592315;
        return vec2(cos(a), sin(a));
      }
      vec3 gn(vec2 p, uint s) {
        vec2 fl = floor(p), f = p - fl; ivec2 i = ivec2(fl);
        vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
        vec2 ga = gdir(i, s), gb = gdir(i + ivec2(1, 0), s), gc = gdir(i + ivec2(0, 1), s), gd = gdir(i + ivec2(1, 1), s);
        float a = dot(ga, f), b = dot(gb, f - vec2(1.0, 0.0)), c = dot(gc, f - vec2(0.0, 1.0)), d = dot(gd, f - vec2(1.0));
        float k = a - b - c + d;
        return vec3(a + u.x * (b - a) + u.y * (c - a) + u.x * u.y * k,
          ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) + du * (u.yx * k + vec2(b, c) - a)) * 1.4;
      }
      // Textura de detalle sin repetición visible: mezcla dos lecturas según un ruido
      vec4 grain(vec2 p, float m) {
        vec2 gx = dFdx(p), gy = dFdy(p); // fuera de las ramas, donde sí están definidas
        if (m <= 0.0) return textureGrad(detail, p, gx, gy);
        vec4 b = textureGrad(detail, -p.yx + vec2(0.37, 0.71), -gx.yx, -gy.yx); b.xy = 1.004 - b.yx;
        return m >= 1.0 ? b : mix(textureGrad(detail, p, gx, gy), b, m);
      }
      void main() {
        vec3 n = normalize(vN);
        vec3 toCam = camPos - vPos; float dist = length(toCam); vec3 v = toCam / dist;
        // grano del regolito a tres escalas
        vec2 pn = vPos.xz / 40.0 + nOff[0], pf = vPos.xz / 700.0 + nOff[1];
        // suma de octavas: ondas de 40 m hasta 1 m; las que no caben en un píxel se apagan
        vec3 nz = vec3(0.0); float amp = 0.5, fr = 1.0, fine = 0.0;
        float px = dist * 0.0022 / max(dot(n, v), 0.12);
        for (int i = 0; i < octaves; i++) {
          float w = 40.0 / fr, vis = 1.0 - smoothstep(0.15, 0.5, px / w);
          if (vis <= 0.0) break;
          vec3 q = gn(pn * fr, uint(i));
          nz += vec3(q.x, q.yz * fr / 40.0) * amp * vis;
          if (i > 2) fine += q.x * amp * 5.0 * vis;
          amp *= 0.5; fr *= 2.0;
        }
        // manchas grandes deformadas por otro ruido: polvo de distinta edad
        vec3 w1 = gn(pf, 20u);
        float patch_ = gn(pf * 2.0 + w1.yz * 0.35, 21u).x * 0.6 + gn(pf * 6.0 + w1.zy * 0.5, 22u).x * 0.4;
        float mixer = smoothstep(-0.18, 0.18, nz.x + 0.25 * patch_);
        vec4 d1 = grain(vPos.xz / 2.7 + off[0], mixer);
        vec4 d2 = grain(vPos.zx / 19.0 + off[1], smoothstep(-0.12, 0.12, patch_));
        vec4 d3 = texture2D(detail, vPos.xz / 150.0 + off[2]);
        float f1 = 1.0 - smoothstep(12.0, 70.0, dist), f2 = 1.0 - smoothstep(100.0, 600.0, dist), f3 = 1.0 - smoothstep(1500.0, 9000.0, dist);

        // limpio o sucio, con borde irregular como polvo barrido
        vec2 uv = vPos.xz / ${TEX.toFixed(1)} + 0.5;
        float c = 0.0;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
          float raw = texture2D(cleanTex, uv).r;
          c = smoothstep(0.34, 0.62, raw + ((d1.b - 0.5) * 0.4 * f1 + fine * 0.55) * step(0.02, raw) * step(raw, 0.98));
        }

        vec2 g = (d1.xy - 0.502) * 1.25 * f1 * (1.0 - 0.55 * c) + (d2.yx - 0.502) * 1.0 * f2 * (1.0 - 0.45 * c) + (d3.xy - 0.502) * 0.7 * f3 + nz.yz * 1.7 * (1.0 - 0.5 * c);
        // huellas y rodadas alrededor del jugador
        float td = length(vPos.xz - myPos.xz), tf = 1.0 - smoothstep(17.0, 22.0, td), tr = 0.0;
        if (tf > 0.0) {
          float e = ${(TRAIL_M / TRAIL).toFixed(5)};
          tr = trailAt(vPos.xz) * tf;
          g += vec2(trailAt(vPos.xz + vec2(e, 0.0)) - trailAt(vPos.xz - vec2(e, 0.0)), trailAt(vPos.xz + vec2(0.0, e)) - trailAt(vPos.xz - vec2(0.0, e))) * 1.5 * tf;
        }
        n = normalize(n - vec3(g.x, 0.0, g.y));

        float tone = vAlb * (1.0 + (d1.b - 0.5) * 0.55 * f1 + (d2.a - 0.5) * 0.5 * f2 + (d3.a - 0.5) * 0.3 * f3 + nz.x * 0.35 + patch_ * 0.42);
        vec3 dirty = vec3(0.105, 0.098, 0.09) * tone * (vec3(1.0) + vec3(0.07, 0.0, -0.08) * patch_);
        vec3 clean = vec3(0.235, 0.245, 0.27) * (0.62 + 0.38 * tone);
        vec3 base = mix(dirty, clean, c) * (1.0 + min(tr, 0.0) * 0.9);

        // marcas de impacto: hollín con rayos y centro al rojo que se enfría
        vec3 hot = vec3(0.0);
        for (int i = 0; i < scorchN; i++) {
          vec4 s = scorch[i];
          if (s.z <= 0.0) continue;
          vec2 q = vPos.xz - s.xy; float r = length(q) / s.z;
          if (r > 2.2) continue;
          float ray = 0.75 + 0.25 * sin(atan(q.y, q.x) * 13.0 + s.x) * sin(atan(q.y, q.x) * 5.0);
          base *= 1.0 - 0.72 * (1.0 - smoothstep(0.35, 2.1 * ray, r));
          hot += vec3(5.0, 1.1, 0.15) * s.w * (1.0 - smoothstep(0.0, 0.6, r)) * (0.4 + d1.b);
        }

        // el regolito devuelve la luz hacia el Sol: menos caída que un material normal
        float ndl = dot(n, sunDir);
        float sl = ndl > 0.0 ? pow(ndl, 0.8) : 0.0;
        float day = smoothstep(-0.02, 0.06, sunDir.y);
        float sh = getShadowMask();
        sl *= day * sh;
        float back = pow(max(dot(v, sunDir), 0.0), 10.0) * 0.55;
        float lamp = max(dot(n, v), 0.0) * clamp(1.0 - dist / 45.0, 0.0, 1.0);
        vec3 col = base * (vec3(1.0, 0.965, 0.91) * sl * (2.1 + back) + vec3(0.035, 0.04, 0.052) * (0.6 + 0.4 * n.y) * (0.35 + day) + vec3(0.5, 0.48, 0.42) * lamp * (1.0 - 0.6 * day));
        // brillo según la rugosidad: el polvo es mate; lo barrido, pulido a manchas
        float rough = clamp(mix(0.95, 0.4, c) + (d1.b - 0.5) * 0.45 - fine * 0.25 * c + (d2.a - 0.5) * 0.3 * c, 0.2, 1.0);
        vec3 hv = normalize(sunDir + v);
        float a2 = rough * rough * rough * rough, nh = max(dot(n, hv), 0.0), nv = max(dot(n, v), 0.05), dn = nh * nh * (a2 - 1.0) + 1.0;
        float fr0 = 0.04 + 0.96 * pow(1.0 - max(dot(v, hv), 0.0), 5.0);
        col += vec3(1.0, 0.965, 0.91) * sl * min(a2 / (dn * dn) * fr0 * 0.25 / nv, 3.0) * (0.35 + 0.65 * c);
        float gl = fract(sin(dot(floor((vPos.xz + 300.0) * 28.0), vec2(12.99, 78.23))) * 43758.5);
        col += step(0.9965, gl) * c * sl * f1 * pow(max(sin(gl * 90000.0 + dot(v, vec3(40.0, 23.0, 31.0))), 0.0), 6.0) * 3.0 * (1.0 - smoothstep(5.0, 22.0, dist));

        #if NUM_POINT_LIGHTS > 0
          vec3 nvw = normalize((viewMatrix * vec4(n, 0.0)).xyz);
          IncidentLight pl;
          #pragma unroll_loop_start
          for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
            getPointLightInfo(pointLights[i], vView, pl);
            col += base * pl.color * max(dot(nvw, pl.direction), 0.0) * 0.32;
          }
          #pragma unroll_loop_end
        #endif
        col += hot;

        if (siteR > 0.0) {
          // zona protegida de un sitio histórico: borde dorado y reflectores
          float d = length(vPos.xz - siteC.xz);
          float w = max(0.3, dist * 0.004);
          float edge = 1.0 - smoothstep(0.0, w, abs(d - siteR));
          float dash = step(0.5, fract(atan(vPos.z - siteC.z, vPos.x - siteC.x) * 24.0));
          col = mix(col, vec3(1.0, 0.72, 0.22), edge * (0.2 + 0.65 * dash));
          float flood = 1.0 - smoothstep(siteR * 0.5, siteR * 1.5, d);
          col += base * vec3(1.0, 0.94, 0.82) * 1.1 * flood * (1.0 - day) * (0.5 + 0.5 * n.y);
        }
        if (evR > 0.0) {
          float d = length(vPos.xz - evC.xz);
          float edge = 1.0 - smoothstep(0.0, max(1.0, dist * 0.004), abs(d - evR));
          col = mix(col, vec3(2.4, 0.6, 0.1), edge * (0.5 + 0.3 * sin(time * 4.0)));
          col += vec3(0.022, 0.005, 0.0) * (1.0 - smoothstep(evR - 2.0, evR, d));
        }
        if (scanA > 0.0) {
          float d = length(vPos.xz - scanC.xz);
          float wave = smoothstep(scanR - 14.0, scanR, d) * step(d, scanR);
          vec2 gr = abs(fract(vPos.xz * 0.5) - 0.5);
          col += vec3(0.1, 0.9, 1.0) * scanA * (wave * wave * (0.25 + 0.5 * step(0.47, max(gr.x, gr.y))) + (1.0 - smoothstep(0.0, 0.5, abs(d - scanR))) * 1.4);
        }
        if (ringR > 0.0) {
          float d = length(vPos.xz - ringC.xz);
          float w = max(0.035, ringR * 0.012) + dist * 0.0012;
          float ring = 1.0 - smoothstep(0.0, w, abs(d - ringR));
          col = mix(col, vec3(1.5, 0.5, 0.08), ring * (0.55 + 0.2 * sin(time * 5.0)));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });

  // Desplazamiento acumulado del origen: el grano y las huellas no se mueven al recentrar
  const acc = [0, 0];
  function applyOffsets() {
    TILES.forEach((T, i) => {
      const a = (acc[0] / T) % 1, b = (acc[1] / T) % 1;
      if (i === 1) uniforms.off.value[i].set(b, a); else uniforms.off.value[i].set(a, b);
    });
    NOISE_M.forEach((T, i) => uniforms.nOff.value[i].set((acc[0] / T) % 256, (acc[1] / T) % 256));
    uniforms.trailOff.value.set((acc[0] / TRAIL_M) % 1, (acc[1] / TRAIL_M) % 1);
  }
  function shift(x, z, jump) {
    acc[0] += x; acc[1] += z;
    if (jump) { trail.fill(128); last = null; trailTex.needsUpdate = true; for (const s of uniforms.scorch.value) s.set(0, 0, 0, 0); }
    else for (const s of uniforms.scorch.value) { s.x -= x; s.y -= z; }
    applyOffsets();
  }
  const wrap = (v) => ((Math.round(v) % TRAIL) + TRAIL) % TRAIL;
  const PX = TRAIL / TRAIL_M;
  let last = null;
  // Borra la franja que queda al otro lado del mapa circular al avanzar
  function follow(x, z) {
    const cx = Math.round((x + acc[0]) * PX), cz = Math.round((z + acc[1]) * PX);
    if (last && (last[0] !== cx || last[1] !== cz)) {
      const h = TRAIL / 2, nx = Math.min(TRAIL, Math.abs(cx - last[0])), nz = Math.min(TRAIL, Math.abs(cz - last[1]));
      for (let k = 0; k < nx; k++) { const c = wrap(cx + h + (cx > last[0] ? -k : k)); for (let r = 0; r < TRAIL; r++) trail[r * TRAIL + c] = 128; }
      for (let k = 0; k < nz; k++) { const r = wrap(cz + h + (cz > last[1] ? -k : k)); trail.fill(128, r * TRAIL, r * TRAIL + TRAIL); }
    }
    last = [cx, cz];
    uniforms.myPos.value.set(x, 0, z);
  }
  // Graba una forma en el suelo: shape(u, v) en metros → profundidad de -1 a 1 (o 0)
  function stamp(x, z, ang, half, shape) {
    if (last && Math.hypot(x - uniforms.myPos.value.x, z - uniforms.myPos.value.z) > 20) return;
    const cx = (x + acc[0]) * PX, cz = (z + acc[1]) * PX, r = Math.ceil(half * PX), ca = Math.cos(ang), sa = Math.sin(ang);
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const X = Math.round(cx) + i, Z = Math.round(cz) + j, dx = (X - cx) / PX, dz = (Z - cz) / PX;
        const d = shape(dx * ca - dz * sa, dx * sa + dz * ca);
        if (d) trail[wrap(Z) * TRAIL + wrap(X)] = 128 + d * 127;
      }
    trailTex.needsUpdate = true;
  }
  const boot = (u, v) => {
    const w = 0.085 + (v > 0 ? 0.018 : 0), e = Math.hypot(u / w, v / 0.19);
    if (e > 1.35) return 0;
    if (e > 1) return 0.3 * (1.35 - e) / 0.35;
    return Math.floor((v + 1) * 22) % 2 ? -0.75 : -0.4;
  };
  const tread = (u, v) => (Math.abs(u) > 0.17 ? 0 : Math.floor((v + 40) * 9 + Math.abs(u) * 8) % 2 ? -0.7 : -0.25);
  let nextScorch = 0;
  return {
    material, uniforms, shift, follow,
    // ang: rumbo de quien pisa (0 = norte, que en local es -z)
    footprint: (x, z, ang) => stamp(x, z, Math.PI - ang, 0.27, boot),
    treadmark: (x, z, ang) => stamp(x, z, Math.PI - ang, 0.3, tread),
    scorch(x, z, r) { uniforms.scorchN.value = Math.min(10, nextScorch + 1); uniforms.scorch.value[nextScorch++ % 10].set(x, z, r, 1); },
    cool(dt) { for (const s of uniforms.scorch.value) s.w = Math.max(0, s.w - dt * 0.14); },
  };
}
