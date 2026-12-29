import {
  InstancedMesh,
  Matrix3,
  Matrix4,
  Vector3,
  type BufferGeometry,
  type Mesh,
  type Object3D,
} from "three";
import { SEGMENTS, type CloudQuality, type Segment, type SegmentCloud } from "../contract";
import {
  classify,
  classifyPavingPoint,
  isMergedPaving,
  isSkippedObject,
  objectPath,
} from "./classify";

const QUALITY_TOTAL: Record<CloudQuality, number> = {
  high: 400_000,
  balanced: 200_000,
  lite: 80_000,
};

const SEGMENT_WEIGHT: Record<Segment, number> = {
  tower: 0.2,
  gallery: 0.28,
  terrace: 0.14,
  causeway: 0.1,
  water: 0.08,
  foliage: 0.08,
  terrain: 0.08,
  temple: 0.04,
  life: 0,
  light: 0,
};

interface MeshTarget {
  mesh: Mesh;
  segment: Segment;
  area: number;
  weight: number;
  paving: boolean;
}

const FOCUS_RADIUS_M = 320;

function proximity(x: number, z: number): number {
  return 1 / (1 + Math.hypot(x, z) / FOCUS_RADIUS_M);
}

const scratchMatrix = new Matrix4();
const scratchNormalMatrix = new Matrix3();
const scratchA = new Vector3();
const scratchB = new Vector3();
const scratchC = new Vector3();
const scratchAB = new Vector3();
const scratchAC = new Vector3();
const scratchN = new Vector3();
const scratchP = new Vector3();

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true;
}

function isInstanced(object: Object3D): object is InstancedMesh {
  return (object as InstancedMesh).isInstancedMesh === true;
}

function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function triangleCount(geometry: BufferGeometry): number {
  const index = geometry.getIndex();
  const position = geometry.getAttribute("position");
  if (!position) return 0;
  return index ? Math.floor(index.count / 3) : Math.floor(position.count / 3);
}

function readVertex(geometry: BufferGeometry, vertexIndex: number, target: Vector3): Vector3 {
  const position = geometry.getAttribute("position");
  target.set(position.getX(vertexIndex), position.getY(vertexIndex), position.getZ(vertexIndex));
  return target;
}

function triangleVertex(geometry: BufferGeometry, tri: number, corner: number): number {
  const index = geometry.getIndex();
  if (index) return index.getX(tri * 3 + corner);
  return tri * 3 + corner;
}

function localTriangleArea(geometry: BufferGeometry, tri: number): number {
  readVertex(geometry, triangleVertex(geometry, tri, 0), scratchA);
  readVertex(geometry, triangleVertex(geometry, tri, 1), scratchB);
  readVertex(geometry, triangleVertex(geometry, tri, 2), scratchC);
  scratchAB.subVectors(scratchB, scratchA);
  scratchAC.subVectors(scratchC, scratchA);
  return scratchAB.cross(scratchAC).length() * 0.5;
}

function geometryArea(geometry: BufferGeometry): number {
  const count = triangleCount(geometry);
  let area = 0;
  for (let tri = 0; tri < count; tri += 1) area += localTriangleArea(geometry, tri);
  return area;
}

function instanceScaleArea(mesh: InstancedMesh, index: number): number {
  mesh.getMatrixAt(index, scratchMatrix);
  const sx = Math.hypot(scratchMatrix.elements[0] ?? 0, scratchMatrix.elements[1] ?? 0, scratchMatrix.elements[2] ?? 0);
  const sy = Math.hypot(scratchMatrix.elements[4] ?? 0, scratchMatrix.elements[5] ?? 0, scratchMatrix.elements[6] ?? 0);
  const sz = Math.hypot(scratchMatrix.elements[8] ?? 0, scratchMatrix.elements[9] ?? 0, scratchMatrix.elements[10] ?? 0);
  return Math.max(sx * sy, sy * sz, sz * sx);
}

function meshWorldArea(mesh: Mesh): number {
  const local = geometryArea(mesh.geometry);
  if (local <= 0) return 0;
  if (isInstanced(mesh)) {
    let scale = 0;
    for (let i = 0; i < mesh.count; i += 1) scale += instanceScaleArea(mesh, i);
    return local * Math.max(scale, 1);
  }
  const e = mesh.matrixWorld.elements;
  const sx = Math.hypot(e[0] ?? 0, e[1] ?? 0, e[2] ?? 0);
  const sy = Math.hypot(e[4] ?? 0, e[5] ?? 0, e[6] ?? 0);
  const sz = Math.hypot(e[8] ?? 0, e[9] ?? 0, e[10] ?? 0);
  return local * Math.max(sx * sy, sy * sz, sz * sx);
}

