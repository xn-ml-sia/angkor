import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import { ANGKOR_TEMPLES } from "../data/angkorTemples";
import { moatSceneBounds, wgs84ToScene } from "../geo/coordinates";
import { BAKED_ELEVATION } from "../geo/elevation";
import {
  ANGKOR_THOM_WALLS,
  EAST_BARAY_RING,
  JAYATATAKA_RING,
  PARK_HILLS,
  SIEM_REAP_RIVER,
  SRAH_SRANG_RING,
  WEST_BARAY_RING,
  type Wgs84Point,
} from "../data/parkFeatures";
import { hash2 } from "../lowpoly/regions";

export interface ParkLandscape {
  group: Group;
  setHeights: (groundY: number, waterY: number) => void;
  setLod: (altitudeM: number) => void;
  hillHeightAt: (x: number, z: number) => number;
  dispose: () => void;
}

const PLAIN = new Color("#5d7a3c");
const FIELD = new Color("#6d8a42");
const DRY = new Color("#8a8450");
const HILL = new Color("#6a7040");
const WATER = new Color("#3d6d78");
const DRY_BARAY = new Color("#7d8a58");
const LATERITE = new Color("#8a5340");
const RIVER = new Color("#3a6874");

function ringToScene(ring: readonly Wgs84Point[]): Vector3[] {
  return ring.map(([latDeg, lonDeg]) => wgs84ToScene({ latDeg, lonDeg }));
}

function shapeFromScene(points: Vector3[]): Shape {
  const shape = new Shape();
  points.forEach((point, index) => {
    if (index === 0) shape.moveTo(point.x, -point.z);
    else shape.lineTo(point.x, -point.z);
  });
  return shape;
}

