import baked from "../data/angkorElevation.json";

export interface BakedElevationSample {
  group: "ground" | "water" | "courtyard";
  id: string;
  x: number;
  z: number;
  latDeg: number;
  lonDeg: number;
  dsmM: number;
}

export interface BakedElevation {
  schemaVersion: number;
  source: {
    name: string;
    url: string;
    format: string;
    crs: string;
    pixelSizeM: number;
    verticalUnit: string;
  };
  sampledGroundM: number;
  sampledWaterM: number | null;
  groundY: number;
  waterY: number;
  courtyardDsmM: number;
  samples: BakedElevationSample[];
}

export const BAKED_ELEVATION = baked as unknown as BakedElevation;

/** Causeway deck extrusion already used by the temple complex. */
export const CAUSEWAY_DECK_HEIGHT_M = 1.35;

export function courtyardDeckY(groundY = BAKED_ELEVATION.groundY): number {
  return groundY + CAUSEWAY_DECK_HEIGHT_M + 0.04;
}

export function assertBakedElevation(): void {
  if (BAKED_ELEVATION.schemaVersion !== 1) {
    throw new Error("Baked elevation schema is unsupported");
  }
  if (!Number.isFinite(BAKED_ELEVATION.groundY) || !Number.isFinite(BAKED_ELEVATION.waterY)) {
    throw new Error("Baked elevation is missing ground or water height");
  }
  if (BAKED_ELEVATION.samples.length < 10) {
    throw new Error("Baked elevation is missing DSM samples");
  }
}
