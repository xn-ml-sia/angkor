import {
  BufferGeometry,
  DataTexture,
  InstancedMesh,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Vector3,
  Vector4,
  type Object3D,
  type Scene,
} from "three";
import type { CloudQuality } from "../contract";

export interface PointBudget {
  person: number;
  boat: number;
  naga: number;
  lightCore: number;
  lightScatter: number;
  water: number;
  lifeCap: number;
  lightCap: number;
  waterCap: number;
}

export const BUDGET: Record<CloudQuality, PointBudget> = {
  high: {
    person: 22,
    boat: 48,
    naga: 320,
    lightCore: 28,
    lightScatter: 16,
    water: 720,
    lifeCap: 5600,
    lightCap: 9800,
    waterCap: 720,
  },
  balanced: {
    person: 16,
    boat: 36,
    naga: 230,
    lightCore: 22,
    lightScatter: 12,
    water: 420,
    lifeCap: 3600,
    lightCap: 6800,
    waterCap: 420,
  },
  lite: {
    person: 12,
    boat: 24,
    naga: 140,
    lightCore: 14,
    lightScatter: 8,
    water: 220,
    lifeCap: 2000,
    lightCap: 3600,
    waterCap: 220,
  },
};

export class PointWriter {
  readonly cap: number;
  readonly positions: Float32Array;
  readonly colors: Float32Array;
  readonly sizes: Float32Array;
  count = 0;

  constructor(cap: number) {
    this.cap = cap;
    this.positions = new Float32Array(cap * 3);
    this.colors = new Float32Array(cap * 3);
    this.sizes = new Float32Array(cap);
  }

  reset(): void {
    this.count = 0;
  }

  push(
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
    size: number,
  ): void {
    if (this.count >= this.cap) return;
    const i = this.count;
    const o = i * 3;
    this.positions[o] = x;
    this.positions[o + 1] = y;
    this.positions[o + 2] = z;
    this.colors[o] = r;
    this.colors[o + 1] = g;
    this.colors[o + 2] = b;
    this.sizes[i] = size;
    this.count = i + 1;
  }
}

const scratchMatrix = new Matrix4();
const scratchWorld = new Matrix4();
const scratchPos = new Vector3();

