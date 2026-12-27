import baked from "../data/angkorGeo.json";
import type { GeodeticCoordinate } from "./wgs84";

export interface BakedGeoFrame {
  unitMetres: number;
  originWgs84: GeodeticCoordinate;
  axes: { x: string; y: string; z: string };
  projection: string;
}

export interface BakedTemplePoint {
  id: string;
  latDeg: number;
  lonDeg: number;
  x: number;
  y: number;
  z: number;
}

export interface BakedGeoAsset {
  schemaVersion: number;
  frame: BakedGeoFrame;
  templeCount: number;
  pointCount: number;
  temples: BakedTemplePoint[];
  points: Record<string, [number, number, number]>;
}

export const BAKED_GEO = baked as unknown as BakedGeoAsset;

export function bakedPointKey(coord: GeodeticCoordinate): string {
  const height = coord.heightM ?? 0;
  return height ? `${coord.latDeg},${coord.lonDeg},${height}` : `${coord.latDeg},${coord.lonDeg}`;
}

export function lookupBakedScene(
  coord: GeodeticCoordinate,
): [number, number, number] | null {
  return BAKED_GEO.points[bakedPointKey(coord)] ?? null;
}

export function assertBakedFrame(): void {
  if (BAKED_GEO.frame.unitMetres !== 1) {
    throw new Error("Baked geospatial asset is not in metres");
  }
  if (BAKED_GEO.templeCount !== 104 || BAKED_GEO.temples.length !== 104) {
    throw new Error("Baked temple catalogue must contain 104 sites");
  }
  const origin = BAKED_GEO.frame.originWgs84;
  if (origin.latDeg !== 13.4125 || origin.lonDeg !== 103.867) {
    throw new Error("Baked origin must stay at Angkor Wat 13.4125° N, 103.8670° E");
  }
}
