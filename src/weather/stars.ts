import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
} from "three";
import type { QualityTier } from "../render/quality";

const STAR_COUNTS: Record<QualityTier, number> = {
  high: 1400,
  balanced: 800,
  lite: 280,
};

export interface StarField {
  points: Points;
  setQuality: (tier: QualityTier) => void;
  setNight: (night: number, storm: number) => void;
  follow: () => void;
  dispose: () => void;
}

function fillStars(count: number): { positions: Float32Array; sizes: Float32Array } {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const y = 0.08 + v * 0.9;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    positions[i * 3] = Math.cos(theta) * r * 42000;
    positions[i * 3 + 1] = y * 42000;
    positions[i * 3 + 2] = Math.sin(theta) * r * 42000;
    sizes[i] = 2.1 + Math.random() * 3.2;
  }
  return { positions, sizes };
}

export function createStarField(): StarField {
  let count = STAR_COUNTS.high;
  const geometry = new BufferGeometry();
  const seeded = fillStars(count);
  geometry.setAttribute("position", new BufferAttribute(seeded.positions, 3));
  geometry.setAttribute("starSize", new BufferAttribute(seeded.sizes, 1));

  const uniforms = {
    night: { value: 0 },
    storm: { value: 0 },
    color: { value: new Color(0xe8eefc) },
  };

  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      attribute float starSize;
      varying float vSize;
      void main() {
        vSize = starSize;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = starSize;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float night;
      uniform float storm;
      uniform vec3 color;
      varying float vSize;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = dot(p, p);
        if (d > 1.0) discard;
        float glow = smoothstep(1.0, 0.12, d);
        float vis = night * (1.0 - storm * 0.82);
        gl_FragColor = vec4(color, glow * vis * (0.45 + 0.2 * vSize));
      }
    `,
  });

  const points = new Points(geometry, material);
  points.name = "weather-stars";
  points.frustumCulled = false;
  points.renderOrder = -9;
  points.visible = false;
  points.raycast = () => {};

  return {
    points,
    setQuality: (tier) => {
      const next = STAR_COUNTS[tier];
      if (next === count) return;
      count = next;
      const nextStars = fillStars(count);
      geometry.setAttribute("position", new BufferAttribute(nextStars.positions, 3));
      geometry.setAttribute("starSize", new BufferAttribute(nextStars.sizes, 1));
    },
    setNight: (night, storm) => {
      uniforms.night.value = night;
      uniforms.storm.value = storm;
      points.visible = night > 0.03 && storm < 0.92;
    },
    follow: () => {
      points.position.set(0, 0, 0);
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
