import type * as THREE from "three";

// Shared contract for the segmented point-cloud mode. Copy unchanged to src/pointcloud/contract.ts.
// Scene units are metres. +X west, +Y up, +Z north. Origin is Angkor Wat.

export const SEGMENTS = [
  "tower",
  "gallery",
  "terrace",
  "causeway",
  "water",
  "terrain",
  "foliage",
  "temple",
  "life",
  "light",
] as const;

export type Segment = (typeof SEGMENTS)[number];

export type CloudQuality = "high" | "balanced" | "lite";

// One segment's points in world space.
export interface SegmentCloud {
  segment: Segment;
  positions: Float32Array; // xyz triplets
  normals: Float32Array; // xyz triplets
  count: number;
}

export interface CloudContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  quality: CloudQuality;
}

export interface CloudLayer {
  object: THREE.Object3D;
  update(time: number, dt: number): void;
  setSegmentVisible(segment: Segment, visible: boolean): void;
  dispose(): void;
}
