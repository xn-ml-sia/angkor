import type * as THREE from "three";

// Shared contract for the Warm Angkor writing mode. Do not edit in a lane.
// World: stylized diorama units, water surface at y = 0, +Y up.
// Islands sit within roughly 30 units of the origin.

export type WarmQuality = "high" | "balanced" | "lite";

export interface MoodDials {
  dawn: number;
  gold: number;
  storm: number;
  night: number;
  rain: number;
  rainbow: number;
  lamps: number;
  flash: number;
}

export const DAY_MOOD: MoodDials = {
  dawn: 0, gold: 0, storm: 0, night: 0, rain: 0, rainbow: 0, lamps: 0, flash: 0,
};

export type SurfaceKind = "stone" | "foliage" | "wood" | "cloth" | "glow" | "land" | "skin";

export interface LandDisc {
  x: number;
  z: number;
  radius: number;
}

export interface WarmLook {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  quality: WarmQuality;
  material(kind: SurfaceKind, color: number): THREE.Material;
  setMood(mood: MoodDials): void;
  setLand(discs: LandDisc[]): void;
  ripple(x: number, z: number, strength: number): void;
  waterHeight(x: number, z: number): number;
  setWords(canvas: HTMLCanvasElement | null): void;
  resize(width: number, height: number): void;
  render(time: number, dt: number): void;
  snapshot(width: number, height: number): HTMLCanvasElement;
  dispose(): void;
}

export type PieceFamily = "stone" | "living" | "wood" | "lamp" | "water";

export interface PieceSpot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface WarmPiece {
  object: THREE.Object3D;
  family: PieceFamily;
  name: string;
  radius: number;
  height: number;
  glow: number;
  grow(t: number): void;
  update(time: number, dt: number, mood: MoodDials): void;
  dispose(): void;
}

export interface WarmIsland {
  object: THREE.Object3D;
  disc: LandDisc;
  slots: PieceSpot[];
  grow(t: number): void;
  dispose(): void;
}

export interface WarmKit {
  createIsland(index: number): WarmIsland;
  createPiece(letter: string, index: number, seed: number): WarmPiece;
}

export type WarmEvent = "naga" | "storm" | "rain" | "night" | "dawn" | "evening" | "lanterns" | "rainbow";

export interface WarmLife {
  trigger(event: WarmEvent): void;
  mood(): MoodDials;
  addIsland(island: WarmIsland): void;
  addPiece(piece: WarmPiece, spot: PieceSpot): void;
  clear(): void;
  update(time: number, dt: number): void;
  dispose(): void;
}

export type WarmSound = (name: string) => void;
