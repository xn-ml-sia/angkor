import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
} from "three";
import {
  hash2,
  inMoatWater,
  loadSiteRegions,
  onCauseway,
  pointInRing,
  type SiteRegions,
} from "./regions";
import { PARK_HILLS } from "../data/parkFeatures";
import { wgs84ToScene } from "../geo/coordinates";
import { BAKED_ELEVATION } from "../geo/elevation";

export interface LowPolyTerrain {
  mesh: Mesh;
  setHeights: (groundY: number, waterY: number) => void;
  dispose: () => void;
}

const LAWN = new Color("#7d9a4a");
const BANK = new Color("#6d7a45");
const PARK = new Color("#5f7d3e");
const CAUSEWAY = new Color("#c4a36a");
const LATERITE = new Color("#8a5340");

function classify(
  x: number,
  z: number,
  regions: SiteRegions,
): "pond" | "moat" | "causeway" | "island" | "park" {
  if (
    pointInRing(x, z, regions.northPond) ||
    pointInRing(x, z, regions.southPond)
  ) {
    return "pond";
  }
  if (onCauseway(x, z, regions)) return "causeway";
  if (inMoatWater(x, z, regions)) return "moat";
  if (pointInRing(x, z, regions.island)) return "island";
  return "park";
}

export function terrainHeightAt(
  x: number,
  z: number,
  groundY: number,
  waterY: number,
  regions: SiteRegions,
): number {
  return heightFor(classify(x, z, regions), x, z, groundY, waterY, regions);
}

function distanceToSegment(
  x: number,
  z: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lengthSq)) : 0;
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

function distanceToRing(x: number, z: number, ring: SiteRegions["northPond"]): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    if (!a || !b) continue;
    nearest = Math.min(nearest, distanceToSegment(x, z, a.x, a.z, b.x, b.z));
  }
  return nearest;
}

function distanceToWater(x: number, z: number, regions: SiteRegions): number {
  const pond = Math.min(
    distanceToRing(x, z, regions.northPond),
    distanceToRing(x, z, regions.southPond),
  );
  const { moat, island } = regions;
  const outsideMoat =
    x < moat.min.x || x > moat.max.x || z < moat.min.z || z > moat.max.z;
  const moatEdge = outsideMoat
    ? Math.hypot(
        x < moat.min.x ? moat.min.x - x : x > moat.max.x ? x - moat.max.x : 0,
        z < moat.min.z ? moat.min.z - z : z > moat.max.z ? z - moat.max.z : 0,
      )
    : pointInRing(x, z, island)
      ? distanceToRing(x, z, island)
      : 0;
  return Math.min(pond, moatEdge);
}

function shoreWeight(distanceM: number): number {
  // The site mesh is coarse, so a pond-edge camera can sit on a triangle whose
  // vertices are 50–80 m away. Blend far enough that those vertices drop too.
  const inner = 18;
  const outer = 120;
  if (distanceM <= inner) return 1;
  if (distanceM >= outer) return 0;
  const t = (distanceM - inner) / (outer - inner);
  return 1 - t * t * (3 - 2 * t);
}

function heightFor(
  kind: ReturnType<typeof classify>,
  x: number,
  z: number,
  groundY: number,
  waterY: number,
  regions: SiteRegions,
): number {
  const n = hash2(x * 0.07, z * 0.07);
  const roll = hash2(x * 0.018 + 4, z * 0.021);
  if (kind === "pond" || kind === "moat") return waterY - 1.15;
  if (kind === "causeway") return groundY + 0.22 + n * 0.08;
  // Measured lawn and water now differ by about 3.2 m. Keep the temple island
  // on groundY, but drop the pond and moat banks to the old water-relative
  // shore so the low film and Reflection Pond cameras still see open water.
  const shoreY = waterY + 0.16 + roll * 0.42 + n * 0.1;
  const shore = shoreWeight(distanceToWater(x, z, regions));
  if (kind === "island") {
    const islandY = groundY - 0.06 + n * 0.16;
    return islandY * (1 - shore) + Math.min(islandY, shoreY) * shore;
  }
  const parkY = groundY - 0.72 + roll * 1.35 + n * 0.28;
  return parkY * (1 - shore) + Math.min(parkY, shoreY) * shore;
}

