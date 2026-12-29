import type * as THREE from "three";

// Shared host for Warm Wat modules. Copy unchanged to src/warmwat/host.ts.
// Scene units are metres. +X west, +Y up, +Z north. Origin is Angkor Wat.

export type WatQuality = "high" | "balanced" | "lite";

export type WatEvent =
  | "naga" | "storm" | "rain" | "night" | "dawn" | "evening"
  | "lanterns" | "rainbow" | "clear";

export interface WatMood {
  dawn: number;
  gold: number;
  storm: number;
  rain: number;
  night: number;
  rainbow: number;
  lamps: number;
  flash: number;
}

export interface WaterArea {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WatHost {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  quality: WatQuality;
  groundY: number;
  waterY: number;
  waterAreas: WaterArea[];
  isWater(x: number, z: number): boolean;
  groundAt(x: number, z: number): number;
  mood: WatMood;
  targetMood: WatMood;
  emit(event: WatEvent): void;
  on(listener: (event: WatEvent) => void): () => void;
  sound(name: string): void;
}

export interface WatModule {
  update(time: number, dt: number): void;
  dispose(): void;
}
