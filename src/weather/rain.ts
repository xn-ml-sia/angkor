import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineSegments,
  Vector3,
  type Camera,
} from "three";
import type { QualityTier } from "../render/quality";
import type { WindField } from "../living/windField";

const RAIN_COUNTS: Record<QualityTier, number> = {
  high: 2400,
  balanced: 1200,
  lite: 420,
};

export interface RainField {
  mesh: LineSegments;
  setQuality: (tier: QualityTier) => void;
  update: (dt: number, camera: Camera, wind: WindField, rain: number, flash: number) => void;
  dispose: () => void;
}

export function createRainField(): RainField {
  let count = RAIN_COUNTS.high;
  const geometry = new BufferGeometry();
  const positions = new Float32Array(count * 6);
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const material = new LineBasicMaterial({
    color: new Color(0xc5d4de),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mesh = new LineSegments(geometry, material);
  mesh.name = "weather-rain";
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.visible = false;
  mesh.raycast = () => {};

  const seeds = new Float32Array(count * 3);
  const box = new Vector3(78, 46, 78);
  const drop = new Vector3();

  const reseat = (index: number) => {
    const i = index * 3;
    seeds[i] = (Math.random() - 0.5) * box.x;
    seeds[i + 1] = Math.random() * box.y;
    seeds[i + 2] = (Math.random() - 0.5) * box.z;
  };

  for (let i = 0; i < count; i += 1) reseat(i);

  const rebuild = (next: number) => {
    count = next;
    const nextPositions = new Float32Array(count * 6);
    geometry.setAttribute("position", new BufferAttribute(nextPositions, 3));
    seeds.set(new Float32Array(count * 3));
    for (let i = 0; i < count; i += 1) {
      const s = i * 3;
      seeds[s] = (Math.random() - 0.5) * box.x;
      seeds[s + 1] = Math.random() * box.y;
      seeds[s + 2] = (Math.random() - 0.5) * box.z;
    }
  };

  return {
    mesh,
    setQuality: (tier) => {
      const next = RAIN_COUNTS[tier];
      if (next === count) return;
      rebuild(next);
    },
    update: (dt, camera, wind, rain, flash) => {
      mesh.visible = rain > 0.02;
      material.opacity = Math.min(0.72, 0.18 + rain * 0.5 + flash * 0.25);
      material.color.setRGB(0.78 + flash * 0.2, 0.84 + flash * 0.14, 0.9 + flash * 0.08);
      if (!mesh.visible) return;

      const position = geometry.getAttribute("position") as BufferAttribute;
      const array = position.array as Float32Array;
      const windSample = wind.sample(camera.position, drop);
      const fall = 38 + rain * 22;
      const slantX = windSample.x * (14 + rain * 16);
      const slantZ = windSample.z * (14 + rain * 16);
      const length = 0.55 + rain * 0.85;
      const origin = camera.position;

      for (let i = 0; i < count; i += 1) {
        const s = i * 3;
        seeds[s] += slantX * dt;
        seeds[s + 1] -= fall * dt;
        seeds[s + 2] += slantZ * dt;
        if (seeds[s + 1] < -4) {
          seeds[s] = (Math.random() - 0.5) * box.x;
          seeds[s + 1] = box.y * (0.55 + Math.random() * 0.45);
          seeds[s + 2] = (Math.random() - 0.5) * box.z;
        }
        if (seeds[s] > box.x * 0.5) seeds[s] -= box.x;
        if (seeds[s] < -box.x * 0.5) seeds[s] += box.x;
        if (seeds[s + 2] > box.z * 0.5) seeds[s + 2] -= box.z;
        if (seeds[s + 2] < -box.z * 0.5) seeds[s + 2] += box.z;

        const x = origin.x + seeds[s];
        const y = origin.y + seeds[s + 1] - box.y * 0.28;
        const z = origin.z + seeds[s + 2];
        const p = i * 6;
        array[p] = x;
        array[p + 1] = y;
        array[p + 2] = z;
        array[p + 3] = x - slantX * 0.018 * length;
        array[p + 4] = y + fall * 0.018 * length;
        array[p + 5] = z - slantZ * 0.018 * length;
      }
      position.needsUpdate = true;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
