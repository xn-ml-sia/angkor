import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Points,
  ShaderMaterial,
  type PerspectiveCamera,
  type WebGLRenderer,
} from "three";
import type {
  CloudContext,
  CloudLayer,
  CloudQuality,
  Segment,
  SegmentCloud,
} from "../contract";

/** Per-segment look reused by other point-cloud lanes. Size is in CSS pixels. */
export interface SegmentStyle {
  color: readonly [number, number, number];
  size: number;
  /** Extra jittered copies that thicken dense cores. */
  densify: number;
  /** Fraction of source points that throw stray edge pixels. */
  scatter: number;
  /** World-space radius of the stray scatter, in metres. */
  scatterRadiusM: number;
}

/**
 * Saturated additive primaries. Towers stay brightest; galleries and terraces
 * use chunky squares; foliage is fine green; water is cyan/blue; terrain is dim.
 */
export const SEGMENT_STYLES: Record<Segment, SegmentStyle> = {
  tower: {
    color: [1.0, 0.7, 1.0],
    size: 2.15,
    densify: 1,
    scatter: 0.46,
    scatterRadiusM: 6.4,
  },
  gallery: {
    color: [1.0, 0.12, 0.82],
    size: 4.7,
    densify: 0,
    scatter: 0.42,
    scatterRadiusM: 8.0,
  },
  terrace: {
    color: [0.12, 0.82, 1.0],
    size: 4.2,
    densify: 0,
    scatter: 0.34,
    scatterRadiusM: 7.2,
  },
  causeway: {
    color: [1.0, 0.18, 0.16],
    size: 3.4,
    densify: 0,
    scatter: 0.2,
    scatterRadiusM: 4.4,
  },
  water: {
    color: [0.08, 0.55, 1.0],
    size: 2.2,
    densify: 0,
    scatter: 0.12,
    scatterRadiusM: 6.0,
  },
  terrain: {
    color: [0.22, 0.42, 0.16],
    size: 1.5,
    densify: 0,
    scatter: 0.06,
    scatterRadiusM: 6.0,
  },
  foliage: {
    color: [0.16, 1.0, 0.2],
    size: 1.3,
    densify: 0,
    scatter: 0.3,
    scatterRadiusM: 6.4,
  },
  temple: {
    color: [1.0, 0.22, 0.18],
    size: 3.2,
    densify: 1,
    scatter: 0.12,
    scatterRadiusM: 4.0,
  },
  life: {
    color: [0.22, 0.42, 1.0],
    size: 2.05,
    densify: 1,
    scatter: 0.1,
    scatterRadiusM: 1.6,
  },
  light: {
    color: [1.0, 0.92, 0.38],
    size: 2.4,
    densify: 2,
    scatter: 0.2,
    scatterRadiusM: 1.8,
  },
};

const QUALITY_SCALE: Record<CloudQuality, number> = {
  high: 1,
  balanced: 0.62,
  lite: 0.34,
};

/** Keep enough points for a dithered read without filling every pixel solid. */
const POINT_BUDGET: Record<Segment, number> = {
  tower: 3200,
  gallery: 8400,
  terrace: 7200,
  causeway: 5500,
  water: 4200,
  terrain: 2800,
  foliage: 8000,
  temple: 7000,
  life: 3500,
  light: 1800,
};

const VERTEX_SHADER = /* glsl */ `
uniform float uSize;
uniform float uPixelRatio;
uniform float uRefDistance;
uniform float uKeep;
uniform float uFar;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(1.0, -mvPosition.z);
  float attenMin = mix(0.42, 0.26, uFar);
  float attenMax = mix(2.15, 0.95, uFar);
  float sizeMax = mix(9.5, 2.6, uFar);
  float atten = clamp(uRefDistance / dist, attenMin, attenMax);
  float sizeScale = mix(1.0, 0.52, uFar);
  gl_PointSize = clamp(uSize * uPixelRatio * atten * sizeScale, 1.0 * uPixelRatio, sizeMax * uPixelRatio);
  float keepHash = fract(sin(dot(position.xz, vec2(12.9898, 78.233)) + position.y * 0.137) * 43758.5453);
  if (keepHash > uKeep) {
    gl_PointSize = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColor;
uniform float uIntensity;

void main() {
  gl_FragColor = vec4(uColor * uIntensity, 1.0);
}
`;

interface SegmentDraw {
  points: Points;
  material: ShaderMaterial;
  geometry: BufferGeometry;
}