export function hash01(i: number, salt: number): number {
  const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Honour Warm Wat visibility without requiring ancestors above the lane root. */
export function visibleUnderRoot(object: Object3D, root: Object3D): boolean {
  let current: Object3D | null = object;
  while (current) {
    if (!current.visible) return false;
    if (current === root) return true;
    current = current.parent;
  }
  return false;
}

function instanceAlive(matrix: Matrix4): boolean {
  const e = matrix.elements;
  const sx = Math.hypot(e[0] ?? 0, e[1] ?? 0, e[2] ?? 0);
  const sy = Math.hypot(e[4] ?? 0, e[5] ?? 0, e[6] ?? 0);
  const sz = Math.hypot(e[8] ?? 0, e[9] ?? 0, e[10] ?? 0);
  if (sx < 0.04 || sy < 0.04 || sz < 0.04) return false;
  if ((e[13] ?? 0) < -100) return false;
  return true;
}

function nearCamera(camera: Vector3, x: number, y: number, z: number, range: number): boolean {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const dz = z - camera.z;
  return dx * dx + dy * dy + dz * dz <= range * range;
}

const sampleCache = new Map<string, Float32Array>();

export function localSamples(geometry: BufferGeometry, count: number, salt: number): Float32Array {
  const key = `${geometry.uuid}:${count}:${salt}`;
  const cached = sampleCache.get(key);
  if (cached) return cached;
  const position = geometry.getAttribute("position");
  const out = new Float32Array(count * 3);
  const vertexCount = position?.count ?? 0;
  if (vertexCount > 0 && position) {
    for (let i = 0; i < count; i += 1) {
      const index = Math.min(vertexCount - 1, Math.floor(hash01(i + 1, salt) * vertexCount));
      out[i * 3] = position.getX(index);
      out[i * 3 + 1] = position.getY(index);
      out[i * 3 + 2] = position.getZ(index);
    }
  }
  sampleCache.set(key, out);
  return out;
}

function writeTransformed(
  writer: PointWriter,
  samples: Float32Array,
  matrix: Matrix4,
  r: number,
  g: number,
  b: number,
  size: number,
  camera: Vector3,
  range: number,
): void {
  const n = samples.length / 3;
  for (let i = 0; i < n; i += 1) {
    scratchPos.set(samples[i * 3] ?? 0, samples[i * 3 + 1] ?? 0, samples[i * 3 + 2] ?? 0);
    scratchPos.applyMatrix4(matrix);
    if (!nearCamera(camera, scratchPos.x, scratchPos.y, scratchPos.z, range)) continue;
    const tint = 0.82 + hash01(i, 9) * 0.18;
    writer.push(scratchPos.x, scratchPos.y, scratchPos.z, r * tint, g * tint, b * tint, size);
  }
}

function collectInstancedLife(
  mesh: InstancedMesh,
  root: Object3D,
  writer: PointWriter,
  sampleCount: number,
  salt: number,
  color: readonly [number, number, number],
  size: number,
  camera: Vector3,
): void {
  if (!visibleUnderRoot(mesh, root) || mesh.count <= 0) return;
  mesh.updateWorldMatrix(true, false);
  const samples = localSamples(mesh.geometry, sampleCount, salt);
  for (let i = 0; i < mesh.count; i += 1) {
    mesh.getMatrixAt(i, scratchMatrix);
    if (!instanceAlive(scratchMatrix)) continue;
    scratchWorld.multiplyMatrices(mesh.matrixWorld, scratchMatrix);
    writeTransformed(writer, samples, scratchWorld, color[0], color[1], color[2], size, camera, 1400);
  }
}

function collectMeshLife(
  mesh: Mesh,
  root: Object3D,
  writer: PointWriter,
  sampleCount: number,
  salt: number,
  color: readonly [number, number, number],
  size: number,
  camera: Vector3,
): void {
  if (!visibleUnderRoot(mesh, root) || !mesh.geometry) return;
  mesh.updateWorldMatrix(true, false);
  const samples = localSamples(mesh.geometry, sampleCount, salt);
  writeTransformed(writer, samples, mesh.matrixWorld, color[0], color[1], color[2], size, camera, 1800);
}

const PEOPLE_COLOR: readonly [number, number, number] = [1, 0.12, 0.78];
const MONK_COLOR: readonly [number, number, number] = [1, 0.42, 0.08];
const BOAT_COLOR: readonly [number, number, number] = [0.12, 0.95, 1];
const NAGA_COLOR: readonly [number, number, number] = [0.18, 1, 0.28];

export function collectLife(
  scene: Scene,
  writer: PointWriter,
  budget: PointBudget,
  camera: Vector3,
  pixel: number,
): void {
  const people = scene.getObjectByName("warmwat-people");
  if (people?.visible) {
    people.updateWorldMatrix(true, true);
    people.traverse((object) => {
      const mesh = object as InstancedMesh;
      if (!mesh.isInstancedMesh) return;
      const monk = mesh.name.includes("monk");
      collectInstancedLife(
        mesh,
        people,
        writer,
        budget.person,
        monk ? 21 : 11,
        monk ? MONK_COLOR : PEOPLE_COLOR,
        pixel * (monk ? 4 : 3.4),
        camera,
      );
    });
  }

  const boats = scene.getObjectByName("warmwat-boats");
  if (boats?.visible) {
    boats.updateWorldMatrix(true, true);
    boats.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      collectMeshLife(
        mesh,
        boats,
        writer,
        Math.max(3, Math.round(budget.boat / 8)),
        33,
        BOAT_COLOR,
        pixel * 3.1,
        camera,
      );
    });
  }

  const naga = scene.getObjectByName("warmwat-naga");
  if (naga?.visible) {
    naga.updateWorldMatrix(true, true);
    const creature = naga.getObjectByName("warmwat-naga-creature") ?? naga;
    let meshIndex = 0;
    creature.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const share = Math.max(4, Math.round(budget.naga / 28));
      collectMeshLife(mesh, naga, writer, share, 40 + meshIndex, NAGA_COLOR, pixel * 3.6, camera);
      meshIndex += 1;
    });
  }
}

