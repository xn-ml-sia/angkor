import {
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import type { SkyPalette } from "./palette";

export interface SkyWash {
  mesh: Mesh;
  follow: (cameraPosition: Vector3) => void;
  apply: (palette: SkyPalette, time: number, bowDir: Vector3) => void;
  dispose: () => void;
}

export function createSkyWash(): SkyWash {
  const uniforms = {
    zenith: { value: new Color(0x07122c) },
    horizon: { value: new Color(0x24365c) },
    cloudLit: { value: new Color(0x8ea0d4) },
    cloudShade: { value: new Color(0x3a4578) },
    starColor: { value: new Color(0xf4f0dc) },
    cover: { value: 0 },
    cloudAmount: { value: 0 },
    starAmount: { value: 0 },
    rainbowAmount: { value: 0 },
    flash: { value: 0 },
    time: { value: 0 },
    bowDir: { value: new Vector3(0.12, 0.18, -0.97).normalize() },
  };

  const material = new ShaderMaterial({
    uniforms,
    side: BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 cloudLit;
      uniform vec3 cloudShade;
      uniform vec3 starColor;
      uniform float cover;
      uniform float cloudAmount;
      uniform float starAmount;
      uniform float rainbowAmount;
      uniform float flash;
      uniform float time;
      uniform vec3 bowDir;
      varying vec3 vDir;

      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.07 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      vec3 rainbowBand(float t) {
        vec3 r = clamp(abs(mod(vec3(0.0, 0.66, 0.33) + t * 0.78, 1.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
        return mix(vec3(dot(r, vec3(0.33))), r, 0.88);
      }

      void main() {
        vec3 dir = normalize(vDir);
        float el = dir.y;
        float az = atan(dir.x, dir.z);
        vec3 sky = mix(horizon, zenith, smoothstep(-0.04, 0.55, el));

        float drift = time * 0.012;
        vec2 skyUv = vec2(az * 1.35 + drift, el * 2.6);
        float bank = fbm(skyUv);
        float puff = fbm(skyUv * 2.15 + vec2(3.1, 1.7));
        float billow = smoothstep(0.42, 0.62, bank) * smoothstep(0.28, 0.72, puff + bank * 0.25);
        float horizonBank = billow * smoothstep(-0.01, 0.06, el) * (1.0 - smoothstep(0.26, 0.48, el));
        float highPuff = smoothstep(0.52, 0.72, fbm(vec2(az * 2.8 - drift, el * 4.4))) *
          smoothstep(0.28, 0.4, el) * (1.0 - smoothstep(0.7, 0.9, el));
        float cloud = max(horizonBank * 1.35, highPuff * 0.92);
        vec3 painted = mix(cloudShade, cloudLit, smoothstep(0.34, 0.78, puff));
        painted = mix(painted, mix(cloudLit, horizon, 0.35), (1.0 - smoothstep(0.02, 0.18, el)) * 0.5);
        sky = mix(sky, painted, cloud * cloudAmount);

        if (starAmount > 0.01 && el > 0.02) {
          vec2 grid = vec2(az * 48.0, el * 36.0);
          vec2 cell = floor(grid);
          vec2 local = fract(grid) - 0.5;
          float pick = hash21(cell);
          if (pick > 0.78) {
            vec2 offset = vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5;
            float dist = length((local - offset * 0.55) * vec2(1.0, 1.15));
            float twinkle = 0.62 + 0.38 * sin(time * (1.4 + pick * 3.0) + pick * 40.0);
            float spark = smoothstep(0.09, 0.015, dist) * twinkle;
            sky += starColor * spark * starAmount * smoothstep(0.02, 0.14, el);
          }
        }

        if (rainbowAmount > 0.01 && el > 0.0) {
          float ang = acos(clamp(dot(dir, normalize(bowDir)), -1.0, 1.0));
          float k = (ang - 0.62) / 0.055;
          if (k > -0.15 && k < 1.15) {
            vec3 bow = rainbowBand(1.0 - k);
            float band = smoothstep(0.0, 0.16, k) * smoothstep(1.0, 0.84, k);
            sky = mix(sky, sky * 0.7 + bow * 0.62, band * rainbowAmount * smoothstep(0.0, 0.08, el));
          }
        }

        sky += vec3(0.82, 0.88, 1.0) * flash * 0.55;
        float alpha = max(cover, rainbowAmount * 0.35);
        alpha = max(alpha, flash * 0.4);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(sky, clamp(alpha, 0.0, 0.96));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new Mesh(new SphereGeometry(18000, 32, 20), material);
  mesh.name = "warmwat-sky-wash";
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  mesh.raycast = () => {};

  return {
    mesh,
    follow: (cameraPosition) => {
      mesh.position.copy(cameraPosition);
    },
    apply: (palette, time, bowDir) => {
      uniforms.zenith.value.copy(palette.zenith);
      uniforms.horizon.value.copy(palette.horizon);
      uniforms.cloudLit.value.copy(palette.cloudLit);
      uniforms.cloudShade.value.copy(palette.cloudShade);
      uniforms.starColor.value.copy(palette.star);
      uniforms.cover.value = palette.cover;
      uniforms.cloudAmount.value = palette.cloudAmount;
      uniforms.starAmount.value = palette.starAmount;
      uniforms.rainbowAmount.value = palette.rainbowAmount;
      uniforms.flash.value = palette.flash;
      uniforms.time.value = time;
      uniforms.bowDir.value.copy(bowDir).normalize();
      mesh.visible = palette.cover > 0.004 || palette.rainbowAmount > 0.01 || palette.flash > 0.01;
    },
    dispose: () => {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