function hash01(index: number, salt: number): number {
  const n = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function qualityCount(base: number, quality: CloudQuality): number {
  return Math.max(0, Math.round(base * QUALITY_SCALE[quality]));
}

function thinCloud(cloud: SegmentCloud, quality: CloudQuality): SegmentCloud {
  const sourceCount = Math.max(0, Math.min(cloud.count, Math.floor(cloud.positions.length / 3)));
  const budget = Math.max(64, Math.round(POINT_BUDGET[cloud.segment] * QUALITY_SCALE[quality]));
  if (sourceCount <= budget) {
    return { ...cloud, count: sourceCount };
  }
  const positions = new Float32Array(budget * 3);
  const normals = new Float32Array(budget * 3);
  const step = sourceCount / budget;
  for (let i = 0; i < budget; i += 1) {
    const src = Math.min(sourceCount - 1, Math.floor(i * step + hash01(i, 7) * 0.85));
    positions[i * 3] = cloud.positions[src * 3] ?? 0;
    positions[i * 3 + 1] = cloud.positions[src * 3 + 1] ?? 0;
    positions[i * 3 + 2] = cloud.positions[src * 3 + 2] ?? 0;
    normals[i * 3] = cloud.normals[src * 3] ?? 0;
    normals[i * 3 + 1] = cloud.normals[src * 3 + 1] ?? 0;
    normals[i * 3 + 2] = cloud.normals[src * 3 + 2] ?? 0;
  }
  return { segment: cloud.segment, positions, normals, count: budget };
}

function expandCloud(
  cloud: SegmentCloud,
  style: SegmentStyle,
  quality: CloudQuality,
): Float32Array {
  const thinned = thinCloud(cloud, quality);
  const sourceCount = thinned.count;
  if (sourceCount === 0) return new Float32Array(0);

  const densify = qualityCount(style.densify, quality);
  const scatterEvery = style.scatter <= 0 ? 0 : Math.max(1, Math.round(1 / style.scatter));
  const scatterBudget =
    scatterEvery === 0 ? 0 : Math.ceil((sourceCount / scatterEvery) * QUALITY_SCALE[quality] * 1.15);
  const total = sourceCount * (1 + densify) + scatterBudget;
  const out = new Float32Array(total * 3);
  let write = 0;

  const push = (x: number, y: number, z: number) => {
    out[write] = x;
    out[write + 1] = y;
    out[write + 2] = z;
    write += 3;
  };

  for (let i = 0; i < sourceCount; i += 1) {
    const x = thinned.positions[i * 3] ?? 0;
    const y = thinned.positions[i * 3 + 1] ?? 0;
    const z = thinned.positions[i * 3 + 2] ?? 0;
    push(x, y, z);

    for (let d = 0; d < densify; d += 1) {
      const jx = (hash01(i, d * 3 + 1) - 0.5) * 0.55;
      const jy = (hash01(i, d * 3 + 2) - 0.5) * 0.42;
      const jz = (hash01(i, d * 3 + 3) - 0.5) * 0.55;
      push(x + jx, y + jy, z + jz);
    }
  }

  let scattered = 0;
  for (let i = 0; i < sourceCount && scattered < scatterBudget; i += 1) {
    if (scatterEvery === 0 || i % scatterEvery !== 0) continue;
    if (hash01(i, 19) > QUALITY_SCALE[quality] + 0.08) continue;
    const x = thinned.positions[i * 3] ?? 0;
    const y = thinned.positions[i * 3 + 1] ?? 0;
    const z = thinned.positions[i * 3 + 2] ?? 0;
    const radius = style.scatterRadiusM * (0.45 + hash01(i, 23) * 1.35);
    const theta = hash01(i, 29) * Math.PI * 2;
    const phi = (hash01(i, 31) - 0.5) * Math.PI;
    push(
      x + Math.cos(theta) * Math.cos(phi) * radius,
      y + Math.sin(phi) * radius * 0.55,
      z + Math.sin(theta) * Math.cos(phi) * radius,
    );
    scattered += 1;
  }

  return write === out.length ? out : out.subarray(0, write);
}

function makeMaterial(
  style: SegmentStyle,
  renderer: WebGLRenderer,
  camera: PerspectiveCamera,
): ShaderMaterial {
  const color = new Color().setRGB(style.color[0], style.color[1], style.color[2]);
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: color },
      uSize: { value: style.size },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uRefDistance: { value: Math.max(80, camera.position.length() * 0.55) },
      uKeep: { value: 1 },
      uIntensity: { value: 1 },
      uFar: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
}

export function createCloudLayer(ctx: CloudContext, clouds: SegmentCloud[]): CloudLayer {
  const group = new Group();
  group.name = "pointcloud-style";
  const draws = new Map<Segment, SegmentDraw>();

  for (const cloud of clouds) {
    const style = SEGMENT_STYLES[cloud.segment];
    const positions = expandCloud(cloud, style, ctx.quality);
    if (positions.length < 3) continue;

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const material = makeMaterial(style, ctx.renderer, ctx.camera);
    const points = new Points(geometry, material);
    points.name = `pointcloud-${cloud.segment}`;
    points.userData.baseSize = style.size;
    points.frustumCulled = false;
    group.add(points);
    draws.set(cloud.segment, { points, material, geometry });
  }

  ctx.scene.add(group);

  return {
    object: group,
    update(_time: number, _dt: number): void {
      const pixelRatio = ctx.renderer.getPixelRatio();
      const camDist = Math.max(1, ctx.camera.position.length());
      // Close views keep the lane look; Overview shrinks, thins, and dims additive pixels.
      const far = Math.min(1, Math.max(0, (camDist - 180) / 520));
      const refDistance =
        far <= 0
          ? Math.max(180, camDist * 0.72)
          : Math.max(90, camDist * (0.72 - far * 0.46));
      const keep = 1 - far * 0.58;
      const intensity = 1 - far * 0.52;
      for (const draw of draws.values()) {
        draw.material.uniforms.uPixelRatio.value = pixelRatio;
        draw.material.uniforms.uRefDistance.value = refDistance;
        draw.material.uniforms.uKeep.value = keep;
        draw.material.uniforms.uIntensity.value = intensity;
        draw.material.uniforms.uFar.value = far;
      }
    },
    setSegmentVisible(segment: Segment, visible: boolean): void {
      const draw = draws.get(segment);
      if (draw) draw.points.visible = visible;
    },
    dispose(): void {
      ctx.scene.remove(group);
      for (const draw of draws.values()) {
        draw.geometry.dispose();
        draw.material.dispose();
      }
      draws.clear();
    },
  };
}
