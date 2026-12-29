import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  type BufferGeometry,
} from "three";

/** Split shared vertices so each triangle keeps a unique face normal. */
export function facetGeometry(geometry: BufferGeometry): void {
  if (geometry.index) {
    const faceted = geometry.toNonIndexed();
    geometry.copy(faceted);
    faceted.dispose();
  }
  geometry.computeVertexNormals();
}

export function facetedBox(width: number, height: number, depth: number): BufferGeometry {
  const geometry = new BoxGeometry(width, height, depth);
  facetGeometry(geometry);
  return geometry;
}

export function facetedCylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments = 6,
): BufferGeometry {
  const geometry = new CylinderGeometry(radiusTop, radiusBottom, height, segments);
  facetGeometry(geometry);
  return geometry;
}

export function facetedCone(radius: number, height: number, segments = 5): BufferGeometry {
  const geometry = new ConeGeometry(radius, height, segments);
  facetGeometry(geometry);
  return geometry;
}

export function facetedIcosahedron(radius: number, detail = 0): BufferGeometry {
  const geometry = new IcosahedronGeometry(radius, detail);
  facetGeometry(geometry);
  return geometry;
}
