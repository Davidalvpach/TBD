// Sombras suaves de verdad: nítidas junto al objeto y más difusas cuanto más lejos
// cae la sombra (PCSS). Sustituye el cálculo de sombras de Three.js.
import * as THREE from 'three';

export const SHADOW_DEPTH = 899; // metros entre el plano cercano y el lejano de la luz

export function installSoftShadows() {
  const C = THREE.ShaderChunk, src = C.shadowmap_pars_fragment;
  const a = src.lastIndexOf('float getShadow( sampler2D shadowMap,'), b = src.indexOf('#endif', src.indexOf('return', a));
  if (a < 0 || b < 0) return false;
  // shadowRadius trae cuánto mide un metro en el mapa de sombras
  C.shadowmap_pars_fragment = src.slice(0, a) + `float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
      vec3 sc = shadowCoord.xyz / shadowCoord.w;
      sc.z += shadowBias;
      if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
      float phi = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
      float sum = 0.0, cnt = 0.0;
      for (int i = 0; i < 8; i++) {
        float r = sqrt((float(i) + 0.5) / 8.0), th = float(i) * 2.39996323 + phi;
        float z = texture2D(shadowMap, sc.xy + vec2(cos(th), sin(th)) * r * 0.5 * shadowRadius).r;
        if (z < sc.z - 0.00025) { sum += z; cnt += 1.0; }
      }
      if (cnt == 0.0) {
        if (texture2D(shadowMap, sc.xy).r >= sc.z) return 1.0;
        sum = sc.z; cnt = 1.0;
      }
      float gap = (sc.z - sum / cnt) * ${SHADOW_DEPTH.toFixed(1)}; // metros entre lo que tapa y el suelo
      if (cnt > 7.5 && gap * 0.045 < 0.25) return 1.0 - shadowIntensity; // sombra plena, lejos del borde
      float size = clamp(gap * 0.045, 0.012, 0.9);
      float radius = max(size * shadowRadius, 1.1 / shadowMapSize.x);
      float z = sc.z - radius / shadowRadius * 0.35 / ${SHADOW_DEPTH.toFixed(1)};
      float lit = 0.0;
      for (int i = 0; i < 12; i++) {
        float r = sqrt((float(i) + 0.5) / 12.0), th = float(i) * 2.39996323 + phi;
        lit += step(z, texture2D(shadowMap, sc.xy + vec2(cos(th), sin(th)) * r * radius).r);
      }
      // hacia el borde del mapa la sombra se desvanece en vez de cortarse
      vec2 e = abs(sc.xy - 0.5) * 2.0;
      return mix(1.0, mix(lit / 12.0, 1.0, smoothstep(0.88, 1.0, max(e.x, e.y))), shadowIntensity);
    }
    ` + src.slice(b);
  return true;
}
