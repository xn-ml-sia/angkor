import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Group,
  Points,
  type ShaderMaterial,
} from "three";
import type { CloudContext, CloudLayer, Segment } from "../contract";
import {
  BUDGET,
  PointWriter,
  clearSampleCache,
  collectLife,
  collectLights,
  collectWater,
} from "./collect";
import { createSquarePixelMaterial } from "./shader";

interface SegmentPoints {
  points: Points;
  geometry: BufferGeometry;
  material: ShaderMaterial;
  writer: PointWriter;
  position: BufferAttribute;
  color: BufferAttribute;
  size: BufferAttribute;
}

function createSegmentPoints(name: string, cap: number): SegmentPoints {
  const writer = new PointWriter(cap);
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(writer.positions, 3);
  const color = new BufferAttribute(writer.colors, 3);
  const size = new BufferAttribute(writer.sizes, 1);
  position.setUsage(DynamicDrawUsage);
  color.setUsage(DynamicDrawUsage);
  size.setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", color);
  geometry.setAttribute("aSize", size);
  geometry.setDrawRange(0, 0);
  const material = createSquarePixelMaterial();
  const points = new Points(geometry, material);
  points.name = name;
  points.frustumCulled = false;
  points.renderOrder = 8;
  return { points, geometry, material, writer, position, color, size };
}

function flush(segment: SegmentPoints): void {
  segment.position.needsUpdate = true;
  segment.color.needsUpdate = true;
  segment.size.needsUpdate = true;
  segment.geometry.setDrawRange(0, segment.writer.count);
}

function pixelScale(quality: CloudContext["quality"]): number {
  if (quality === "lite") return 1.25;
  if (quality === "balanced") return 1.1;
  return 1;
}

/**
 * Animated life and light pixels that follow Warm Wat objects each frame.
 * Water shimmer is included on the water segment when the Warm Wat overlay is present.
 */
export function createMotionLayer(ctx: CloudContext): CloudLayer {
  const budget = BUDGET[ctx.quality];
  const pixel = pixelScale(ctx.quality);
  const root = new Group();
  root.name = "pointcloud-motion";

  const life = createSegmentPoints("pointcloud-motion-life", budget.lifeCap);
  const light = createSegmentPoints("pointcloud-motion-light", budget.lightCap);
  const water = createSegmentPoints("pointcloud-motion-water", budget.waterCap);
  root.add(life.points, light.points, water.points);

  const visible: Record<Segment, boolean> = {
    tower: true,
    gallery: true,
    terrace: true,
    causeway: true,
    water: true,
    terrain: true,
    foliage: true,
    temple: true,
    life: true,
    light: true,
  };

  const applyVisibility = () => {
    life.points.visible = visible.life;
    light.points.visible = visible.light;
    water.points.visible = visible.water;
  };

  return {
    object: root,
    update: (time, _dt) => {
      const camera = ctx.camera.position;
      if (visible.life) {
        life.writer.reset();
        collectLife(ctx.scene, life.writer, budget, camera, pixel);
        flush(life);
      } else {
        life.writer.reset();
        flush(life);
      }

      if (visible.light) {
        light.writer.reset();
        collectLights(ctx.scene, light.writer, budget, camera, time, pixel);
        flush(light);
      } else {
        light.writer.reset();
        flush(light);
      }

      if (visible.water) {
        water.writer.reset();
        collectWater(ctx.scene, water.writer, budget, camera, time, pixel);
        flush(water);
      } else {
        water.writer.reset();
        flush(water);
      }
    },
    setSegmentVisible: (segment, isVisible) => {
      visible[segment] = isVisible;
      applyVisibility();
    },
    dispose: () => {
      root.removeFromParent();
      for (const segment of [life, light, water]) {
        segment.geometry.dispose();
        segment.material.dispose();
      }
      clearSampleCache();
    },
  };
}
