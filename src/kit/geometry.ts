import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Euler,
  Matrix4,
  Mesh,
  Quaternion,
  Shape,
  SphereGeometry,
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
  segments = 28,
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
  segments = 16,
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
  const r = height * 0.052;
  const keys: Array<[number, number]> = [
    [0.0, 1.48],
    [0.028, 1.48],
    [0.046, 1.22],
    [0.072, 1.58],
    [0.098, 1.28],
    [0.128, 1.62],
    [0.158, 1.18],
    [0.195, 0.9],
    [0.235, 0.84],
    [0.275, 1.22],
    [0.305, 0.92],
    [0.345, 0.8],
    [0.39, 1.12],
    [0.435, 1.52],
    [0.48, 1.18],
    [0.525, 0.82],
    [0.575, 0.76],
    [0.62, 1.08],
    [0.66, 1.46],
    [0.7, 1.1],
    [0.745, 0.84],
    [0.79, 0.8],
    [0.83, 1.18],
    [0.865, 1.54],
    [0.9, 1.2],
    [0.932, 0.96],
    [0.962, 1.34],
    [0.986, 1.46],
    [1.0, 1.46],
  ];
  return keys.map(([t, radius]) => new Vector2(Math.max(0.004, r * radius), t * height));
}

export function lotusCollarProfile(radius: number, height: number): Vector2[] {
  return [
    new Vector2(radius * 0.72, 0),
    new Vector2(radius * 1.08, height * 0.18),
    new Vector2(radius * 0.92, height * 0.42),
    new Vector2(radius * 1.16, height * 0.68),
    new Vector2(radius * 0.86, height * 0.88),
    new Vector2(radius * 0.7, height),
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

export function latheGeometry(points: Vector2[], segments = 20): BufferGeometry {
  const geometry = new LatheGeometry(points, segments);
  assignMeterUvs(geometry);
  return geometry;
}

export function cylinderGeometry(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments = 12,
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

export function sphereGeometry(radius: number, segments = 10): BufferGeometry {
  const geometry = new SphereGeometry(radius, segments, Math.max(6, segments - 2));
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
  shape.quadraticCurveTo(w * 0.55, h * 0.18, w * 0.42, h * 0.42);
  shape.quadraticCurveTo(w * 0.72, h * 0.58, w * 0.18, h * 0.78);
  shape.quadraticCurveTo(w * 0.08, h * 0.92, 0, h);
  shape.quadraticCurveTo(-w * 0.08, h * 0.92, -w * 0.18, h * 0.78);
  shape.quadraticCurveTo(-w * 0.72, h * 0.58, -w * 0.42, h * 0.42);
  shape.quadraticCurveTo(-w * 0.55, h * 0.18, 0, 0);
  const geometry = new ExtrudeGeometry(shape, {
    depth: w * 0.38,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.translate(0, 0, -w * 0.19);
  assignMeterUvs(geometry);
  return geometry;
}
