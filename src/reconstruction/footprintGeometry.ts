import {
  ExtrudeGeometry,
  Path,
  Shape,
  Vector2,
  Vector3,
} from "three";
import { wgs84ToScene } from "../geo/coordinates";
import type { OsmPolygon, OsmPolyline, Wgs84Ring } from "../geo/footprints";

export function ringToScene(ring: Wgs84Ring): Vector3[] {
  return ring.map(([latDeg, lonDeg]) =>
    wgs84ToScene({ latDeg, lonDeg }),
  );
}

export function polygonCentroid(points: Vector3[]): Vector3 {
  const center = new Vector3();
  for (const point of points) {
    center.add(point);
  }
  return center.multiplyScalar(1 / Math.max(points.length, 1));
}

function toShapePoints(points: Vector3[]): Vector2[] {
  // Shape lives in XY; mesh is later rotated so +Y_shape maps to -Z_scene.
  return points.map((point) => new Vector2(point.x, -point.z));
}

export function shapeFromRing(points: Vector3[], holes: Vector3[][] = []): Shape {
  const shapePoints = toShapePoints(points);
  const shape = new Shape(shapePoints);
  for (const hole of holes) {
    shape.holes.push(new Path(toShapePoints(hole)));
  }
  return shape;
}

export function extrudePolygon(
  polygon: OsmPolygon,
  depth: number,
): ExtrudeGeometry {
  const outer = ringToScene(polygon.outer);
  const holes = (polygon.holes ?? []).map((hole) => ringToScene(hole));
  const geometry = new ExtrudeGeometry(shapeFromRing(outer, holes), {
    depth,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

export function extrudeRing(
  ring: Wgs84Ring,
  depth: number,
  holes: Wgs84Ring[] = [],
): ExtrudeGeometry {
  const geometry = new ExtrudeGeometry(
    shapeFromRing(
      ringToScene(ring),
      holes.map((hole) => ringToScene(hole)),
    ),
    {
      depth,
      bevelEnabled: false,
      steps: 1,
    },
  );
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

export function polylineToScene(polyline: OsmPolyline): Vector3[] {
  return ringToScene(polyline.points);
}

export function wallBoxesFromPolyline(
  points: Vector3[],
  thickness: number,
  height: number,
): Array<{
  position: Vector3;
  length: number;
  yaw: number;
  height: number;
  thickness: number;
}> {
  const boxes: Array<{
    position: Vector3;
    length: number;
    yaw: number;
    height: number;
    thickness: number;
  }> = [];

  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.4) continue;
    boxes.push({
      position: new Vector3((a.x + b.x) * 0.5, height * 0.5, (a.z + b.z) * 0.5),
      length,
      yaw: Math.atan2(dx, dz),
      height,
      thickness,
    });
  }
  return boxes;
}
