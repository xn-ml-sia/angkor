import {
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import type { TimeOfDayPreset } from "./timeOfDay";

export interface SkyDome {
  mesh: Mesh;
  setTimeOfDay: (preset: TimeOfDayPreset, sunDirection: Vector3) => void;
  follow: (cameraPosition: Vector3) => void;
  dispose: () => void;
}

export function createSkyDome(): SkyDome {
  const uniforms = {
    zenith: { value: new Color(0x3f6f96) },
    horizon: { value: new Color(0xf0b15e) },
    low: { value: new Color(0xc46a48) },
    sunDirection: { value: new Vector3(0.8, 0.2, 0.1).normalize() },
    sunColor: { value: new Color(0xffb15a) },
  };

  const material = new ShaderMaterial({
    uniforms,
    side: BackSide,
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
      uniform vec3 low;
      uniform vec3 sunDirection;
      uniform vec3 sunColor;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y, -0.15, 1.0);
        vec3 sky = mix(low, horizon, smoothstep(-0.08, 0.18, h));
        sky = mix(sky, zenith, smoothstep(0.05, 0.52, h));
        float sun = pow(max(dot(dir, normalize(sunDirection)), 0.0), 420.0);
        float glow = pow(max(dot(dir, normalize(sunDirection)), 0.0), 10.0);
        sky += sunColor * sun * 2.2;
        sky += sunColor * glow * 0.22;
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  material.fog = false;

  const mesh = new Mesh(new SphereGeometry(48000, 32, 20), material);
  mesh.name = "sky-dome";
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.raycast = () => {};

  return {
    mesh,
    setTimeOfDay: (preset, sunDirection) => {
      uniforms.zenith.value.set(preset.skyZenith);
      uniforms.horizon.value.set(preset.skyHorizon);
      uniforms.low.value.set(preset.skyLow);
      uniforms.sunColor.value.set(preset.sunColor);
      uniforms.sunDirection.value.copy(sunDirection).normalize();
    },
    follow: (cameraPosition) => {
      mesh.position.copy(cameraPosition);
    },
    dispose: () => {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