function meshFocusWeight(mesh: Mesh, area: number): number {
  if (isInstanced(mesh)) {
    let weighted = 0;
    const world = new Matrix4();
    for (let i = 0; i < mesh.count; i += 1) {
      worldMatrixFor(mesh, i, world);
      weighted += proximity(world.elements[12] ?? 0, world.elements[14] ?? 0) * instanceScaleArea(mesh, i);
    }
    return area * (mesh.count > 0 ? weighted / Math.max(mesh.count, 1) : 1);
  }
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const sphere = mesh.geometry.boundingSphere;
  scratchP.set(sphere?.center.x ?? 0, sphere?.center.y ?? 0, sphere?.center.z ?? 0);
  scratchP.applyMatrix4(mesh.matrixWorld);
  return area * proximity(scratchP.x, scratchP.z);
}

function collectTargets(root: Object3D): { targets: MeshTarget[]; unclassified: string[] } {
  const targets: MeshTarget[] = [];
  const unclassified: string[] = [];
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!isMesh(object) || !object.geometry) return;
    if (isSkippedObject(object)) return;
    const segment = classify(object);
    if (!segment) {
      unclassified.push(objectPath(object));
      return;
    }
    const area = meshWorldArea(object);
    if (area <= 1e-8) return;
    targets.push({
      mesh: object,
      segment,
      area,
      weight: meshFocusWeight(object, area),
      paving: isMergedPaving(object),
    });
  });
  return { targets, unclassified };
}

function allocateBudgets(targets: MeshTarget[], total: number): number[] {
  const areaBySegment = new Map<Segment, number>();
  for (const target of targets) {
    areaBySegment.set(target.segment, (areaBySegment.get(target.segment) ?? 0) + target.weight);
  }
  let weightSum = 0;
  for (const segment of SEGMENTS) {
    if ((areaBySegment.get(segment) ?? 0) > 0) weightSum += SEGMENT_WEIGHT[segment];
  }
  const budgets = targets.map(() => 0);
  if (weightSum <= 0) return budgets;

  const remaining: number[] = [];
  let assigned = 0;
  for (let i = 0; i < targets.length; i += 1) {
    const target = targets[i]!;
    const segmentArea = areaBySegment.get(target.segment) ?? 0;
    const segmentBudget = Math.round((SEGMENT_WEIGHT[target.segment] / weightSum) * total);
    const share = segmentArea > 0 ? target.weight / segmentArea : 0;
    const exact = segmentBudget * share;
    const whole = Math.floor(exact);
    budgets[i] = whole;
    assigned += whole;
    remaining.push(exact - whole);
  }
  let leftover = Math.max(0, total - assigned);
  const order = remaining
    .map((frac, index) => ({ frac, index }))
    .sort((a, b) => b.frac - a.frac);
  for (const item of order) {
    if (leftover <= 0) break;
    budgets[item.index] = (budgets[item.index] ?? 0) + 1;
    leftover -= 1;
  }
  return budgets;
}

function worldMatrixFor(mesh: Mesh, instance: number, target: Matrix4): Matrix4 {
  if (isInstanced(mesh)) {
    mesh.getMatrixAt(instance, scratchMatrix);
    target.multiplyMatrices(mesh.matrixWorld, scratchMatrix);
    return target;
  }
  target.copy(mesh.matrixWorld);
  return target;
}

