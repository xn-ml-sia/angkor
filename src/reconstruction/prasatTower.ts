import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Vector2,
} from "three";
import type { SandstoneMaterials } from "./sandstoneMaterials";

export interface PrasatTowerOptions {
  heightM: number;
  baseHalfM: number;
  materials: SandstoneMaterials;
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

function ringAt(points: Vector2[], y: number): number[] {
  const out: number[] = [];
  for (const point of points) {
    out.push(point.x, y, point.y);
  }
  return out;
}

function loftRings(rings: Vector2[][], ys: number[]): BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const ringSize = rings[0]?.length ?? 0;

  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    const y = ys[r];
    positions.push(...ringAt(ring, y));
    const heightT = rings.length <= 1 ? 0 : r / (rings.length - 1);
    for (let i = 0; i < ring.length; i += 1) {
      const cavity = i % 3 === 1 ? 0.68 : 0.9 + heightT * 0.1;
      colors.push(cavity, cavity * 0.95, cavity * 0.86);
    }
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
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function capRing(points: Vector2[], y: number, up: boolean): BufferGeometry {
  const positions: number[] = [0, y, 0];
  const colors: number[] = [0.95, 0.9, 0.8];
  for (const point of points) {
    positions.push(point.x, y, point.y);
    colors.push(0.9, 0.86, 0.76);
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
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addMesh(
  group: Group,
  geometry: BufferGeometry,
  material: Mesh["material"],
  castShadow = true,
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function enableVertexColors(mesh: Mesh): void {
  const cloned = (mesh.material as Mesh["material"] & { clone: () => Mesh["material"] }).clone();
  mesh.material = cloned;
  if ("vertexColors" in cloned) {
    cloned.vertexColors = true;
  }
}

/**
 * Builds a stepped, redented prasat with a lotus-bud finial.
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
    const y0 = bodyHeight * (0.07 + t0 * 0.93);
    const y1 = bodyHeight * (0.07 + t1 * 0.93);
    const y2 = bodyHeight * (0.07 + t2 * 0.93);

    bodyRings.push(
      redentedSquare(half0),
      redentedSquare(half1),
      redentedSquare(halfCornice, halfCornice * 0.26),
      redentedSquare(halfCornice * 0.92, halfCornice * 0.24),
      redentedSquare(half1 * 0.9),
    );
    bodyYs.push(y0, y1, y1 + (y2 - y1) * 0.28, y1 + (y2 - y1) * 0.55, y2);
  }

  const body = loftRings(bodyRings, bodyYs);
  const bodyMesh = addMesh(group, body, materials.sandstone);
  enableVertexColors(bodyMesh);
  addMesh(group, capRing(plinth, 0.02, false), materials.sandstoneDark, false);

  const finialRings: Vector2[][] = [];
  const finialYs: number[] = [];
  const finialBase = baseHalfM * 0.5;
  // Lotus-bud profile: neck, swelling bulb, then a short crown. Not a cone.
  const profile = [0.72, 0.58, 0.7, 0.92, 1.0, 0.86, 0.62, 0.38, 0.2, 0.08];
  for (let i = 0; i < profile.length; i += 1) {
    const t = i / (profile.length - 1);
    finialRings.push(
      redentedSquare(finialBase * profile[i], finialBase * 0.22),
    );
    finialYs.push(bodyHeight + finialHeight * t);
  }
  const finial = loftRings(finialRings, finialYs);
  const finialMesh = addMesh(group, finial, materials.roof);
  enableVertexColors(finialMesh);

  const tip = redentedSquare(finialBase * 0.07, finialBase * 0.02);
  addMesh(group, capRing(tip, bodyHeight + finialHeight, true), materials.roof);

  return group;
}