function convexHull(points: Vector3[]): Vector3[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.z - b.z);
  if (pts.length < 3) return pts;
  const cross = (o: Vector3, a: Vector3, b: Vector3) =>
    (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
  const lower: Vector3[] = [];
  for (const point of pts) {
    while (
      lower.length >= 2 &&
      cross(lower[lower.length - 2]!, lower[lower.length - 1]!, point) <= 0
    ) {
      lower.pop();
    }
    lower.push(point);
  }
  const upper: Vector3[] = [];
  for (let i = pts.length - 1; i >= 0; i -= 1) {
    const point = pts[i]!;
    while (
      upper.length >= 2 &&
      cross(upper[upper.length - 2]!, upper[upper.length - 1]!, point) <= 0
    ) {
      upper.pop();
    }
    upper.push(point);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function waterMesh(
  ring: readonly Wgs84Point[],
  color: Color,
  name: string,
  y: number,
): Mesh {
  const raw = ringToScene(ring);
  const points = convexHull(raw);
  const material = new MeshStandardMaterial({
    color,
    roughness: 0.28,
    metalness: 0.04,
    flatShading: true,
    side: DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const geometry = new ShapeGeometry(shapeFromScene(points));
  geometry.rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

function hillBump(x: number, z: number, groundY: number): number {
  let extra = 0;
  for (const hill of PARK_HILLS) {
    const center = wgs84ToScene({ latDeg: hill.latDeg, lonDeg: hill.lonDeg });
    const d = Math.hypot(x - center.x, z - center.z);
    if (d >= hill.radiusM) continue;
    const t = 1 - d / hill.radiusM;
    extra = Math.max(extra, hill.heightM * t * t * (3 - 2 * t));
  }
  return groundY + extra;
}

export function createParkLandscape(): ParkLandscape {
  const group = new Group();
  group.name = "park-landscape";
  const moat = moatSceneBounds();
  const pad = 300;
  // Keep the previous park sheet, then grow it to every catalogue temple.
  // Chau Srei Vibol sits east of the old -15000 m edge.
  let minX = -15000;
  let maxX = 15000;
  let minZ = -16000;
  let maxZ = 22000;
  const templeMarginM = 1600;
  for (const temple of ANGKOR_TEMPLES) {
    const point = wgs84ToScene({ latDeg: temple.latDeg, lonDeg: temple.lonDeg });
    minX = Math.min(minX, point.x - templeMarginM);
    maxX = Math.max(maxX, point.x + templeMarginM);
    minZ = Math.min(minZ, point.z - templeMarginM);
    maxZ = Math.max(maxZ, point.z + templeMarginM);
  }
  const cols = Math.max(40, Math.round((maxX - minX) / 750));
  const rows = Math.max(48, Math.round((maxZ - minZ) / 792));
  const dx = (maxX - minX) / cols;
  const dz = (maxZ - minZ) / rows;

  let groundY = BAKED_ELEVATION.groundY;
  let waterY = BAKED_ELEVATION.waterY;
  let wallLift = 1;

  const terrainGeo = new BufferGeometry();
  const terrainMat = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    flatShading: true,
    side: DoubleSide,
  });
  const terrain = new Mesh(terrainGeo, terrainMat);
  terrain.name = "park-terrain";
  terrain.receiveShadow = true;
  group.add(terrain);

  const waterGroup = new Group();
  waterGroup.name = "park-water";
  group.add(waterGroup);

  const hillGroup = new Group();
  hillGroup.name = "park-hills";
  group.add(hillGroup);

  const wallGroup = new Group();
  wallGroup.name = "angkor-thom-walls";
  group.add(wallGroup);

  const riverGroup = new Group();
  riverGroup.name = "siem-reap-river";
  group.add(riverGroup);

  const rebuildTerrain = () => {
    const positions: number[] = [];
    const colors: number[] = [];
    const color = new Color();
    const vertex = (ix: number, iz: number): [number, number, number] => {
      const x = minX + ix * dx + (hash2(ix, iz) - 0.5) * dx * 0.18;
      const z = minZ + iz * dz + (hash2(iz, ix + 3) - 0.5) * dz * 0.18;
      const y = hillBump(x, z, groundY - 0.85 + hash2(x * 0.01, z * 0.01) * 1.1);
      return [x, y, z];
    };
    const inWatApron = (x: number, z: number) =>
      x > moat.min.x - pad &&
      x < moat.max.x + pad &&
      z > moat.min.z - pad &&
      z < moat.max.z + pad;

    const pushTri = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
    ) => {
      const cx = (a[0] + b[0] + c[0]) / 3;
      const cz = (a[2] + b[2] + c[2]) / 3;
      if (inWatApron(cx, cz)) return;
      const n = hash2(cx * 0.02, cz * 0.02);
      const hill = hillBump(cx, cz, groundY) - groundY;
      if (hill > 8) color.copy(HILL);
      else if (n > 0.72) color.copy(FIELD);
      else if (n < 0.18) color.copy(DRY);
      else color.copy(PLAIN);
      color.offsetHSL((n - 0.5) * 0.04, 0.04, (n - 0.5) * 0.1);
      for (const point of [a, b, c]) {
        positions.push(point[0], point[1], point[2]);
        colors.push(color.r, color.g, color.b);
      }
    };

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
    terrainGeo.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    terrainGeo.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
    terrainGeo.computeVertexNormals();
    terrainGeo.computeBoundingSphere();
  };

  const rebuildWater = () => {
    while (waterGroup.children.length) {
      const child = waterGroup.children[0];
      waterGroup.remove(child);
      if (child instanceof Mesh) {
        child.geometry.dispose();
        (child.material as MeshStandardMaterial).dispose();
      }
    }
    const basinY = Math.max(groundY + 0.22, waterY + 0.18);
    waterGroup.add(
      waterMesh(WEST_BARAY_RING, WATER, "west-baray", basinY),
      waterMesh(EAST_BARAY_RING, DRY_BARAY, "east-baray", groundY + 0.08),
      waterMesh(JAYATATAKA_RING, WATER.clone().offsetHSL(0.02, 0, -0.04), "jayatataka", basinY - 0.02),
      waterMesh(SRAH_SRANG_RING, WATER, "srah-srang", basinY + 0.02),
    );
  };

  const rebuildHills = () => {
    while (hillGroup.children.length) {
      const child = hillGroup.children[0];
      hillGroup.remove(child);
      if (child instanceof Mesh) {
        child.geometry.dispose();
        (child.material as MeshStandardMaterial).dispose();
      }
    }
    const material = new MeshStandardMaterial({
      color: 0x6b7042,
      roughness: 0.95,
      metalness: 0,
      flatShading: true,
    });
    for (const hill of PARK_HILLS) {
      const center = wgs84ToScene({ latDeg: hill.latDeg, lonDeg: hill.lonDeg });
      const geometry = new CylinderGeometry(hill.radiusM * 0.22, hill.radiusM, hill.heightM, 5, 1);
      const mesh = new Mesh(geometry, material);
      mesh.name = hill.id;
      mesh.position.set(center.x, groundY + hill.heightM * 0.5, center.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      hillGroup.add(mesh);
    }
  };

  const rebuildWalls = () => {
    while (wallGroup.children.length) {
      const child = wallGroup.children[0];
      wallGroup.remove(child);
      if (child instanceof Mesh) {
        child.geometry.dispose();
        (child.material as MeshStandardMaterial).dispose();
      }
    }
    const sw = wgs84ToScene({ latDeg: ANGKOR_THOM_WALLS.south, lonDeg: ANGKOR_THOM_WALLS.west });
    const ne = wgs84ToScene({ latDeg: ANGKOR_THOM_WALLS.north, lonDeg: ANGKOR_THOM_WALLS.east });
    const minWX = Math.min(sw.x, ne.x);
    const maxWX = Math.max(sw.x, ne.x);
    const minWZ = Math.min(sw.z, ne.z);
    const maxWZ = Math.max(sw.z, ne.z);
    const cx = (minWX + maxWX) * 0.5;
    const cz = (minWZ + maxWZ) * 0.5;
    const width = maxWX - minWX;
    const depth = maxWZ - minWZ;
    const wallH = 8 * wallLift;
    const thick = 12 * Math.max(1, wallLift * 0.55);
    const laterite = new MeshStandardMaterial({
      color: LATERITE,
      roughness: 0.92,
      metalness: 0,
      flatShading: true,
    });
    const moatMat = new MeshStandardMaterial({
      color: WATER,
      roughness: 0.3,
      metalness: 0.04,
      flatShading: true,
      transparent: true,
      opacity: 0.86,
    });
    const addWall = (w: number, d: number, x: number, z: number, name: string) => {
      const mesh = new Mesh(new BoxGeometry(w, wallH, d), laterite);
      mesh.position.set(x, groundY + wallH * 0.5, z);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      wallGroup.add(mesh);
    };
    const gate = 28;
    addWall(width * 0.5 - gate, thick, cx - width * 0.25 - gate * 0.5, maxWZ, "thom-north-w");
    addWall(width * 0.5 - gate, thick, cx + width * 0.25 + gate * 0.5, maxWZ, "thom-north-e");
    addWall(width * 0.5 - gate, thick, cx - width * 0.25 - gate * 0.5, minWZ, "thom-south-w");
    addWall(width * 0.5 - gate, thick, cx + width * 0.25 + gate * 0.5, minWZ, "thom-south-e");
    addWall(thick, depth * 0.5 - gate, minWX, cz - depth * 0.25 - gate * 0.5, "thom-west-s");
    addWall(thick, depth * 0.5 - gate, minWX, cz + depth * 0.25 + gate * 0.5, "thom-west-n");
    addWall(thick, depth * 0.42 - gate, maxWX, cz - depth * 0.29 - gate * 0.5, "thom-east-s");
    addWall(thick, depth * 0.42 - gate, maxWX, cz + depth * 0.21 + gate * 0.5, "thom-east-n");
    addWall(thick, depth * 0.16, maxWX, cz + depth * 0.02, "thom-victory-s");

    const moatW = 90;
    const addMoat = (w: number, d: number, x: number, z: number, name: string) => {
      const mesh = new Mesh(new BoxGeometry(w, 0.5, d), moatMat);
      mesh.position.set(x, groundY + 0.16, z);
      mesh.name = name;
      wallGroup.add(mesh);
    };
    addMoat(width + moatW * 2, moatW, cx, maxWZ + thick + moatW * 0.5, "thom-moat-n");
    addMoat(width + moatW * 2, moatW, cx, minWZ - thick - moatW * 0.5, "thom-moat-s");
    addMoat(moatW, depth, minWX - thick - moatW * 0.5, cz, "thom-moat-w");
    addMoat(moatW, depth, maxWX + thick + moatW * 0.5, cz, "thom-moat-e");
  };

  const rebuildRiver = () => {
    while (riverGroup.children.length) {
      const child = riverGroup.children[0];
      riverGroup.remove(child);
      if (child instanceof Mesh) {
        child.geometry.dispose();
        (child.material as MeshStandardMaterial).dispose();
      }
    }
    const points = ringToScene(SIEM_REAP_RIVER);
    const material = new MeshStandardMaterial({
      color: RIVER,
      roughness: 0.32,
      metalness: 0.04,
      flatShading: true,
    });
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      if (!a || !b) continue;
      const dxr = b.x - a.x;
      const dzr = b.z - a.z;
      const len = Math.hypot(dxr, dzr);
      if (len < 4 || len > 1800) continue;
      const mesh = new Mesh(new BoxGeometry(22, 0.4, len), material);
      mesh.position.set((a.x + b.x) * 0.5, groundY + 0.12, (a.z + b.z) * 0.5);
      mesh.rotation.y = Math.atan2(dxr, dzr);
      riverGroup.add(mesh);
    }
  };

  const rebuildAll = () => {
    rebuildTerrain();
    rebuildWater();
    rebuildHills();
    rebuildWalls();
    rebuildRiver();
  };
  rebuildAll();

  return {
    group,
    setHeights: (nextGround, nextWater) => {
      groundY = nextGround;
      waterY = nextWater;
      rebuildAll();
    },
    setLod: (altitudeM) => {
      const next = 1 + Math.min(1, Math.max(0, (altitudeM - 700) / 3800)) * 7.5;
      if (Math.abs(next - wallLift) < 0.12) return;
      wallLift = next;
      rebuildWalls();
    },
    hillHeightAt: (x, z) => hillBump(x, z, groundY) - groundY,
    dispose: () => {
      terrainGeo.dispose();
      terrainMat.dispose();
    },
  };
}