function emitLightCluster(
  writer: PointWriter,
  x: number,
  y: number,
  z: number,
  seed: number,
  time: number,
  budget: PointBudget,
  pixel: number,
  scale: number,
): void {
  const flicker = 0.92 + 0.08 * Math.sin(time * 3.1 + seed * 17);
  const coreR = 0.05 + 0.11 * scale;
  writer.push(x, y, z, 1, 1, 0.96, pixel * 5.4 * flicker);
  writer.push(x, y + 0.02, z, 1, 0.98, 0.9, pixel * 4.2 * flicker);
  for (let i = 0; i < budget.lightCore; i += 1) {
    const a = hash01(i, seed) * Math.PI * 2;
    const u = hash01(i, seed + 3);
    const rad = coreR * Math.pow(u, 0.7);
    const px = x + Math.cos(a) * rad;
    const py = y + (hash01(i, seed + 5) - 0.45) * coreR * 1.15;
    const pz = z + Math.sin(a) * rad;
    const hot = 0.94 + hash01(i, seed + 7) * 0.06;
    writer.push(px, py, pz, hot, hot * 0.99, hot * 0.92, pixel * (3.4 + hash01(i, seed + 8) * 2.1) * flicker);
  }

  const scatterR = 0.7 + 1.55 * scale;
  for (let i = 0; i < budget.lightScatter; i += 1) {
    if (hash01(i, seed + Math.floor(time * 7)) < 0.16) continue;
    const a = hash01(i, seed + 11) * Math.PI * 2;
    const u = hash01(i, seed + 13);
    const rad = scatterR * (0.22 + u * 0.78);
    const px = x + Math.cos(a) * rad;
    const py = y + (hash01(i, seed + 15) - 0.35) * scatterR * 0.95;
    const pz = z + Math.sin(a) * rad;
    const pick = hash01(i, seed + 19);
    let r = 1;
    let g = 0.18;
    let b = 0.06;
    if (pick > 0.66) {
      r = 0.16;
      g = 1;
      b = 0.2;
    } else if (pick > 0.33) {
      r = 1;
      g = 0.9;
      b = 0.28;
    }
    writer.push(px, py, pz, r, g, b, pixel * (1.2 + hash01(i, seed + 23) * 1.1));
  }
}

function lightOriginFromInstance(
  mesh: InstancedMesh,
  index: number,
  local: Vector3,
  out: Vector3,
): boolean {
  mesh.getMatrixAt(index, scratchMatrix);
  if (!instanceAlive(scratchMatrix)) return false;
  scratchWorld.multiplyMatrices(mesh.matrixWorld, scratchMatrix);
  out.copy(local).applyMatrix4(scratchWorld);
  return true;
}

const LANTERN_LOCAL = new Vector3(0, 0.85, 0);
const ENTRANCE_HEAD_LOCAL = new Vector3(0.26, 3.16, 0);
const RAIL_HEAD_LOCAL = new Vector3(0, 0.72, 0);

function collectInstancedLights(
  mesh: InstancedMesh | undefined,
  root: Object3D,
  local: Vector3,
  writer: PointWriter,
  budget: PointBudget,
  camera: Vector3,
  time: number,
  pixel: number,
  seedBase: number,
): void {
  if (!mesh || !visibleUnderRoot(mesh, root) || mesh.count <= 0) return;
  mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < mesh.count; i += 1) {
    if (!lightOriginFromInstance(mesh, i, local, scratchPos)) continue;
    if (!nearCamera(camera, scratchPos.x, scratchPos.y, scratchPos.z, 1600)) continue;
    const e = scratchMatrix.elements;
    const scale = Math.max(
      0.35,
      Math.hypot(e[0] ?? 1, e[1] ?? 0, e[2] ?? 0),
    );
    emitLightCluster(
      writer,
      scratchPos.x,
      scratchPos.y,
      scratchPos.z,
      seedBase + i * 1.7,
      time,
      budget,
      pixel,
      scale,
    );
  }
}

export function collectLights(
  scene: Scene,
  writer: PointWriter,
  budget: PointBudget,
  camera: Vector3,
  time: number,
  pixel: number,
): void {
  const lanterns = scene.getObjectByName("warmwat-lanterns");
  if (lanterns?.visible) {
    lanterns.updateWorldMatrix(true, true);
    collectInstancedLights(
      lanterns.getObjectByName("warmwat-sky-water-lanterns") as InstancedMesh | undefined,
      lanterns,
      LANTERN_LOCAL,
      writer,
      budget,
      camera,
      time,
      pixel,
      100,
    );
    collectInstancedLights(
      lanterns.getObjectByName("warmwat-lamp-heads") as InstancedMesh | undefined,
      lanterns,
      ENTRANCE_HEAD_LOCAL,
      writer,
      budget,
      camera,
      time,
      pixel,
      400,
    );
    collectInstancedLights(
      lanterns.getObjectByName("warmwat-rail-lamp-heads") as InstancedMesh | undefined,
      lanterns,
      RAIL_HEAD_LOCAL,
      writer,
      budget,
      camera,
      time,
      pixel,
      700,
    );
  }

  const weather = scene.getObjectByName("weather-lanterns");
  if (weather?.visible) {
    weather.updateWorldMatrix(true, true);
    let index = 0;
    for (const child of weather.children) {
      if (!child.visible || child.type === "PointLight") continue;
      child.getWorldPosition(scratchPos);
      if (!nearCamera(camera, scratchPos.x, scratchPos.y, scratchPos.z, 1600)) continue;
      emitLightCluster(writer, scratchPos.x, scratchPos.y + 0.2, scratchPos.z, 900 + index, time, budget, pixel, 1);
      index += 1;
    }
  }
}

