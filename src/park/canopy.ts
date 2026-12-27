import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  DodecahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
} from "three";
import { ANGKOR_TEMPLES } from "../data/angkorTemples";
import { BAKED_ELEVATION } from "../geo/elevation";
import {
  EAST_BARAY_RING,
  JAYATATAKA_RING,
  SRAH_SRANG_RING,
  WEST_BARAY_RING,
  type Wgs84Point,
} from "../data/parkFeatures";
import { moatSceneBounds, wgs84ToScene } from "../geo/coordinates";
import { hash2 } from "../lowpoly/regions";
import { templeScenePosition } from "./temples";

export interface ParkCanopy {
  group: Group;
  setGroundY: (groundY: number, hillHeightAt: (x: number, z: number) => number) => void;
  setLod: (altitudeM: number) => void;
  dispose: () => void;
}

interface Pose {
  x: number;
  z: number;
  yaw: number;
  scale: number;
}

function ringScene(ring: readonly Wgs84Point[]) {
  return ring.map(([latDeg, lonDeg]) => wgs84ToScene({ latDeg, lonDeg }));
}

function inRing(x: number, z: number, ring: ReturnType<typeof ringScene>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    if (!a || !b) continue;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z + 1e-9) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

export function createParkCanopy(): ParkCanopy {
  const group = new Group();
  group.name = "park-canopy";
  const moat = moatSceneBounds();
  const waters = [
    ringScene(WEST_BARAY_RING),
    ringScene(EAST_BARAY_RING),
    ringScene(JAYATATAKA_RING),
    ringScene(SRAH_SRANG_RING),
  ];
  const temples = ANGKOR_TEMPLES.map((temple) => templeScenePosition(temple));
  const poses: Pose[] = [];

  const blocked = (x: number, z: number) => {
    if (
      x > moat.min.x - 280 &&
      x < moat.max.x + 280 &&
      z > moat.min.z - 280 &&
      z < moat.max.z + 280
    ) {
      return true;
    }
    return waters.some((ring) => inRing(x, z, ring));
  };

  for (let i = 0; i < 2400; i += 1) {
    const x = -14500 + hash2(i, 61) * 29000;
    const z = -15000 + hash2(i, 62) * 36000;
    if (blocked(x, z)) continue;
    poses.push({
      x,
      z,
      yaw: hash2(i, 63) * Math.PI * 2,
      scale: 1.6 + hash2(i, 64) * 1.5,
    });
  }

  for (let t = 0; t < temples.length; t += 1) {
    const temple = temples[t];
    if (!temple) continue;
    for (let i = 0; i < 18; i += 1) {
      const ang = hash2(t, i + 3) * Math.PI * 2;
      const rad = 48 + hash2(t, i + 9) * 160;
      const x = temple.x + Math.cos(ang) * rad;
      const z = temple.z + Math.sin(ang) * rad;
      if (blocked(x, z)) continue;
      poses.push({
        x,
        z,
        yaw: hash2(t, i + 11) * Math.PI * 2,
        scale: 1.8 + hash2(t, i + 13) * 1.3,
      });
    }
  }

  const trunkMat = new MeshStandardMaterial({
    color: 0x7a5632,
    roughness: 0.9,
    metalness: 0,
    flatShading: true,
  });
  const canopyMat = new MeshStandardMaterial({
    color: 0x3a6430,
    roughness: 0.84,
    metalness: 0,
    flatShading: true,
  });
  const palmMat = new MeshStandardMaterial({
    color: 0x6a9438,
    roughness: 0.8,
    metalness: 0,
    flatShading: true,
  });

  const trunkGeo = new CylinderGeometry(0.35, 0.55, 6.2, 5);
  trunkGeo.translate(0, 3.1, 0);
  const canopyGeo = new DodecahedronGeometry(3.8, 0);
  canopyGeo.translate(0, 7.4, 0);
  const palmGeo = new ConeGeometry(2.4, 3.2, 5);
  palmGeo.translate(0, 8.6, 0);

  const trunks = new InstancedMesh(trunkGeo, trunkMat, poses.length);
  const crowns = new InstancedMesh(canopyGeo, canopyMat, poses.length);
  const palms = new InstancedMesh(palmGeo, palmMat, Math.ceil(poses.length / 4));
  trunks.frustumCulled = false;
  crowns.frustumCulled = false;
  palms.frustumCulled = false;
  trunks.castShadow = false;
  crowns.castShadow = false;
  palms.castShadow = false;

  const dummy = new Object3D();
  const tint = new Color();
  let groundY = BAKED_ELEVATION.groundY;
  let hillHeightAt: (x: number, z: number) => number = () => 0;
  let lastMacro = -1;
  let lastAltitude = 380;

  const stamp = (altitudeM: number) => {
    const macro = Math.min(1, Math.max(0, (altitudeM - 500) / 4000));
    const boost = 1 + macro * 2.4;
    let palmCount = 0;
    for (let i = 0; i < poses.length; i += 1) {
      const pose = poses[i];
      if (!pose) continue;
      const y = groundY + hillHeightAt(pose.x, pose.z);
      dummy.position.set(pose.x, y, pose.z);
      dummy.rotation.set(0, pose.yaw, 0);
      dummy.scale.setScalar(pose.scale * boost);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.29, 0.4, 0.26 + (i % 5) * 0.02);
      crowns.setColorAt(i, tint);
      if (i % 4 === 0) {
        palms.setMatrixAt(palmCount, dummy.matrix);
        palmCount += 1;
      }
    }
    trunks.count = poses.length;
    crowns.count = poses.length;
    palms.count = palmCount;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    palms.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  };
  stamp(lastAltitude);

  group.add(trunks, crowns, palms);

  return {
    group,
    setGroundY: (next, hillFn) => {
      groundY = next;
      hillHeightAt = hillFn;
      stamp(lastAltitude);
    },
    setLod: (altitudeM) => {
      lastAltitude = altitudeM;
      const macro = Math.min(1, Math.max(0, (altitudeM - 500) / 4000));
      if (Math.abs(macro - lastMacro) < 0.03) return;
      lastMacro = macro;
      stamp(altitudeM);
    },
    dispose: () => {
      trunkGeo.dispose();
      canopyGeo.dispose();
      palmGeo.dispose();
      trunkMat.dispose();
      canopyMat.dispose();
      palmMat.dispose();
    },
  };
}
