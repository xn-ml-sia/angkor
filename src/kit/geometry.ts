import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  DodecahedronGeometry,
  LatheGeometry,
  Euler,
  Matrix4,
  Mesh,
  Quaternion,
  Shape,
  Vector2,
  Vector3,
  type Material,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function ensureAoUv(geometry: BufferGeometry): void {
  const uv = geometry.getAttribute("uv");
  if (uv && !geometry.getAttribute("uv2")) {
    geometry.setAttribute("uv2", uv);
  }
}

/**
 * Split shared vertices so each triangle keeps a unique face normal.
 * Required for crisp stylized low-poly facets under directional light.
 */
export function facetGeometry(geometry: BufferGeometry): void {
  if (geometry.index) {
    const faceted = geometry.toNonIndexed();
    geometry.copy(faceted);
    faceted.dispose();
  }
  geometry.computeVertexNormals();
}

/**
 * Planar UVs in metres so PBR maps keep a stable grain size on boxes,
 * lathes, cylinders, and chamfered pillars.
 */
export function assignMeterUvs(geometry: BufferGeometry): void {
  facetGeometry(geometry);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  if (!position || !normal) return;

  const uvs = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    let u = x;
    let v = y;
    if (ny >= nx && ny >= nz) {
      u = x;
      v = z;
    } else if (nx >= nz) {
      u = z;
      v = y;
    } else {
      u = x;
      v = y;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setAttribute("uv2", new BufferAttribute(uvs.slice(), 2));
}

export function makeBoxMesh(
  width: number,
  height: number,
  depth: number,
  material: Material,
  castShadow = true,
): Mesh {
  const geometry = new BoxGeometry(width, height, depth);
  assignMeterUvs(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

export function makeLatheMesh(
  points: Vector2[],
  material: Material,
  segments = 6,
): Mesh {
  const geometry = new LatheGeometry(points, segments);
  assignMeterUvs(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function makeCylinderMesh(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: Material,
  segments = 5,
): Mesh {
  const geometry = new CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    segments,
  );
  assignMeterUvs(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function chamferedSquareShape(half: number, chamfer: number): Shape {
  const h = half;
  const c = Math.min(chamfer, half * 0.45);
  const shape = new Shape();
  shape.moveTo(h, h - c);
  shape.lineTo(h - c, h);
  shape.lineTo(-(h - c), h);
  shape.lineTo(-h, h - c);
  shape.lineTo(-h, -(h - c));
  shape.lineTo(-(h - c), -h);
  shape.lineTo(h - c, -h);
  shape.lineTo(h, -(h - c));
  shape.closePath();
  return shape;
}

export function makeChamferedPillar(
  half: number,
  height: number,
  chamfer: number,
  material: Material,
): Mesh {
  const geometry = chamferedPillarGeometry(half, height, chamfer);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function chamferedPillarGeometry(
  half: number,
  height: number,
  chamfer: number,
): BufferGeometry {
  const geometry = new ExtrudeGeometry(chamferedSquareShape(half, chamfer), {
    depth: height,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, height * 0.5, 0);
  assignMeterUvs(geometry);
  return geometry;
}

/**
 * Turned Khmer baluster profile: lotus rings, bulbous collars, and beaded
 * astragals. `height` is the finished stone height in metres.
 */
export function khmerBalusterProfile(height: number): Vector2[] {
  const r = height * 0.062;
  const keys: Array<[number, number]> = [
    [0.0, 1.55],
    [0.12, 1.55],
    [0.22, 0.82],
    [0.5, 1.35],
    [0.78, 0.82],
    [0.88, 1.55],
    [1.0, 1.55],
  ];
  return keys.map(([t, radius]) => new Vector2(Math.max(0.004, r * radius), t * height));
}

export function lotusCollarProfile(radius: number, height: number): Vector2[] {
  return [
    new Vector2(radius * 0.7, 0),
    new Vector2(radius * 1.18, height * 0.38),
    new Vector2(radius * 0.78, height),
  ];
}

export function boxGeometry(
  width: number,
  height: number,
  depth: number,
): BufferGeometry {
  const geometry = new BoxGeometry(width, height, depth);
  assignMeterUvs(geometry);
  return geometry;
}

export function latheGeometry(points: Vector2[], segments = 5): BufferGeometry {
  const geometry = new LatheGeometry(points, segments);
  assignMeterUvs(geometry);
  return geometry;
}

export function cylinderGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments = 5,
): BufferGeometry {
  const geometry = new CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    segments,
  );
  assignMeterUvs(geometry);
  return geometry;
}

export function sphereGeometry(radius: number): BufferGeometry {
  const geometry = new DodecahedronGeometry(radius, 0);
  assignMeterUvs(geometry);
  return geometry;
}

export interface GeometryPart {
  geometry: BufferGeometry;
  position?: Vector3;
  rotationY?: number;
  rotationX?: number;
  rotationZ?: number;
  scale?: Vector3;
}

const scratchMatrix = new Matrix4();
const scratchQuat = new Quaternion();
const scratchPos = new Vector3();
const scratchScale = new Vector3(1, 1, 1);
const scratchEuler = new Euler();
const UNIT_SCALE = new Vector3(1, 1, 1);
const ORIGIN = new Vector3();

function partMatrix(part: GeometryPart): Matrix4 {
  scratchPos.copy(part.position ?? ORIGIN);
  scratchScale.copy(part.scale ?? UNIT_SCALE);
  scratchEuler.set(part.rotationX ?? 0, part.rotationY ?? 0, part.rotationZ ?? 0);
  scratchQuat.setFromEuler(scratchEuler);
  return scratchMatrix.compose(scratchPos, scratchQuat, scratchScale).clone();
}

/**
 * Bake a list of local parts into one non-indexed geometry so a module can
 * be drawn with a single InstancedMesh per material.
 */
export function mergeParts(parts: GeometryPart[]): BufferGeometry {
  if (parts.length === 0) {
    throw new Error("mergeParts requires at least one geometry");
  }

  const baked: BufferGeometry[] = [];
  for (const part of parts) {
    const geometry = part.geometry.index
      ? part.geometry.toNonIndexed()
      : part.geometry.clone();
    geometry.applyMatrix4(partMatrix(part));
    assignMeterUvs(geometry);
    baked.push(geometry);
    part.geometry.dispose();
  }

  const merged = mergeGeometries(baked, false);
  for (const geometry of baked) {
    geometry.dispose();
  }
  if (!merged) {
    throw new Error("Unable to merge kit geometries");
  }
  assignMeterUvs(merged);
  return merged;
}

export function translatePart(
  geometry: BufferGeometry,
  x: number,
  y: number,
  z: number,
): GeometryPart {
  return { geometry, position: new Vector3(x, y, z) };
}

/** Flame-like Khmer antefix / crest used on prasat corners and pediments. */
export function flameAntefixGeometry(height = 0.42, width = 0.16): BufferGeometry {
  const shape = new Shape();
  const h = height;
  const w = width;
  shape.moveTo(0, 0);
  shape.lineTo(w * 0.52, h * 0.28);
  shape.lineTo(w * 0.28, h * 0.62);
  shape.lineTo(0, h);
  shape.lineTo(-w * 0.28, h * 0.62);
  shape.lineTo(-w * 0.52, h * 0.28);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: w * 0.38,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.translate(0, 0, -w * 0.19);
  assignMeterUvs(geometry);
  return geometry;
}
