import {
  Color,
  DoubleSide,
  FrontSide,
  type Material,
  MeshStandardMaterial,
  type Side,
} from "three";
import type { MoodDials, SurfaceKind } from "../contract";
import type { MoodPaint } from "./mood";

interface CachedPaint {
  material: MeshStandardMaterial;
  kind: SurfaceKind;
  base: Color;
}

const KIND_SPEC: Record<
  SurfaceKind,
  { side: Side; roughness: number; metalness: number }
> = {
  stone: { side: FrontSide, roughness: 0.84, metalness: 0.02 },
  foliage: { side: DoubleSide, roughness: 0.78, metalness: 0 },
  wood: { side: FrontSide, roughness: 0.72, metalness: 0.03 },
  cloth: { side: DoubleSide, roughness: 0.88, metalness: 0 },
  glow: { side: FrontSide, roughness: 0.42, metalness: 0.04 },
  land: { side: FrontSide, roughness: 0.9, metalness: 0 },
  skin: { side: FrontSide, roughness: 0.7, metalness: 0 },
};

function keyOf(kind: SurfaceKind, color: number): string {
  return `${kind}:${color >>> 0}`;
}

export class PaintedMaterials {
  private readonly cache = new Map<string, CachedPaint>();
  private lamps = 0;
  private night = 0;
  private gold = 0;
  private storm = 0;
  private flash = 0;
  private wet = 0;

  material(kind: SurfaceKind, color: number): Material {
    const key = keyOf(kind, color);
    const existing = this.cache.get(key);
    if (existing) return existing.material;

    const spec = KIND_SPEC[kind];
    const material = new MeshStandardMaterial({
      color: new Color(color),
      roughness: spec.roughness,
      metalness: spec.metalness,
      flatShading: true,
      side: spec.side,
      fog: true,
    });
    material.userData.warmKind = kind;
    material.userData.warmBase = color;
    if (kind === "glow") {
      material.emissive = new Color(color);
      material.emissiveIntensity = 0.18;
    }
    this.applyMoodTo(material, kind, new Color(color));
    this.cache.set(key, { material, kind, base: new Color(color) });
    return material;
  }

  setMood(dials: MoodDials, paint: MoodPaint): void {
    this.lamps = Math.min(1, Math.max(0, dials.lamps));
    this.night = Math.min(1, Math.max(0, dials.night));
    this.gold = Math.min(1, Math.max(0, dials.gold));
    this.storm = Math.min(1, Math.max(0, dials.storm));
    this.flash = Math.min(1, Math.max(0, dials.flash));
    this.wet = paint.wet;
    for (const entry of this.cache.values()) {
      this.applyMoodTo(entry.material, entry.kind, entry.base);
    }
  }

  dispose(): void {
    for (const entry of this.cache.values()) entry.material.dispose();
    this.cache.clear();
  }

  private applyMoodTo(
    material: MeshStandardMaterial,
    kind: SurfaceKind,
    base: Color,
  ): void {
    material.color.copy(base);
    if (this.gold > 0) {
      material.color.offsetHSL(0.02 * this.gold, 0.05 * this.gold, 0.015 * this.gold);
    }
    if (this.night > 0) {
      material.color.offsetHSL(-0.02 * this.night, -0.06 * this.night, -0.1 * this.night);
    }
    if (this.storm > 0) {
      material.color.offsetHSL(0, -0.1 * this.storm, -0.07 * this.storm);
    }
    if (kind === "land") material.color.offsetHSL(0.015, 0.05, 0.02);
    if (kind === "foliage") material.color.offsetHSL(0.01, 0.07, 0.01);
    if (kind === "cloth") material.color.offsetHSL(0, 0.04, 0.02);
    material.roughness = Math.max(0.28, KIND_SPEC[kind].roughness - this.wet * 0.22);
    if (kind === "glow") {
      material.emissive.copy(base);
      material.emissiveIntensity =
        0.16 + this.lamps * 1.7 + this.night * 0.4 + this.flash * 0.35;
      material.color.multiplyScalar(0.82 + this.lamps * 0.28);
    } else {
      material.emissive.setRGB(
        this.flash * 0.28,
        this.flash * 0.34,
        this.flash * 0.5,
      );
      material.emissiveIntensity = this.flash * 0.5;
    }
  }
}
