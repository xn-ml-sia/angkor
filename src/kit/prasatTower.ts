import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Vector2,
  Vector3,
} from "three";
import { assignMeterUvs, flameAntefixGeometry } from "./geometry";
import type { KitMaterials } from "./materials";

export interface PrasatTowerOptions {
  heightM: number;
  baseHalfM: number;
  materials: KitMaterials;
  name: string;
}

/**
 * Redented Khmer square with two steps at every corner so the plan reads as a
 * lotus-bud prasat rather than a box, cone, or cylinder.
 */
export function redentedSquare(
  half: number,
  indent = half * 0.3,
): Vector2[] {
  const h = half;
  const i = Math.min(indent, half * 0.42);
  const m = i * 0.52;
  return [
    new Vector2(h, h - i),
    new Vector2(h - m, h - m),
    new Vector2(h - i, h),
    new Vector2(-(h - i), h),
    new Vector2(-(h - m), h - m),
    new Vector2(-h, h - i),
    new Vector2(-h, -(h - i)),
    new Vector2(-(h - m), -(h - m)),
    new Vector2(-(h - i), -h),
    new Vector2(h - i, -h),
    new Vector2(h - m, -(h - m)),
    new Vector2(h, -(h - i)),
  ];
}

/** Six-sided lotus-bud crown so each facet catches warm or cool light. */
function facetedCrown(half: number): Vector2[] {
  const points: Vector2[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    points.push(new Vector2(Math.cos(angle) * half, Math.sin(angle) * half));
  }
  return points;
}

function ringAt(points: Vector2[], y: number): number[] {
  const out: number[] = [];
  for (const point of points) {
    out.push(point.x, y, point.y);
  }
  return out;
}

function loftRings(rings: Vector2[][], ys: number[]): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const ringSize = rings[0]?.length ?? 0;

  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    const y = ys[r];
    if (!ring || y === undefined) continue;
    positions.push(...ringAt(ring, y));
  }

  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < ringSize; i += 1) {
      const a = r * ringSize + i;
      const b = r * ringSize + ((i + 1) % ringSize);
      const c = (r + 1) * ringSize + i;
      const d = (r + 1) * ringSize + ((i + 1) % ringSize);
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  assignMeterUvs(geometry);
  return geometry;
}

function capRing(points: Vector2[], y: number, up: boolean): BufferGeometry {
  const positions: number[] = [0, y, 0];
  for (const point of points) {
    positions.push(point.x, y, point.y);
  }
  const indices: number[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % points.length);
    if (up) indices.push(0, a, b);
    else indices.push(0, b, a);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  assignMeterUvs(geometry);
  return geometry;
}

function addMesh(
  group: Group,
  geometry: BufferGeometry,
  material: Mesh["material"],
  castShadow = true,
  name = "",
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  group.add(mesh);
  return mesh;
}

/**
 * Diagonal cornice corners of a redented Khmer tier. The plan cuts the
 * square corner, so the stone edge sits at `(half - m, half - m)`, not
 * `(half, half)`. A slight inset embeds the antefix base in the cornice.
 */
function corniceCorners(half: number, indent = half * 0.26): Vector3[] {
  const i = Math.min(indent, half * 0.42);
  const m = i * 0.52;
  const corner = (half - m) * 0.94;
  return [
    new Vector3(corner, 0, corner),
    new Vector3(corner, 0, -corner),
    new Vector3(-corner, 0, corner),
    new Vector3(-corner, 0, -corner),
  ];
}

function addAntefixes(
  group: Group,
  half: number,
  y: number,
  material: Mesh["material"],
  indent = half * 0.26,
): void {
  const height = Math.min(1.05, Math.max(0.38, half * 0.2));
  const width = height * 0.36;
  for (const corner of corniceCorners(half, indent)) {
    const geometry = flameAntefixGeometry(height, width);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(corner.x, y, corner.z);
    mesh.rotation.y = Math.atan2(corner.x, corner.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

/**
 * Builds a stepped, redented prasat with a lotus-bud finial and corner antefixes.
 * `heightM` is the tower height above its local base, including the finial.
 */
export function createPrasatTower(options: PrasatTowerOptions): Group {
  const group = new Group();
  group.name = options.name;

  const { heightM, baseHalfM, materials } = options;
  const bodyHeight = heightM * 0.72;
  const finialHeight = heightM - bodyHeight;
  const tierCount = heightM > 30 ? 6 : 5;

  const bodyRings: Vector2[][] = [];
  const bodyYs: number[] = [];

  const plinth = redentedSquare(baseHalfM * 1.16, baseHalfM * 0.26);
  bodyRings.push(plinth, redentedSquare(baseHalfM * 1.16, baseHalfM * 0.26));
  bodyYs.push(0, bodyHeight * 0.07);

  for (let tier = 0; tier < tierCount; tier += 1) {
    const t0 = tier / tierCount;
    const t1 = (tier + 0.62) / tierCount;
    const t2 = (tier + 1) / tierCount;
    const half0 = baseHalfM * (1 - t0 * 0.42);
    const half1 = baseHalfM * (1 - t1 * 0.48);
    const halfCornice = half1 * 1.14;
    const corniceHalf = halfCornice * 0.92;
    const corniceIndent = halfCornice * 0.24;
    const y0 = bodyHeight * (0.07 + t0 * 0.93);
    const y1 = bodyHeight * (0.07 + t1 * 0.93);
    const y2 = bodyHeight * (0.07 + t2 * 0.93);
    const corniceTopY = y1 + (y2 - y1) * 0.55;

    bodyRings.push(
      redentedSquare(half0),
      redentedSquare(half1),
      redentedSquare(halfCornice, halfCornice * 0.26),
      redentedSquare(corniceHalf, corniceIndent),
      redentedSquare(half1 * 0.9),
    );
    bodyYs.push(y0, y1, y1 + (y2 - y1) * 0.28, corniceTopY, y2);
    addAntefixes(group, corniceHalf, corniceTopY - 0.02, materials.relief, corniceIndent);
  }

  const body = loftRings(bodyRings, bodyYs);
  addMesh(group, body, materials.ashlar, true, `${options.name}-tier`);
  addMesh(group, capRing(plinth, 0.02, false), materials.dark, false, `${options.name}-plinth`);

  const finialRings: Vector2[][] = [];
  const finialYs: number[] = [];
  const finialBase = baseHalfM * 0.5;
  const profile = [0.78, 0.62, 0.96, 1.0, 0.7, 0.32, 0.1];
  for (let i = 0; i < profile.length; i += 1) {
    const t = i / (profile.length - 1);
    finialRings.push(facetedCrown(finialBase * (profile[i] ?? 0.2)));
    finialYs.push(bodyHeight + finialHeight * t);
  }
  const finial = loftRings(finialRings, finialYs);
  addMesh(group, finial, materials.roof, true, `${options.name}-finial`);

  const tip = facetedCrown(finialBase * 0.08);
  addMesh(group, capRing(tip, bodyHeight + finialHeight, true), materials.roof, true, `${options.name}-tip`);
  addAntefixes(
    group,
    finialBase * 0.72,
    bodyHeight + finialHeight * 0.08,
    materials.relief,
    finialBase * 0.16,
  );

  return group;
}
