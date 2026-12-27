import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BAKED_ELEVATION } from "../geo/elevation";
import { facetGeometry } from "../kit/geometry";
import { hash2, loadSiteRegions, pointInRing } from "./regions";

function lotusBloomGeometry() {
  const parts: ConeGeometry[] = [];
  for (let i = 0; i < 5; i += 1) {
    const petal = new ConeGeometry(0.11, 0.34, 4);
    petal.rotateZ(Math.PI * 0.38);
    petal.rotateY((i / 5) * Math.PI * 2);
    petal.translate(0.1, 0.16, 0);
    parts.push(petal);
  }
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("Unable to merge lotus petals");
  facetGeometry(merged);
  return merged;
}

export interface LowPolyLotus {
  group: Group;
  positions: Vector3[];
  setWaterY: (waterY: number) => void;
  dispose: () => void;
}

export function createLowPolyLotus(): LowPolyLotus {
  const regions = loadSiteRegions();
  const positions: Vector3[] = [];

  const scatter = (ring: Vector3[], count: number, salt: number) => {
    const cx = ring.reduce((sum, p) => sum + p.x, 0) / ring.length;
    const cz = ring.reduce((sum, p) => sum + p.z, 0) / ring.length;
    for (let i = 0; i < count; i += 1) {
      const x = cx + (hash2(i, salt) - 0.5) * 46;
      const z = cz + (hash2(i, salt + 3) - 0.5) * 38;
      if (!pointInRing(x, z, ring)) continue;
      positions.push(new Vector3(x, 0, z));
    }
  };
  scatter(regions.northPond, 28, 2);
  scatter(regions.southPond, 26, 8);

  for (let i = 0; i < 22; i += 1) {
    positions.push(
      new Vector3(
        regions.causewayCenter.x + (hash2(i, 14) - 0.5) * 70,
        0,
        regions.causewayCenter.z + (i % 2 === 0 ? 22 : -22) + (hash2(i, 15) - 0.5) * 8,
      ),
    );
  }

  const padGeo = new CylinderGeometry(0.72, 0.78, 0.06, 5);
  facetGeometry(padGeo);
  const bloomGeo = lotusBloomGeometry();

  const padMat = new MeshStandardMaterial({
    color: 0x4f8a45,
    roughness: 0.7,
    metalness: 0.02,
    flatShading: true,
  });
  const bloomMat = new MeshStandardMaterial({
    color: 0xe38aa8,
    roughness: 0.62,
    metalness: 0.02,
    flatShading: true,
  });

  const pads = new InstancedMesh(padGeo, padMat, Math.max(positions.length, 1));
  const blooms = new InstancedMesh(bloomGeo, bloomMat, Math.max(positions.length, 1));
  pads.name = "lotus-pads";
  blooms.name = "lotus-blossoms";
  pads.receiveShadow = true;
  blooms.castShadow = true;

  const dummy = new Object3D();
  const color = new Color();
  let waterY = BAKED_ELEVATION.waterY;

  const restamp = () => {
    for (let i = 0; i < positions.length; i += 1) {
      const point = positions[i];
      if (!point) continue;
      dummy.position.set(point.x, waterY + 0.04, point.z);
      dummy.rotation.set(0, hash2(i, 19) * Math.PI, 0);
      dummy.scale.setScalar(0.75 + hash2(i, 20) * 0.55);
      dummy.updateMatrix();
      pads.setMatrixAt(i, dummy.matrix);
      dummy.position.y = waterY + 0.08;
      dummy.scale.setScalar(0.7 + hash2(i, 21) * 0.5);
      dummy.updateMatrix();
      blooms.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.93, 0.45, 0.62 + hash2(i, 22) * 0.12);
      blooms.setColorAt(i, color);
    }
    pads.count = positions.length;
    blooms.count = positions.length;
    pads.instanceMatrix.needsUpdate = true;
    blooms.instanceMatrix.needsUpdate = true;
    if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
  };
  restamp();

  const group = new Group();
  group.name = "lowpoly-lotus";
  group.add(pads, blooms);

  return {
    group,
    positions,
    setWaterY: (next) => {
      waterY = next;
      restamp();
    },
    dispose: () => {
      padGeo.dispose();
      bloomGeo.dispose();
      padMat.dispose();
      bloomMat.dispose();
    },
  };
}
