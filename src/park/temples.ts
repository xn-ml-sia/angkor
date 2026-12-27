import {
  Color,
  ConeGeometry,
  Group,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from "three";
import {
  ANGKOR_TEMPLES,
  type AngkorTemple,
  type TempleArchetype,
} from "../data/angkorTemples";
import { wgs84ToScene } from "../geo/coordinates";
import { BAKED_ELEVATION } from "../geo/elevation";
import {
  archetypeVisitDistance,
  archetypeVisitHeight,
  createArchetypeMeshes,
} from "./archetypes";

export interface ParkTempleInstance {
  temple: AngkorTemple;
  position: Vector3;
  visitHeight: number;
  visitDistance: number;
}

export interface ParkTemples {
  group: Group;
  instances: ParkTempleInstance[];
  setGroundY: (groundY: number, hillHeightAt: (x: number, z: number) => number) => void;
  setLod: (altitudeM: number) => void;
  dispose: () => void;
}

const STONE = 0xd2b07a;
const ROOF = 0xa85a38;
const ACCENT = 0xc4a36a;
const TREE = 0x3f6b34;

export function templeScenePosition(temple: AngkorTemple, target = new Vector3()): Vector3 {
  return wgs84ToScene({ latDeg: temple.latDeg, lonDeg: temple.lonDeg }, target);
}

export function createParkTemples(): ParkTemples {
  const group = new Group();
  group.name = "park-temples";
  const dummy = new Object3D();
  const instances: ParkTempleInstance[] = ANGKOR_TEMPLES.map((temple) => ({
    temple,
    position: templeScenePosition(temple),
    visitHeight: archetypeVisitHeight(temple.archetype),
    visitDistance: archetypeVisitDistance(temple.archetype),
  }));

  const byKind = new Map<TempleArchetype, ParkTempleInstance[]>();
  for (const instance of instances) {
    const list = byKind.get(instance.temple.archetype) ?? [];
    list.push(instance);
    byKind.set(instance.temple.archetype, list);
  }

  const stoneMat = new MeshStandardMaterial({
    color: STONE,
    roughness: 0.84,
    metalness: 0.02,
    flatShading: true,
  });
  const roofMat = new MeshStandardMaterial({
    color: ROOF,
    roughness: 0.8,
    metalness: 0.02,
    flatShading: true,
  });
  const accentMat = new MeshStandardMaterial({
    color: ACCENT,
    roughness: 0.82,
    metalness: 0.02,
    flatShading: true,
  });
  const treeMat = new MeshStandardMaterial({
    color: TREE,
    roughness: 0.86,
    metalness: 0,
    flatShading: true,
  });
  const pinMat = new MeshStandardMaterial({
    color: 0xf0d3a0,
    roughness: 0.45,
    metalness: 0.08,
    flatShading: true,
  });
  const pinGeo = new ConeGeometry(7.5, 22, 5);
  pinGeo.translate(0, 11, 0);
  const pins = new InstancedMesh(pinGeo, pinMat, instances.length);
  pins.name = "temple-pins";
  pins.frustumCulled = false;
  group.add(pins);

  const batches: Array<{
    mesh: InstancedMesh;
    items: ParkTempleInstance[];
    kind: TempleArchetype;
  }> = [];

  for (const [kind, items] of byKind) {
    if (kind === "angkor-wat" || kind === "city-walls") continue;
    const meshes = createArchetypeMeshes(kind);
    const make = (geometry: typeof meshes.stone, material: MeshStandardMaterial, name: string) => {
      const mesh = new InstancedMesh(geometry, material, items.length);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      group.add(mesh);
      batches.push({ mesh, items, kind });
    };
    make(meshes.stone, stoneMat, `${kind}-stone`);
    make(meshes.roof, kind === "water-island" ? accentMat : roofMat, `${kind}-roof`);
    make(meshes.accent, kind === "walled-monastery" ? treeMat : accentMat, `${kind}-accent`);
  }

  let groundY = BAKED_ELEVATION.groundY;
  let hillHeightAt: (x: number, z: number) => number = () => 0;
  let lastMacro = -1;
  let lastAltitude = 380;
  const tint = new Color();

  const stamp = (altitudeM: number) => {
    const macro = Math.min(1, Math.max(0, (altitudeM - 700) / 3800));
    for (const batch of batches) {
      for (let i = 0; i < batch.items.length; i += 1) {
        const item = batch.items[i];
        if (!item) continue;
        const hill = hillHeightAt(item.position.x, item.position.z);
        const scale =
          (item.temple.featured ? 1.2 : 1) * (1 + macro * (item.temple.featured ? 5.4 : 7.2));
        dummy.position.set(item.position.x, groundY + hill, item.position.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        batch.mesh.setMatrixAt(i, dummy.matrix);
        tint.setHSL(0.1, 0.28, 0.52 + (i % 5) * 0.015);
        batch.mesh.setColorAt(i, tint);
      }
      batch.mesh.instanceMatrix.needsUpdate = true;
      if (batch.mesh.instanceColor) batch.mesh.instanceColor.needsUpdate = true;
      batch.mesh.count = batch.items.length;
    }
    const pinScale = altitudeM > 420 ? 0.55 + macro * 5.8 : 0.001;
    for (let i = 0; i < instances.length; i += 1) {
      const item = instances[i];
      if (!item) continue;
      const hill = hillHeightAt(item.position.x, item.position.z);
      dummy.position.set(
        item.position.x,
        groundY + hill + item.visitHeight * (1 + macro * 2.2),
        item.position.z,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(item.temple.featured ? pinScale * 1.25 : pinScale);
      dummy.updateMatrix();
      pins.setMatrixAt(i, dummy.matrix);
      tint.setHSL(item.temple.featured ? 0.11 : 0.08, 0.55, item.temple.featured ? 0.62 : 0.5);
      pins.setColorAt(i, tint);
    }
    pins.instanceMatrix.needsUpdate = true;
    if (pins.instanceColor) pins.instanceColor.needsUpdate = true;
    pins.count = instances.length;
    pins.visible = altitudeM > 420;
  };
  stamp(lastAltitude);

  return {
    group,
    instances,
    setGroundY: (next, hillFn) => {
      groundY = next;
      hillHeightAt = hillFn;
      stamp(lastAltitude);
    },
    setLod: (altitudeM) => {
      lastAltitude = altitudeM;
      const macro = Math.min(1, Math.max(0, (altitudeM - 700) / 3800));
      if (Math.abs(macro - lastMacro) < 0.02 && Math.abs(altitudeM - 420) > 30) return;
      lastMacro = macro;
      stamp(altitudeM);
    },
    dispose: () => {
      stoneMat.dispose();
      roofMat.dispose();
      accentMat.dispose();
      treeMat.dispose();
      pinMat.dispose();
      pinGeo.dispose();
    },
  };
}
