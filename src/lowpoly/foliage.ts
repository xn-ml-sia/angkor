import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  DodecahedronGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BAKED_ELEVATION } from "../geo/elevation";
import { facetGeometry } from "../kit/geometry";
import type { WindField } from "../living/windField";
import {
  hash2,
  inMoatWater,
  loadSiteRegions,
  onCauseway,
  pointInRing,
} from "./regions";
import { terrainHeightAt } from "./terrain";

export interface LowPolyFoliage {
  group: Group;
  setGroundY: (groundY: number, waterY?: number) => void;
  update: (wind: WindField) => void;
  dispose: () => void;
}

interface Pose {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  tint: number;
}

function paint(mesh: InstancedMesh, poses: Pose[], hue: number, sat: number, lit: number): void {
  const color = new Color();
  for (let i = 0; i < poses.length; i += 1) {
    const pose = poses[i];
    if (!pose) continue;
    color.setHSL(hue + pose.tint * 0.04, sat, lit + pose.tint * 0.08);
    mesh.setColorAt(i, color);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function stamp(
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  poses: Pose[],
  groundY: number,
  waterY: number,
  yOffset: number,
  name: string,
  regions: ReturnType<typeof loadSiteRegions>,
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, Math.max(poses.length, 1));
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new Object3D();
  for (let i = 0; i < poses.length; i += 1) {
    const pose = poses[i];
    if (!pose) continue;
    const y = terrainHeightAt(pose.x, pose.z, groundY, waterY, regions);
    dummy.position.set(pose.x, y + yOffset * pose.scale, pose.z);
    dummy.rotation.set(0, pose.yaw, 0);
    dummy.scale.setScalar(pose.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.count = poses.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

function sugarPalmFronds(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 7; i += 1) {
    const frond = new ConeGeometry(0.55, 3.4, 4);
    frond.rotateZ(Math.PI * 0.42);
    frond.rotateY((i / 7) * Math.PI * 2);
    frond.translate(0.9, 0.2, 0);
    parts.push(frond);
  }
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("Unable to merge palm fronds");
  facetGeometry(merged);
  return merged;
}

function grassCluster(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 5; i += 1) {
    const blade = new ConeGeometry(0.08, 0.72, 3);
    blade.translate((i - 2) * 0.12, 0.36, ((i % 2) - 0.5) * 0.16);
    blade.rotateZ((i - 2) * 0.12);
    parts.push(blade);
  }
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("Unable to merge grass cluster");
  facetGeometry(merged);
  return merged;
}

function canPlaceTree(x: number, z: number, regions: ReturnType<typeof loadSiteRegions>): boolean {
  if (pointInRing(x, z, regions.northPond) || pointInRing(x, z, regions.southPond)) {
    return false;
  }
  if (onCauseway(x, z, regions)) return false;
  if (inMoatWater(x, z, regions)) return false;
  const dx = x - regions.sanctuary.x;
  const dz = z - regions.sanctuary.z;
  if (Math.hypot(dx, dz) < 118) return false;
  return true;
}

export function createLowPolyFoliage(): LowPolyFoliage {
  const regions = loadSiteRegions();
  const group = new Group();
  group.name = "lowpoly-foliage";

  const palms: Pose[] = [];
  const jungle: Pose[] = [];
  const grass: Pose[] = [];

  for (let i = 0; i < 280; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const x = regions.causewayCenter.x - 140 + (i % 36) * 9 + hash2(i, 2) * 6;
    const z = regions.causewayCenter.z + side * (11.5 + hash2(i, 4) * 9);
    palms.push({
      x,
      z,
      yaw: hash2(i, 5) * Math.PI * 2,
      scale: 1.05 + hash2(i, 6) * 0.5,
      tint: hash2(i, 7) - 0.5,
    });
  }

  for (let i = 0; i < 260; i += 1) {
    const t = i / 260;
    const side = i % 4;
    let x = regions.moat.min.x + 18;
    let z = regions.moat.min.z + 18;
    if (side === 0) {
      x = regions.moat.min.x + 28;
      z = regions.moat.min.z + t * (regions.moat.max.z - regions.moat.min.z);
    } else if (side === 1) {
      x = regions.moat.max.x - 28;
      z = regions.moat.min.z + t * (regions.moat.max.z - regions.moat.min.z);
    } else if (side === 2) {
      z = regions.moat.min.z + 28;
      x = regions.moat.min.x + t * (regions.moat.max.x - regions.moat.min.x);
    } else {
      z = regions.moat.max.z - 28;
      x = regions.moat.min.x + t * (regions.moat.max.x - regions.moat.min.x);
    }
    palms.push({
      x: x + (hash2(i, 41) - 0.5) * 10,
      z: z + (hash2(i, 42) - 0.5) * 10,
      yaw: hash2(i, 43) * Math.PI * 2,
      scale: 0.95 + hash2(i, 44) * 0.45,
      tint: hash2(i, 45) - 0.5,
    });
  }

  for (let i = 0; i < 48; i += 1) {
    const pond = i < 24 ? regions.northPond : regions.southPond;
    const p = pond[i % pond.length];
    if (!p) continue;
    palms.push({
      x: p.x + (hash2(i, 8) - 0.5) * 10,
      z: p.z + (hash2(i, 9) - 0.5) * 10,
      yaw: hash2(i, 10) * Math.PI * 2,
      scale: 0.8 + hash2(i, 11) * 0.4,
      tint: hash2(i, 12) - 0.5,
    });
  }

  for (let i = 0; i < 640; i += 1) {
    const t = i / 640;
    const side = i % 4;
    let x = regions.moat.min.x - 18;
    let z = regions.moat.min.z - 18;
    if (side === 0) {
      x = regions.moat.min.x - 22;
      z = regions.moat.min.z + t * (regions.moat.max.z - regions.moat.min.z);
    } else if (side === 1) {
      x = regions.moat.max.x + 22;
      z = regions.moat.min.z + t * (regions.moat.max.z - regions.moat.min.z);
    } else if (side === 2) {
      z = regions.moat.min.z - 22;
      x = regions.moat.min.x + t * (regions.moat.max.x - regions.moat.min.x);
    } else {
      z = regions.moat.max.z + 22;
      x = regions.moat.min.x + t * (regions.moat.max.x - regions.moat.min.x);
    }
    jungle.push({
      x: x + (hash2(i, 31) - 0.5) * 18,
      z: z + (hash2(i, 32) - 0.5) * 18,
      yaw: hash2(i, 33) * Math.PI * 2,
      scale: 2.15 + hash2(i, 34) * 1.15,
      tint: hash2(i, 35) - 0.5,
    });
  }

  const pad = 620;
  for (let i = 0; i < 3200; i += 1) {
    const x =
      regions.moat.min.x - pad + hash2(i, 13) * (regions.moat.max.x - regions.moat.min.x + pad * 2);
    const z =
      regions.moat.min.z - pad + hash2(i, 14) * (regions.moat.max.z - regions.moat.min.z + pad * 2);
    if (!canPlaceTree(x, z, regions)) continue;
    const onIsland = pointInRing(x, z, regions.island);
    if (onIsland && hash2(i, 15) > 0.62) continue;
    jungle.push({
      x,
      z,
      yaw: hash2(i, 16) * Math.PI * 2,
      scale: onIsland ? 1.55 + hash2(i, 17) * 0.75 : 2.05 + hash2(i, 18) * 1.35,
      tint: hash2(i, 19) - 0.5,
    });
  }

  for (let i = 0; i < 520; i += 1) {
    const x = regions.sanctuary.x + (hash2(i, 51) - 0.5) * 1800;
    const z = regions.sanctuary.z + 700 + hash2(i, 52) * 2200;
    if (!canPlaceTree(x, z, regions)) continue;
    jungle.push({
      x,
      z,
      yaw: hash2(i, 53) * Math.PI * 2,
      scale: 2.1 + hash2(i, 54) * 1.2,
      tint: hash2(i, 55) - 0.5,
    });
  }

  for (let i = 0; i < 360; i += 1) {
    const x =
      regions.moat.min.x + hash2(i, 20) * (regions.moat.max.x - regions.moat.min.x);
    const z =
      regions.moat.min.z + hash2(i, 21) * (regions.moat.max.z - regions.moat.min.z);
    if (!pointInRing(x, z, regions.island)) continue;
    if (pointInRing(x, z, regions.northPond) || pointInRing(x, z, regions.southPond)) {
      continue;
    }
    if (Math.hypot(x - regions.sanctuary.x, z - regions.sanctuary.z) < 70) continue;
    grass.push({
      x,
      z,
      yaw: hash2(i, 22) * Math.PI * 2,
      scale: 0.7 + hash2(i, 23) * 0.8,
      tint: hash2(i, 24) - 0.5,
    });
  }

  const trunkMat = new MeshStandardMaterial({
    color: 0x8a6238,
    roughness: 0.9,
    metalness: 0,
    flatShading: true,
  });
  const palmLeafMat = new MeshStandardMaterial({
    color: 0x6f9a3a,
    roughness: 0.78,
    metalness: 0,
    flatShading: true,
  });
  const canopyMat = new MeshStandardMaterial({
    color: 0x3f6b34,
    roughness: 0.84,
    metalness: 0,
    flatShading: true,
  });
  const grassMat = new MeshStandardMaterial({
    color: 0x7ea043,
    roughness: 0.86,
    metalness: 0,
    flatShading: true,
  });

  const palmTrunk = new CylinderGeometry(0.18, 0.32, 9.2, 5);
  palmTrunk.translate(0, 4.6, 0);
  facetGeometry(palmTrunk);
  const palmCrown = sugarPalmFronds();
  palmCrown.translate(0, 9.1, 0);

  const jungleTrunk = new CylinderGeometry(0.28, 0.46, 5.4, 5);
  jungleTrunk.translate(0, 2.7, 0);
  facetGeometry(jungleTrunk);
  const canopyA = new IcosahedronGeometry(4.1, 0);
  canopyA.translate(0, 7.2, 0);
  facetGeometry(canopyA);
  const canopyB = new DodecahedronGeometry(2.9, 0);
  canopyB.translate(1.5, 6.3, -0.8);
  facetGeometry(canopyB);
  const grassGeo = grassCluster();

  let groundY = BAKED_ELEVATION.groundY;
  let waterY = BAKED_ELEVATION.waterY;
  const palmTrunks = stamp(palmTrunk, trunkMat, palms, groundY, waterY, 0, "palm-trunks", regions);
  const palmLeaves = stamp(palmCrown, palmLeafMat, palms, groundY, waterY, 0, "palm-crowns", regions);
  const jungleTrunks = stamp(jungleTrunk, trunkMat, jungle, groundY, waterY, 0, "jungle-trunks", regions);
  const jungleCanopyA = stamp(canopyA, canopyMat, jungle, groundY, waterY, 0, "jungle-canopy-a", regions);
  const jungleCanopyB = stamp(canopyB, canopyMat, jungle, groundY, waterY, 0, "jungle-canopy-b", regions);
  const grassMesh = stamp(grassGeo, grassMat, grass, groundY, waterY, 0, "grass-clusters", regions);
  paint(palmLeaves, palms, 0.27, 0.48, 0.38);
  paint(jungleCanopyA, jungle, 0.3, 0.42, 0.28);
  paint(jungleCanopyB, jungle, 0.28, 0.4, 0.26);
  paint(grassMesh, grass, 0.25, 0.46, 0.36);

  group.add(
    palmTrunks,
    palmLeaves,
    jungleTrunks,
    jungleCanopyA,
    jungleCanopyB,
    grassMesh,
  );

  const restamp = () => {
    const dummy = new Object3D();
    const apply = (mesh: InstancedMesh, poses: Pose[]) => {
      for (let i = 0; i < poses.length; i += 1) {
        const pose = poses[i];
        if (!pose) continue;
        dummy.position.set(
          pose.x,
          terrainHeightAt(pose.x, pose.z, groundY, waterY, regions),
          pose.z,
        );
        dummy.rotation.set(0, pose.yaw, 0);
        dummy.scale.setScalar(pose.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    apply(palmTrunks, palms);
    apply(palmLeaves, palms);
    apply(jungleTrunks, jungle);
    apply(jungleCanopyA, jungle);
    apply(jungleCanopyB, jungle);
    apply(grassMesh, grass);
  };

  const dummy = new Object3D();
  let lastWindSlot = -1;

  return {
    group,
    setGroundY: (next, nextWater) => {
      groundY = next;
      if (nextWater !== undefined) waterY = nextWater;
      restamp();
    },
    update: (wind) => {
      const slot = Math.floor(wind.time * 10);
      if (slot === lastWindSlot) return;
      lastWindSlot = slot;
      const lean = Math.sin(wind.time * 0.7) * 0.045 * wind.ambientStrength;
      const apply = (mesh: InstancedMesh, poses: Pose[]) => {
        for (let i = 0; i < poses.length; i += 1) {
          const pose = poses[i];
          if (!pose) continue;
          dummy.position.set(
            pose.x,
            terrainHeightAt(pose.x, pose.z, groundY, waterY, regions),
            pose.z,
          );
          dummy.rotation.set(lean, pose.yaw, lean * 0.4);
          dummy.scale.setScalar(pose.scale);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      };
      apply(palmLeaves, palms);
      apply(jungleCanopyA, jungle);
      apply(jungleCanopyB, jungle);
    },
    dispose: () => {
      palmTrunk.dispose();
      palmCrown.dispose();
      jungleTrunk.dispose();
      canopyA.dispose();
      canopyB.dispose();
      grassGeo.dispose();
      trunkMat.dispose();
      palmLeafMat.dispose();
      canopyMat.dispose();
      grassMat.dispose();
    },
  };
}
