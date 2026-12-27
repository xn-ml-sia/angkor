import { Vector3 } from "three";
import {
  NORTH_LIBRARY,
  OUTER_GALLERY,
  SITE_OUTLINE,
  SOUTH_LIBRARY,
} from "./footprints";
import { polygonCentroid, ringToScene } from "../reconstruction/footprintGeometry";

/**
 * Open lawn samples just outside the OSM outer gallery (relation 1535019).
 * Offsets stay on the Angkor Wat island and avoid gallery terraces, libraries,
 * and the western causeway. Heights come from the DSM or live tiles, not from
 * these horizontal anchors.
 */
const GALLERY_LAWN_OFFSET_M = 12;

export interface OpenGroundSample {
  id: string;
  x: number;
  z: number;
}

function pointInRing(x: number, z: number, ring: Vector3[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i]?.x ?? 0;
    const zi = ring[i]?.z ?? 0;
    const xj = ring[j]?.x ?? 0;
    const zj = ring[j]?.z ?? 0;
    const intersects =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function openGroundSamples(): OpenGroundSample[] {
  const outer = ringToScene(OUTER_GALLERY.outer);
  const site = ringToScene(SITE_OUTLINE.outer);
  const northLibrary = ringToScene(NORTH_LIBRARY.outer);
  const southLibrary = ringToScene(SOUTH_LIBRARY.outer);
  const center = polygonCentroid(outer);
  const west = Math.max(...outer.map((point) => point.x)) + GALLERY_LAWN_OFFSET_M;
  const east = Math.min(...outer.map((point) => point.x)) - GALLERY_LAWN_OFFSET_M;
  const north = Math.max(...outer.map((point) => point.z)) + GALLERY_LAWN_OFFSET_M;
  const south = Math.min(...outer.map((point) => point.z)) - GALLERY_LAWN_OFFSET_M;
  const candidates: OpenGroundSample[] = [
    { id: "galleryWestLawn", x: west, z: center.z },
    { id: "galleryEastLawn", x: east, z: center.z },
    { id: "galleryNorthLawn", x: center.x, z: north },
    { id: "gallerySouthLawn", x: center.x, z: south },
  ];

  return candidates.filter((point) => {
    if (!pointInRing(point.x, point.z, site)) return false;
    if (pointInRing(point.x, point.z, outer)) return false;
    if (pointInRing(point.x, point.z, northLibrary)) return false;
    if (pointInRing(point.x, point.z, southLibrary)) return false;
    return true;
  });
}

export function openGroundSampleVectors(): Vector3[] {
  return openGroundSamples().map((point) => new Vector3(point.x, 0, point.z));
}