function sampleMesh(
  mesh: Mesh,
  count: number,
  seed: number,
  paving: boolean,
  buckets: Map<Segment, { positions: number[]; normals: number[] }>,
  fallback: Segment,
): void {
  if (count <= 0) return;
  const geometry = mesh.geometry;
  const tris = triangleCount(geometry);
  if (tris === 0) return;

  const instances = isInstanced(mesh) ? Math.max(mesh.count, 0) : 1;
  if (instances === 0) return;
  const rng = mulberry32(seed);
  const world = new Matrix4();

  const instanceCdf = new Float64Array(instances);
  let instanceWeight = 0;
  for (let instance = 0; instance < instances; instance += 1) {
    worldMatrixFor(mesh, instance, world);
    const scale = isInstanced(mesh) ? instanceScaleArea(mesh, instance) : 1;
    instanceWeight += proximity(world.elements[12] ?? 0, world.elements[14] ?? 0) * Math.max(scale, 1e-6);
    instanceCdf[instance] = instanceWeight;
  }
  if (instanceWeight <= 1e-12) return;

  const triCdf = new Float64Array(tris);
  let triWeight = 0;
  worldMatrixFor(mesh, 0, world);
  for (let tri = 0; tri < tris; tri += 1) {
    const area = localTriangleArea(geometry, tri);
    readVertex(geometry, triangleVertex(geometry, tri, 0), scratchA);
    readVertex(geometry, triangleVertex(geometry, tri, 1), scratchB);
    readVertex(geometry, triangleVertex(geometry, tri, 2), scratchC);
    scratchP.set(
      (scratchA.x + scratchB.x + scratchC.x) / 3,
      (scratchA.y + scratchB.y + scratchC.y) / 3,
      (scratchA.z + scratchB.z + scratchC.z) / 3,
    );
    scratchP.applyMatrix4(isInstanced(mesh) ? mesh.matrixWorld : world);
    triWeight += area * (isInstanced(mesh) ? 1 : proximity(scratchP.x, scratchP.z));
    triCdf[tri] = triWeight;
  }
  if (triWeight <= 1e-12) return;

  for (let i = 0; i < count; i += 1) {
    const instancePick = rng() * instanceWeight;
    let ilo = 0;
    let ihi = instances - 1;
    while (ilo < ihi) {
      const mid = (ilo + ihi) >> 1;
      if ((instanceCdf[mid] ?? 0) < instancePick) ilo = mid + 1;
      else ihi = mid;
    }
    const instance = ilo;
    worldMatrixFor(mesh, instance, world);
    scratchNormalMatrix.getNormalMatrix(world);

    const pick = rng() * triWeight;
    let lo = 0;
    let hi = tris - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((triCdf[mid] ?? 0) < pick) lo = mid + 1;
      else hi = mid;
    }
    const tri = lo;
    readVertex(geometry, triangleVertex(geometry, tri, 0), scratchA);
    readVertex(geometry, triangleVertex(geometry, tri, 1), scratchB);
    readVertex(geometry, triangleVertex(geometry, tri, 2), scratchC);

    const u = rng();
    const v = rng();
    const r = Math.sqrt(u);
    const a = 1 - r;
    const b = r * (1 - v);
    const c = r * v;
    scratchP.set(
      scratchA.x * a + scratchB.x * b + scratchC.x * c,
      scratchA.y * a + scratchB.y * b + scratchC.y * c,
      scratchA.z * a + scratchB.z * b + scratchC.z * c,
    );
    scratchP.applyMatrix4(world);

    scratchAB.subVectors(scratchB, scratchA);
    scratchAC.subVectors(scratchC, scratchA);
    scratchN.crossVectors(scratchAB, scratchAC);
    if (scratchN.lengthSq() < 1e-16) scratchN.set(0, 1, 0);
    else scratchN.normalize();
    scratchN.applyMatrix3(scratchNormalMatrix).normalize();

    let segment = fallback;
    if (paving) segment = classifyPavingPoint(scratchP.x, scratchP.z);
    const bucket = buckets.get(segment);
    if (!bucket) continue;
    bucket.positions.push(scratchP.x, scratchP.y, scratchP.z);
    bucket.normals.push(scratchN.x, scratchN.y, scratchN.z);
  }
}

export function sampleSegments(root: Object3D, quality: CloudQuality): SegmentCloud[] {
  const total = QUALITY_TOTAL[quality];
  const { targets } = collectTargets(root);
  const budgets = allocateBudgets(targets, total);
  const buckets = new Map<Segment, { positions: number[]; normals: number[] }>();
  for (const segment of SEGMENTS) {
    buckets.set(segment, { positions: [], normals: [] });
  }

  for (let i = 0; i < targets.length; i += 1) {
    const target = targets[i]!;
    const count = budgets[i] ?? 0;
    if (count <= 0) continue;
    const seed = hashString(`${objectPath(target.mesh)}:${quality}:${i}`);
    sampleMesh(
      target.mesh,
      count,
      seed,
      target.paving,
      buckets,
      target.segment,
    );
  }

  const clouds: SegmentCloud[] = [];
  for (const segment of SEGMENTS) {
    const bucket = buckets.get(segment)!;
    const count = bucket.positions.length / 3;
    if (count === 0) continue;
    clouds.push({
      segment,
      positions: new Float32Array(bucket.positions),
      normals: new Float32Array(bucket.normals),
      count,
    });
  }
  return clouds;
}

export function collectUnclassified(root: Object3D): string[] {
  return collectTargets(root).unclassified;
}
