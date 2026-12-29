import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  MeshStandardMaterial,
} from "three";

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

export function woodMaterial(color: number, roughness = 0.86): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: new Color(color),
    roughness,
    metalness: 0.02,
    flatShading: true,
  });
}
