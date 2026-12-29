import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineSegments,
  ShaderMaterial,
  Vector3,
} from "three";

export interface WarmRain {
  mesh: LineSegments;
  setMood: (rain: number, storm: number, flash: number, fog: Color) => void;
  setTime: (time: number, camera: Vector3) => void;
  dispose: () => void;
}

export function createWarmRain(count: number): WarmRain {
  const positions = new Float32Array(count * 6);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const sx = Math.random();
    const sy = Math.random();
    seeds[i * 4] = sx;
    seeds[i * 4 + 1] = sy;
    seeds[i * 4 + 2] = sx;
    seeds[i * 4 + 3] = sy;
    positions[i * 6 + 1] = 1;
    positions[i * 6 + 4] = 0;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new BufferAttribute(seeds, 2));
  const uniforms = {
    uTime: { value: 0 },
    uRain: { value: 0 },
    uStorm: { value: 0 },
    uFlash: { value: 0 },
    uCam: { value: new Vector3() },
    uFog: { value: new Color() },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uTime, uRain, uStorm;
      uniform vec3 uCam;
      varying float vA;
      void main() {
        float amount = max(uRain, uStorm * 0.8);
        float on = step(aSeed.x, amount);
        vec3 box = vec3(22.0, 12.0, 22.0);
        vec3 vel = vec3(0.8 + uStorm * 1.6, -9.0 - uStorm * 3.0, 0.35);
        vec3 seed = vec3(aSeed.x, aSeed.y, fract(aSeed.x * 13.0 + aSeed.y * 7.0));
        vec3 q = fract(seed + vel * uTime / box);
        vec3 world = uCam + (q - vec3(0.5, 0.2, 0.5)) * box;
        vec3 tip = world + normalize(vel) * (0.18 + aSeed.y * 0.16) * position.y;
        vA = on * (0.12 + 0.18 * amount);
        gl_Position = projectionMatrix * viewMatrix * vec4(tip, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFlash;
      uniform vec3 uFog;
      varying float vA;
      void main() {
        if (vA < 0.02) discard;
        gl_FragColor = vec4(mix(uFog, vec3(0.86, 0.9, 0.96), 0.55 + uFlash * 0.3), vA);
      }
    `,
  });
  const mesh = new LineSegments(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 12;
  mesh.userData.warmLook = true;
  mesh.visible = false;
  mesh.raycast = () => {};

  return {
    mesh,
    setMood: (rain, storm, flash, fog) => {
      uniforms.uRain.value = rain;
      uniforms.uStorm.value = storm;
      uniforms.uFlash.value = flash;
      uniforms.uFog.value.copy(fog);
      mesh.visible = rain > 0.02 || storm > 0.2;
    },
    setTime: (time, camera) => {
      uniforms.uTime.value = time;
      uniforms.uCam.value.copy(camera);
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