function colorFor(
  kind: ReturnType<typeof classify>,
  x: number,
  z: number,
  target: Color,
): void {
  const n = hash2(x * 0.11, z * 0.09);
  if (kind === "causeway") {
    target.copy(CAUSEWAY).offsetHSL(0, 0, (n - 0.5) * 0.06);
    return;
  }
  if (kind === "island") {
    target.copy(n > 0.9 ? LATERITE : LAWN);
    target.offsetHSL((n - 0.5) * 0.012, 0.01, (n - 0.5) * 0.03);
    return;
  }
  if (kind === "park") {
    target.copy(PARK);
    target.offsetHSL((n - 0.5) * 0.05, 0.05, (n - 0.5) * 0.09);
    return;
  }
  target.copy(BANK);
}

const HILL_CENTERS = PARK_HILLS.map((hill) => {
  const center = wgs84ToScene({ latDeg: hill.latDeg, lonDeg: hill.lonDeg });
  return { x: center.x, z: center.z, radiusM: hill.radiusM };
});

function onParkHill(x: number, z: number): boolean {
  return HILL_CENTERS.some((hill) => Math.hypot(x - hill.x, z - hill.z) < hill.radiusM);
}

export function createLowPolyTerrain(): LowPolyTerrain {
  const regions = loadSiteRegions();
  // Park terrain drops triangles whose centroid falls in the Wat apron, and those
  // coarse triangles overhang the apron by hundreds of metres. Keep this mesh
  // large enough to cover that overhang so the two grounds meet.
  const pad = 1200;
  const minX = regions.moat.min.x - pad;
  const maxX = regions.moat.max.x + pad;
  const minZ = regions.moat.min.z - pad;
  const maxZ = regions.moat.max.z + pad;
  const cols = Math.max(22, Math.round((maxX - minX) / 100));
  const rows = Math.max(20, Math.round((maxZ - minZ) / 100));
  const dx = (maxX - minX) / cols;
  const dz = (maxZ - minZ) / rows;

  const positions: number[] = [];
  const colors: number[] = [];
  const color = new Color();
  let groundY = BAKED_ELEVATION.groundY;
  let waterY = BAKED_ELEVATION.waterY;

  const vertex = (ix: number, iz: number): [number, number, number] => {
    const x = minX + ix * dx + (hash2(ix, iz) - 0.5) * dx * 0.16;
    const z = minZ + iz * dz + (hash2(iz, ix + 9) - 0.5) * dz * 0.16;
    const kind = classify(x, z, regions);
    return [x, heightFor(kind, x, z, groundY, waterY, regions), z];
  };

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
  ) => {
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cz = (a[2] + b[2] + c[2]) / 3;
    const kind = classify(cx, cz, regions);
    const wet = (point: [number, number, number]) => {
      const pointKind = classify(point[0], point[2], regions);
      return pointKind === "pond" || pointKind === "moat";
    };
    // Drop a triangle only when it lies entirely in water. A centroid inside the
    // pond can still cover the dry bank, and skipping those left a gap that
    // showed the background along the far shore.
    if ((kind === "pond" || kind === "moat") && wet(a) && wet(b) && wet(c)) return;
    // Phnom Bakheng sits on its own hill mesh. A flat sheet through that hill
    // would hide the real ground under the temple.
    if (onParkHill(cx, cz)) return;
    colorFor(kind, cx, cz, color);
    for (const point of [a, b, c]) {
      positions.push(point[0], point[1], point[2]);
      colors.push(color.r, color.g, color.b);
    }
  };

  const rebuild = () => {
    positions.length = 0;
    colors.length = 0;
    for (let iz = 0; iz < rows; iz += 1) {
      for (let ix = 0; ix < cols; ix += 1) {
        const a = vertex(ix, iz);
        const b = vertex(ix + 1, iz);
        const c = vertex(ix, iz + 1);
        const d = vertex(ix + 1, iz + 1);
        if ((ix + iz) % 2 === 0) {
          pushTri(a, c, b);
          pushTri(b, c, d);
        } else {
          pushTri(a, c, d);
          pushTri(a, d, b);
        }
      }
    }
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  };

  const geometry = new BufferGeometry();
  rebuild();

  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
    flatShading: true,
    side: DoubleSide,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "lowpoly-terrain";
  mesh.receiveShadow = true;
  mesh.castShadow = false;

  return {
    mesh,
    setHeights: (nextGround, nextWater) => {
      groundY = nextGround;
      waterY = nextWater;
      rebuild();
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
