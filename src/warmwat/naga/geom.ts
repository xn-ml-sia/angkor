import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  MeshStandardMaterial,
} from "three";

/** Split shared vertices so each triangle keeps a unique face normal. */
export function facetGeometry(geometry: BufferGeometry): BufferGeometry {
  const faceted = geometry.index ? geometry.toNonIndexed() : geometry;
  if (faceted !== geometry) geometry.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

export function facetedBox(width: number, height: number, depth: number): BufferGeometry {
  return facetGeometry(new BoxGeometry(width, height, depth));
}

export function facetedCylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments = 6,
): BufferGeometry {
  return facetGeometry(new CylinderGeometry(radiusTop, radiusBottom, height, segments));
}

export function facetedCone(radius: number, height: number, segments = 5): BufferGeometry {
  return facetGeometry(new ConeGeometry(radius, height, segments));
}

export function facetedIcosahedron(radius: number, detail = 0): BufferGeometry {
  return facetGeometry(new IcosahedronGeometry(radius, detail));
}

export function stoneMaterial(color: number, roughness: number): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: new Color(color),
    roughness,
    metalness: 0.04,
    flatShading: true,
  });
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function ramp(value: number, start: number, end: number): number {
  if (end <= start) return value >= end ? 1 : 0;
  return smooth((value - start) / (end - start));
}
