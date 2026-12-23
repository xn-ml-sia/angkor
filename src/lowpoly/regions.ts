import { Vector3 } from "three";
import { landmarkScenePosition, moatSceneBounds } from "../geo/coordinates";
import {
  NORTH_REFLECTION_POND,
  SITE_OUTLINE,
  SOUTH_REFLECTION_POND,
  WESTERN_CAUSEWAY,
} from "../geo/footprints";
import { ringToScene } from "../reconstruction/footprintGeometry";

export interface SiteRegions {
  island: Vector3[];
  northPond: Vector3[];
  southPond: Vector3[];
  causeway: Vector3[];
  moat: ReturnType<typeof moatSceneBounds>;
  causewayCenter: Vector3;
  sanctuary: Vector3;
}

export function loadSiteRegions(): SiteRegions {
  return {
    island: ringToScene(SITE_OUTLINE.outer),
    northPond: ringToScene(NORTH_REFLECTION_POND.outer),
    southPond: ringToScene(SOUTH_REFLECTION_POND.outer),
    causeway: ringToScene(WESTERN_CAUSEWAY.outer),
    moat: moatSceneBounds(),
    causewayCenter: landmarkScenePosition("westernCauseway"),
    sanctuary: landmarkScenePosition("centralSanctuary"),
  };
}

export function pointInRing(x: number, z: number, ring: Vector3[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    if (!a || !b) continue;
    const intersect =
      a.z > z !== b.z > z &&
      x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z + 1e-9) + a.x;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function hash2(x: number, z: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function inMoatWater(x: number, z: number, regions: SiteRegions): boolean {
  const { moat, island, causeway } = regions;
  if (x < moat.min.x || x > moat.max.x || z < moat.min.z || z > moat.max.z) {
    return false;
  }
  if (pointInRing(x, z, island)) return false;
  if (pointInRing(x, z, causeway)) return false;
  return true;
}

export function onCauseway(x: number, z: number, regions: SiteRegions): boolean {
  if (pointInRing(x, z, regions.causeway)) return true;
  const dz = Math.abs(z - regions.causewayCenter.z);
  return (
    dz < 8.4 &&
    x > regions.causewayCenter.x - 140 &&
    x < regions.moat.max.x + 20
  );
}
