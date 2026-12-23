import { Plane, Vector3, type Material, type Object3D, type Mesh } from "three";
import { OUTER_GALLERY } from "../geo/footprints";
import { ringToScene } from "../reconstruction/footprintGeometry";

export const TEMPLE_CORE_CLIP_PAD_M = 12;

/**
 * Clip Planet tiles inside the outer-gallery core so photogrammetry trees and
 * terrain cannot poke through the reconstructed courtyards and galleries.
 * Planes use outward-facing keep tests with clipIntersection so only the
 * temple core volume is removed.
 */
export function templeCoreClipBounds(): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  const points = ringToScene(OUTER_GALLERY.outer);
  return {
    minX: Math.min(...points.map((point) => point.x)) - TEMPLE_CORE_CLIP_PAD_M,
    maxX: Math.max(...points.map((point) => point.x)) + TEMPLE_CORE_CLIP_PAD_M,
    minZ: Math.min(...points.map((point) => point.z)) - TEMPLE_CORE_CLIP_PAD_M,
    maxZ: Math.max(...points.map((point) => point.z)) + TEMPLE_CORE_CLIP_PAD_M,
  };
}

export function createTempleCoreClipPlanes(groundY: number): Plane[] {
  const { minX, maxX, minZ, maxZ } = templeCoreClipBounds();
  return [
    new Plane(new Vector3(1, 0, 0), -maxX),
    new Plane(new Vector3(-1, 0, 0), minX),
    new Plane(new Vector3(0, 0, 1), -maxZ),
    new Plane(new Vector3(0, 0, -1), minZ),
    // Keep the terrain surface; clip only photogrammetry mass above the pad.
    new Plane(new Vector3(0, -1, 0), groundY + 0.85),
  ];
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

export function applyTempleCoreClipping(
  root: Object3D,
  planes: Plane[] | null,
): void {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    for (const material of materialsOf(mesh)) {
      if (!material) continue;
      const alreadyApplied =
        material.clippingPlanes === planes &&
        material.clipIntersection === Boolean(planes);
      if (alreadyApplied) continue;
      material.clippingPlanes = planes;
      material.clipIntersection = Boolean(planes);
      material.clipShadows = Boolean(planes);
      material.needsUpdate = true;
    }
  });
}
