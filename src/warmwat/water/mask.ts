import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from "three";
import type { WatHost, WatQuality } from "../host";

export interface WaterMask {
  texture: DataTexture;
  minX: number;
  minZ: number;
  sizeX: number;
  sizeZ: number;
  dispose: () => void;
}

const MASK_SIZE: Record<WatQuality, number> = {
  high: 2048,
  balanced: 1024,
  lite: 512,
};

const FOAM_RANGE_M = 14;

function unionBounds(host: WatHost): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} | null {
  if (host.waterAreas.length === 0) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const area of host.waterAreas) {
    minX = Math.min(minX, area.minX, area.maxX);
    maxX = Math.max(maxX, area.minX, area.maxX);
    minZ = Math.min(minZ, area.minZ, area.maxZ);
    maxZ = Math.max(maxZ, area.minZ, area.maxZ);
  }
  if (!Number.isFinite(minX) || maxX - minX < 1 || maxZ - minZ < 1) return null;
  const pad = 4;
  return { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad };
}

function inAnyArea(host: WatHost, x: number, z: number): boolean {
  for (const area of host.waterAreas) {
    const minX = Math.min(area.minX, area.maxX);
    const maxX = Math.max(area.minX, area.maxX);
    const minZ = Math.min(area.minZ, area.maxZ);
    const maxZ = Math.max(area.minZ, area.maxZ);
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return true;
  }
  return false;
}

/** Bake coverage and shoreline distance from host.isWater. Does not grow the footprint. */
export function bakeWaterMask(host: WatHost): WaterMask | null {
  const bounds = unionBounds(host);
  if (!bounds) return null;

  const size = MASK_SIZE[host.quality];
  const sizeX = bounds.maxX - bounds.minX;
  const sizeZ = bounds.maxZ - bounds.minZ;
  const wet = new Uint8Array(size * size);
  const dist = new Float32Array(size * size);

  for (let j = 0; j < size; j += 1) {
    const z = bounds.minZ + ((j + 0.5) / size) * sizeZ;
    for (let i = 0; i < size; i += 1) {
      const x = bounds.minX + ((i + 0.5) / size) * sizeX;
      const index = j * size + i;
      const water = inAnyArea(host, x, z) && host.isWater(x, z);
      wet[index] = water ? 1 : 0;
      dist[index] = water ? FOAM_RANGE_M : 0;
    }
  }

  const cellX = sizeX / size;
  const cellZ = sizeZ / size;
  const diag = Math.hypot(cellX, cellZ);

  const relax = (i: number, j: number, ni: number, nj: number, step: number) => {
    if (ni < 0 || nj < 0 || ni >= size || nj >= size) return;
    const here = j * size + i;
    if (!wet[here]) return;
    const next = dist[nj * size + ni] + step;
    if (next < dist[here]) dist[here] = next;
  };

  for (let pass = 0; pass < 2; pass += 1) {
    for (let j = 0; j < size; j += 1) {
      for (let i = 0; i < size; i += 1) {
        relax(i, j, i - 1, j, cellX);
        relax(i, j, i, j - 1, cellZ);
        relax(i, j, i - 1, j - 1, diag);
        relax(i, j, i + 1, j - 1, diag);
      }
    }
    for (let j = size - 1; j >= 0; j -= 1) {
      for (let i = size - 1; i >= 0; i -= 1) {
        relax(i, j, i + 1, j, cellX);
        relax(i, j, i, j + 1, cellZ);
        relax(i, j, i + 1, j + 1, diag);
        relax(i, j, i - 1, j + 1, diag);
      }
    }
  }

  const data = new Uint8Array(size * size * 4);
  for (let index = 0; index < size * size; index += 1) {
    const offset = index * 4;
    data[offset] = wet[index] ? 255 : 0;
    data[offset + 1] = wet[index]
      ? Math.round(Math.min(1, dist[index]! / FOAM_RANGE_M) * 255)
      : 0;
    data[offset + 2] = 0;
    data[offset + 3] = 255;
  }

  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  texture.flipY = false;

  return {
    texture,
    minX: bounds.minX,
    minZ: bounds.minZ,
    sizeX,
    sizeZ,
    dispose: () => {
      texture.dispose();
    },
  };
}
