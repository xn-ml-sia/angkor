import {
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  type Texture,
} from "three";
import type { MoodDials } from "../contract";
import type { MoodPaint } from "./mood";

export interface WarmSky {
  mesh: Mesh;
  material: ShaderMaterial;
  follow: (cameraPosition: Vector3) => void;
  setMood: (dials: MoodDials, paint: MoodPaint) => void;
  setTime: (time: number) => void;
  dispose: () => void;
}

export function createWarmSky(noise: Texture, stroke: Texture, lite: boolean): WarmSky {
  const uniforms = {
    uTime: { value: 0 },
    uStorm: { value: 0 },
    uFlash: { value: 0 },
    uStars: { value: 0 },
    uClouds: { value: 1 },
    uNight: { value: 0 },
    uGold: { value: 0 },
    uDawn: { value: 0 },
    uRainbow: { value: 0 },
    uSkyZ: { value: new Color() },
    uSkyM: { value: new Color() },
    uSkyH: { value: new Color() },
    uSunD: { value: new Vector3(0, 1, 0) },
    uSunC: { value: new Color() },
    uCloudL: { value: new Color() },
    uCloudD: { value: new Color() },
    uFogC: { value: new Color() },
    uMoonD: { value: new Vector4(0.36, 0.3, -0.88, 0) },
    uBow: { value: new Vector4(0.3, -0.12, -0.95, 0) },
    tNoise: { value: noise },
    tStroke: { value: stroke },
  };

  const material = new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    defines: lite ? { LOWQ: 1 } : {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime, uStorm, uFlash, uStars, uClouds, uNight, uGold, uDawn, uRainbow;
      uniform vec3 uSkyZ, uSkyM, uSkyH, uSunD, uSunC, uCloudL, uCloudD, uFogC;
      uniform vec4 uMoonD, uBow;
      uniform sampler2D tNoise, tStroke;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      vec3 rainbowBand(float k) {
        vec3 r = clamp(abs(mod(vec3(0.0, 0.66, 0.33) + (1.0 - k) * 0.78, 1.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
        return mix(vec3(dot(r, vec3(0.33))), r, 0.88);
      }

      vec3 display(vec3 c) {
        return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, step(c, vec3(0.04045)));
      }

      void main() {
        vec3 d = normalize(vDir);
        float az = atan(d.x, -d.z) * 0.15915;
        float el = d.y;
        vec3 st = texture2D(tStroke, vec2(az * 5.0, el * 2.4)).rgb;
        float e = max(el, 0.0) + (st.r - 0.5) * 0.04;
        vec3 c = mix(uSkyH, uSkyM, smoothstep(0.0, 0.22, e));
        c = mix(c, uSkyZ, smoothstep(0.12, 0.62, e));

        #ifndef LOWQ
        float billow = texture2D(tNoise, vec2(az * 3.0 + uTime * 0.004, el * 1.1)).r;
        c *= 1.0 + (billow - 0.5) * 0.14 * smoothstep(0.02, 0.25, el);
        #endif

        float twilight = clamp(uGold * (1.0 - uNight) * (1.0 - uStorm), 0.0, 1.0);
        if (twilight > 0.01) {
          vec3 g = mix(display(vec3(1.0, 0.62, 0.28)), display(vec3(0.98, 0.48, 0.32)), smoothstep(0.0, 0.16, e));
          g = mix(g, display(vec3(0.72, 0.38, 0.48)), smoothstep(0.12, 0.32, e));
          g = mix(g, display(vec3(0.22, 0.24, 0.52)), smoothstep(0.28, 0.62, e));
          c = mix(c, g, twilight * 0.62);
        }
        float dawnBand = uDawn * (1.0 - uNight) * (1.0 - uStorm);
        if (dawnBand > 0.01) {
          c = mix(c, mix(display(vec3(1.0, 0.72, 0.52)), display(vec3(0.55, 0.48, 0.78)), smoothstep(0.0, 0.4, e)), dawnBand * 0.28);
        }

        float sd = max(dot(d, normalize(uSunD)), 0.0);
        c += uSunC * (pow(sd, 7.0) * 0.13 + pow(sd, 60.0) * 0.28);
        c = mix(c, display(vec3(1.0, 0.97, 0.86)), smoothstep(0.9986, 0.9991, sd) * (1.0 - uStorm) * (1.0 - uNight));

        if (uStars > 0.01 && el > 0.0) {
          float band = exp(-pow((el - 0.42 - az * 0.8) * 3.2, 2.0));
          c += mix(display(vec3(0.1, 0.17, 0.42)), display(vec3(0.42, 0.2, 0.5)), 0.45) * band * 0.35 * uStars;
          for (int i = 0; i < 2; i++) {
            float S = i == 0 ? 140.0 : 62.0;
            vec2 g = vec2(az * S * 2.4, el * S * 0.55);
            vec2 id = floor(g);
            vec2 f = fract(g) - 0.5;
            float r = hash(id + float(i) * 7.0);
            if (r > 0.78) {
              vec2 o = (vec2(hash(id + 3.0), hash(id + 9.0)) - 0.5) * 0.6;
              float tw = 0.65 + 0.35 * sin(uTime * (1.5 + r * 3.0) + r * 90.0);
              float L = length((f - o) * vec2(1.0, 1.2));
              c += mix(display(vec3(1.0, 0.86, 0.68)), display(vec3(0.74, 0.86, 1.0)), hash(id + 5.0))
                * smoothstep(i == 0 ? 0.1 : 0.085, 0.02, L) * tw * uStars * smoothstep(0.0, 0.12, el);
            }
          }
        }

        if (uMoonD.w > 0.01) {
          float m = dot(d, normalize(uMoonD.xyz));
          c += display(vec3(0.46, 0.54, 0.72)) * (pow(max(m, 0.0), 40.0) * 0.2 + pow(max(m, 0.0), 200.0) * 0.25) * uMoonD.w;
          float mk = smoothstep(0.9984, 0.9987, m);
          c = mix(c, display(vec3(1.0, 0.97, 0.86)), mk * uMoonD.w);
        }

        if (el > 0.02 && uClouds > 0.01 && uStorm < 0.95) {
          vec2 cuv = vec2(az * 2.2 + uTime * 0.006, el * 1.6);
          vec4 n = texture2D(tNoise, cuv);
          float puff = n.r * 0.62 + n.g * 0.38;
          float body = smoothstep(0.40, 0.58, puff + (st.r - 0.5) * 0.1);
          vec3 cc = mix(uCloudD, uCloudL, smoothstep(0.38, 0.72, n.g));
          cc = mix(cc, mix(uCloudL, vec3(1.0), 0.18), smoothstep(0.62, 0.86, n.g));
          cc += uSunC * (1.0 - n.b) * pow(sd, 4.0) * 0.22;
          c = mix(c, cc, body * 0.88 * uClouds * smoothstep(0.03, 0.16, el));
          #ifndef LOWQ
          vec2 cuv2 = vec2(az * 3.6 - uTime * 0.01, el * 2.4 + 0.17);
          vec4 n2 = texture2D(tNoise, cuv2);
          float body2 = smoothstep(0.52, 0.7, n2.r * 0.7 + n2.b * 0.3);
          c = mix(c, mix(uCloudD, uCloudL, n2.g), body2 * 0.5 * uClouds * smoothstep(0.16, 0.38, el));
          #endif
        }

        if (uStorm > 0.01) {
          vec2 pl = d.xz / (max(el, 0.0) + 0.16);
          float n = texture2D(tNoise, pl * 0.11 + vec2(uTime * 0.012, uTime * 0.004)).r * 0.65
            + texture2D(tNoise, pl * 0.31 + vec2(uTime * 0.026, 0.0)).r * 0.35;
          float a = smoothstep(0.62 - 0.5 * uStorm, 0.74 - 0.42 * uStorm, n + (st.r - 0.5) * 0.1);
          vec3 k = mix(display(vec3(0.1, 0.125, 0.18)), display(vec3(0.27, 0.31, 0.37)), smoothstep(0.4, 0.44, n));
          k = mix(k, display(vec3(0.42, 0.46, 0.49)), smoothstep(0.56, 0.6, n));
          k = mix(k, uFogC, smoothstep(0.24, 0.0, el) * 0.55);
          c = mix(c, k, a * min(1.0, uStorm * 1.15));
          c = mix(c, display(vec3(0.18, 0.22, 0.28)), uStorm * 0.28);
          float gap = exp(-pow((el - 0.1) * 16.0, 2.0)) * smoothstep(0.035, 0.07, el);
          c = mix(c, display(vec3(0.66, 0.7, 0.58)), gap * 0.18 * uStorm);
          c += display(vec3(0.75, 0.84, 1.0)) * uFlash * (0.08 + 0.55 * pow(max(dot(d, vec3(-0.2, 0.7, -0.6)), 0.0), 8.0));
        }

        if (uRainbow > 0.01) {
          vec3 anti = normalize(-uSunD + vec3(0.0, -0.08, 0.0));
          float a = acos(clamp(dot(d, anti), -1.0, 1.0));
          float k = (a - 0.385) / 0.052;
          if (k > -0.6 && k < 1.6) {
            c = mix(c, c * 0.66 + rainbowBand(k) * 0.62, smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.88, k) * uRainbow * 0.72 * smoothstep(-0.02, 0.1, el));
          }
          float k2 = (a - 0.5) / 0.07;
          if (k2 > 0.0 && k2 < 1.0) {
            c = mix(c, c * 0.86 + rainbowBand(1.0 - k2) * 0.3, smoothstep(0.0, 0.2, k2) * smoothstep(1.0, 0.8, k2) * uRainbow * 0.34);
          }
        }

        // Water melts to this same horizon colour, so the join stays continuous.
        float join = 1.0 - smoothstep(0.0, 0.028, max(el, 0.0));
        join = join * join * (3.0 - 2.0 * join);
        c = mix(c, uSkyH, join);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });

  const mesh = new Mesh(new SphereGeometry(6000, lite ? 24 : 40, lite ? 16 : 24), material);
  mesh.name = "warm-sky";
  mesh.frustumCulled = false;
  mesh.renderOrder = -20;
  mesh.raycast = () => {};
  mesh.userData.warmLook = true;

  return {
    mesh,
    material,
    follow: (cameraPosition) => {
      mesh.position.copy(cameraPosition);
    },
    setMood: (dials, paint) => {
      uniforms.uStorm.value = dials.storm;
      uniforms.uFlash.value = dials.flash;
      uniforms.uStars.value = paint.stars;
      uniforms.uClouds.value = paint.clouds;
      uniforms.uNight.value = dials.night;
      uniforms.uGold.value = dials.gold;
      uniforms.uDawn.value = dials.dawn;
      uniforms.uRainbow.value = dials.rainbow * (1 - dials.night) * (1 - dials.storm);
      uniforms.uSkyZ.value.copy(paint.skyZenith);
      uniforms.uSkyM.value.copy(paint.skyMid);
      uniforms.uSkyH.value.copy(paint.skyHorizon);
      uniforms.uSunD.value.copy(paint.sunDir);
      uniforms.uSunC.value.copy(paint.sunColor);
      uniforms.uCloudL.value.copy(paint.cloudLight);
      uniforms.uCloudD.value.copy(paint.cloudDark);
      uniforms.uFogC.value.copy(paint.fog);
      uniforms.uMoonD.value.set(0.36, 0.3, -0.88, paint.moon);
      const moonLen = Math.hypot(0.36, 0.3, 0.88);
      uniforms.uMoonD.value.x /= moonLen;
      uniforms.uMoonD.value.y /= moonLen;
      uniforms.uMoonD.value.z /= moonLen;
    },
    setTime: (time) => {
      uniforms.uTime.value = time;
    },
    dispose: () => {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