interface WaterField {
  xs: Float32Array;
  zs: Float32Array;
  count: number;
  y: number;
}

let waterField: WaterField | null = null;
let waterFieldKey = "";

function maskWet(texture: DataTexture, bounds: Vector4, x: number, z: number): boolean {
  const image = texture.image as { data?: Uint8Array; width?: number; height?: number };
  const data = image.data;
  const width = image.width ?? texture.image.width;
  const height = image.height ?? texture.image.height;
  if (!data || !width || !height) return false;
  const u = (x - bounds.x) / Math.max(bounds.z, 1e-5);
  const v = (z - bounds.y) / Math.max(bounds.w, 1e-5);
  if (u < 0 || v < 0 || u > 1 || v > 1) return false;
  const i = Math.min(width - 1, Math.max(0, Math.floor(u * width)));
  const j = Math.min(height - 1, Math.max(0, Math.floor(v * height)));
  return (data[(j * width + i) * 4] ?? 0) > 80;
}

function readWaterMask(scene: Scene): { texture: DataTexture; bounds: Vector4; y: number } | null {
  const group = scene.getObjectByName("warmwat-water");
  if (!group?.visible) return null;
  let found: { texture: DataTexture; bounds: Vector4; y: number } | null = null;
  group.traverse((object) => {
    if (found) return;
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material;
    if (!(material instanceof ShaderMaterial)) return;
    const mask = material.uniforms.uMask?.value;
    const bounds = material.uniforms.uMaskBounds?.value;
    if (!(mask instanceof DataTexture) || !(bounds instanceof Vector4)) return;
    found = { texture: mask, bounds, y: mesh.position.y };
  });
  return found;
}

function ensureWaterField(scene: Scene, budget: PointBudget): WaterField | null {
  const mask = readWaterMask(scene);
  if (!mask) {
    waterField = null;
    waterFieldKey = "";
    return null;
  }
  const key = `${mask.texture.uuid}:${budget.water}:${mask.y.toFixed(3)}`;
  if (waterField && waterFieldKey === key) return waterField;

  const xs = new Float32Array(budget.water);
  const zs = new Float32Array(budget.water);
  let count = 0;
  const minX = mask.bounds.x;
  const minZ = mask.bounds.y;
  const sizeX = mask.bounds.z;
  const sizeZ = mask.bounds.w;
  const attempts = budget.water * 14;
  for (let i = 0; i < attempts && count < budget.water; i += 1) {
    const x = minX + hash01(i, 51) * sizeX;
    const z = minZ + hash01(i, 67) * sizeZ;
    if (!maskWet(mask.texture, mask.bounds, x, z)) continue;
    xs[count] = x;
    zs[count] = z;
    count += 1;
  }
  waterField = { xs, zs, count, y: mask.y };
  waterFieldKey = key;
  return waterField;
}

export function collectWater(
  scene: Scene,
  writer: PointWriter,
  budget: PointBudget,
  camera: Vector3,
  time: number,
  pixel: number,
): void {
  const field = ensureWaterField(scene, budget);
  if (!field) return;
  for (let i = 0; i < field.count; i += 1) {
    const x = field.xs[i] ?? 0;
    const z = field.zs[i] ?? 0;
    if (!nearCamera(camera, x, field.y, z, 780)) continue;
    const wave = Math.sin(time * 1.55 + x * 0.07 + z * 0.05);
    if (hash01(i, Math.floor(time * 5) + 3) < 0.22) continue;
    const y = field.y + 0.05 + wave * 0.035;
    const shimmer = 0.42 + 0.5 * (0.5 + 0.5 * wave);
    writer.push(x, y, z, 0.1 * shimmer, 0.48 * shimmer, 1 * shimmer, pixel * (1.15 + hash01(i, 4) * 0.85));
  }
}

export function clearSampleCache(): void {
  sampleCache.clear();
  waterField = null;
  waterFieldKey = "";
}
