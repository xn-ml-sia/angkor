import {
  Box3,
  Group,
  Mesh,
  Vector2,
  Vector3,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { OUTER_GALLERY } from "../geo/footprints";
import { ringToScene } from "./footprintGeometry";
import {
  khmerBalusterProfile,
  lotusCollarProfile,
  makeBoxMesh,
  makeChamferedPillar,
  makeCylinderMesh,
  makeLatheMesh,
} from "./khmerGeometry";
import {
  createGalleryPbrMaterials,
  type GalleryPbrMaterials,
} from "./sandstonePbr";

/**
 * Published / surveyed anchors used by the Step 3 benchmark.
 * Horizontal placement is taken from the OSM 3rd-enclosure ring.
 * Gallery numbering follows Glaize: enclosures are counted from the centre,
 * so the gallery of bas-reliefs (187 × 215 m) is the 3rd enclosure.
 */
export const GALLERY_BENCHMARK = {
  enclosure: "3rd enclosure western gallery (gallery of bas-reliefs)",
  osmRelation: 1535019,
  corridorWidthM: {
    value: 2.45,
    source:
      "Maurice Glaize / Angkor guide: lower gallery of bas-reliefs, 2m.45 wide vaulted passageway on the shorter side",
  },
  reliefHeightM: {
    value: 2.4,
    source:
      "Vittorio Roveda, SOAS 1999: third-enclosure narrative reliefs remain around 2.40 m high",
  },
  balusterCount: {
    value: 7,
    source:
      "Glaize: Khmer window balusters are an uneven number; Scaruffi guide records seven turned balusters per Angkor window",
  },
  bayCount: 4,
  bayPitchM: 3.15,
  floorLocalY: 2.2,
} as const;

export interface GalleryBenchmark {
  group: Group;
  origin: Vector3;
  floorY: number;
  lookTarget: Vector3;
  detailTarget: Vector3;
  windowCenter: Vector3;
  discardBox: Box3;
  materials: GalleryPbrMaterials;
  setGroundY: (groundY: number) => void;
  dispose: () => void;
}

interface WestGalleryAnchor {
  innerFaceX: number;
  outerFaceX: number;
  centerZ: number;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

export function galleryBenchmarkOrigin(): Vector3 {
  const anchor = resolveWestGalleryAnchor();
  const corridor = GALLERY_BENCHMARK.corridorWidthM.value;
  const innerWallT = 0.7;
  return new Vector3(
    anchor.innerFaceX + innerWallT + corridor * 0.5,
    GALLERY_BENCHMARK.floorLocalY,
    anchor.centerZ,
  );
}

export function resolveWestGalleryAnchor(): WestGalleryAnchor {
  const outer = ringToScene(OUTER_GALLERY.outer);
  const holeRing = OUTER_GALLERY.holes?.[0];
  if (!holeRing) {
    throw new Error("Outer gallery OSM ring is missing its courtyard hole");
  }
  const hole = ringToScene(holeRing);

  // South wing of the western gallery: courtyard hole edge near x=118,
  // outer plinth near x=134, running between the OSM vertices at z≈-84.5 and z≈-31.8.
  const southHole = hole.filter((point) => point.x > 115 && point.z < -30 && point.z > -90);
  const southOuter = outer.filter((point) => point.x > 128 && point.z < -24 && point.z > -90);
  const innerFaceX = median(southHole.map((point) => point.x));
  const outerFaceX = southOuter.length
    ? Math.max(...southOuter.map((point) => point.x))
    : null;
  const z0 = Math.min(...southHole.map((point) => point.z));
  const z1 = Math.max(...southHole.map((point) => point.z));
  if (innerFaceX === null || outerFaceX === null || !Number.isFinite(z0) || !Number.isFinite(z1)) {
    throw new Error("Unable to resolve the OSM western gallery of the 3rd enclosure");
  }
  return {
    innerFaceX,
    outerFaceX,
    centerZ: (z0 + z1) * 0.5,
  };
}

function add(group: Group, mesh: Mesh, x: number, y: number, z: number): Mesh {
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function lotusBase(
  group: Group,
  material: Material,
  x: number,
  z: number,
  half: number,
): void {
  add(group, makeBoxMesh(half * 2.45, 0.07, half * 2.45, material), x, 0.035, z);
  add(group, makeBoxMesh(half * 2.18, 0.06, half * 2.18, material), x, 0.1, z);
  const collar = makeLatheMesh(lotusCollarProfile(half * 1.15, 0.12), material, 16);
  collar.position.set(x, 0.13, z);
  group.add(collar);
}

function lotusCapital(
  group: Group,
  material: Material,
  x: number,
  y: number,
  z: number,
  half: number,
): void {
  const collar = makeLatheMesh(lotusCollarProfile(half * 1.12, 0.11), material, 16);
  collar.position.set(x, y, z);
  group.add(collar);
  add(group, makeBoxMesh(half * 2.2, 0.06, half * 2.2, material), x, y + 0.14, z);
  add(group, makeBoxMesh(half * 2.48, 0.07, half * 2.48, material), x, y + 0.205, z);
}

function addBalusterWindow(
  group: Group,
  materials: GalleryPbrMaterials,
  x: number,
  z: number,
): { sillY: number; openingHalfZ: number } {
  const stone = materials.dressed;
  const dark = materials.stoneDark;
  const sillY = 0.98;
  const openingH = 1.72;
  const openingHalfZ = 0.78;
  const recess = 0.22;
  const jamb = 0.16;

  add(group, makeBoxMesh(0.46, 0.14, openingHalfZ * 2 + 0.48, dark), x, sillY - 0.07, z);
  add(group, makeBoxMesh(0.34, 0.06, openingHalfZ * 2 + 0.36, stone), x - 0.04, sillY + 0.02, z);
  add(
    group,
    makeBoxMesh(0.22, openingH + 0.16, jamb, stone),
    x - 0.02,
    sillY + openingH * 0.5,
    z - openingHalfZ - jamb * 0.5,
  );
  add(
    group,
    makeBoxMesh(0.22, openingH + 0.16, jamb, stone),
    x - 0.02,
    sillY + openingH * 0.5,
    z + openingHalfZ + jamb * 0.5,
  );
  add(
    group,
    makeBoxMesh(0.12, openingH + 0.04, 0.08, dark),
    x - 0.12,
    sillY + openingH * 0.5,
    z - openingHalfZ - 0.02,
  );
  add(
    group,
    makeBoxMesh(0.12, openingH + 0.04, 0.08, dark),
    x - 0.12,
    sillY + openingH * 0.5,
    z + openingHalfZ + 0.02,
  );

  const colonnetteL = makeLatheMesh(
    [
      new Vector2(0.055, 0),
      new Vector2(0.07, 0.04),
      new Vector2(0.048, 0.1),
      new Vector2(0.042, openingH - 0.12),
      new Vector2(0.068, openingH - 0.04),
      new Vector2(0.05, openingH),
    ],
    stone,
    12,
  );
  colonnetteL.position.set(x + 0.02, sillY, z - openingHalfZ - 0.2);
  group.add(colonnetteL);
  const colonnetteR = colonnetteL.clone();
  colonnetteR.position.z = z + openingHalfZ + 0.2;
  group.add(colonnetteR);

  const balusterH = openingH - 0.08;
  const count = GALLERY_BENCHMARK.balusterCount.value;
  const span = openingHalfZ * 2 - 0.12;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const bz = z - span * 0.5 + span * t;
    const baluster = makeLatheMesh(khmerBalusterProfile(balusterH), stone, 28);
    baluster.position.set(x - recess * 0.15, sillY + 0.04, bz);
    group.add(baluster);
  }

  const lintelY = sillY + openingH + 0.1;
  add(group, makeBoxMesh(0.4, 0.2, openingHalfZ * 2 + 0.62, stone), x, lintelY, z);
  add(group, makeBoxMesh(0.46, 0.07, openingHalfZ * 2 + 0.78, dark), x, lintelY + 0.135, z);
  add(group, makeBoxMesh(0.18, 0.08, 0.22, stone), x - 0.08, lintelY + 0.02, z);

  const pedimentY = lintelY + 0.3;
  add(group, makeBoxMesh(0.3, 0.15, 1.62, stone), x + 0.02, pedimentY, z);
  add(group, makeBoxMesh(0.26, 0.13, 1.24, stone), x + 0.03, pedimentY + 0.14, z);
  add(group, makeBoxMesh(0.22, 0.12, 0.88, stone), x + 0.04, pedimentY + 0.265, z);
  add(group, makeBoxMesh(0.18, 0.11, 0.52, dark), x + 0.05, pedimentY + 0.38, z);
  add(group, makeBoxMesh(0.14, 0.1, 0.24, stone), x + 0.06, pedimentY + 0.485, z);

  return { sillY, openingHalfZ };
}

function addCorbelVault(
  group: Group,
  material: Material,
  length: number,
  innerHalf: number,
  springY: number,
): number {
  const courses = 6;
  const thickness = 0.22;
  const projection = 0.175;
  let y = springY;
  for (let i = 0; i < courses; i += 1) {
    const reach = (i + 1) * projection;
    const leftOuter = -innerHalf - 0.1;
    const leftInner = -innerHalf + reach;
    const leftWidth = leftInner - leftOuter;
    add(
      group,
      makeBoxMesh(leftWidth, thickness, length, material),
      (leftOuter + leftInner) * 0.5,
      y + thickness * 0.5,
      0,
    );
    add(
      group,
      makeBoxMesh(0.06, 0.05, length, material),
      leftInner - 0.02,
      y - 0.01,
      0,
    );
    const rightOuter = innerHalf + 0.1;
    const rightInner = innerHalf - reach;
    const rightWidth = rightOuter - rightInner;
    add(
      group,
      makeBoxMesh(rightWidth, thickness, length, material),
      (rightOuter + rightInner) * 0.5,
      y + thickness * 0.5,
      0,
    );
    add(
      group,
      makeBoxMesh(0.06, 0.05, length, material),
      rightInner + 0.02,
      y - 0.01,
      0,
    );
    y += thickness * 0.96;
  }
  const gap = Math.max(0.22, (innerHalf - courses * projection) * 2 + 0.18);
  add(group, makeBoxMesh(gap, 0.18, length + 0.06, material), 0, y + 0.09, 0);
  return y + 0.2;
}

function addHalfVaultEave(
  group: Group,
  material: Material,
  roofMaterial: Material,
  length: number,
  startX: number,
  springY: number,
): void {
  const courses = 5;
  for (let i = 0; i < courses; i += 1) {
    const reach = 0.28 + i * 0.22;
    const y = springY - i * 0.1;
    add(
      group,
      makeBoxMesh(reach, 0.14, length, material),
      startX + reach * 0.5,
      y,
      0,
    );
  }
  const eaveX = startX + 1.28;
  add(group, makeBoxMesh(0.2, 0.1, length + 0.18, roofMaterial), eaveX, springY - 0.54, 0);

  const ridgeCount = 11;
  for (let i = 0; i < ridgeCount; i += 1) {
    const z = -length * 0.5 + (i + 0.5) * (length / ridgeCount);
    add(
      group,
      makeBoxMesh(1.42, 0.06, 0.07, roofMaterial),
      startX + 0.72,
      springY - 0.16,
      z,
    );
  }
}

function addFlagstones(
  group: Group,
  material: Material,
  length: number,
  width: number,
): void {
  const slabX = 0.62;
  const slabZ = 0.58;
  const cols = Math.ceil(width / slabX);
  const rows = Math.ceil(length / slabZ);
  for (let ix = 0; ix < cols; ix += 1) {
    for (let iz = 0; iz < rows; iz += 1) {
      const x = -width * 0.5 + slabX * 0.5 + ix * slabX;
      const z = -length * 0.5 + slabZ * 0.5 + iz * slabZ;
      const wear = ((ix * 13 + iz * 7) % 5) * 0.004;
      const slab = makeBoxMesh(slabX - 0.018, 0.07, slabZ - 0.018, material, false);
      add(group, slab, x, 0.035 - wear, z);
    }
  }
}

function addReliefDado(
  group: Group,
  materials: GalleryPbrMaterials,
  x: number,
  length: number,
): void {
  const height = GALLERY_BENCHMARK.reliefHeightM.value;
  add(group, makeBoxMesh(0.06, height + 0.16, length - 0.28, materials.stoneDark), x - 0.02, 0.28 + height * 0.5, 0);
  add(group, makeBoxMesh(0.05, height, length - 0.46, materials.relief), x + 0.04, 0.3 + height * 0.5, 0);
  add(group, makeBoxMesh(0.14, 0.12, length - 0.18, materials.stone), x + 0.03, 0.2, 0);
  add(
    group,
    makeBoxMesh(0.14, 0.12, length - 0.18, materials.stone),
    x + 0.03,
    0.3 + height + 0.08,
    0,
  );
}

export function createGalleryBenchmark(): GalleryBenchmark {
  const materials = createGalleryPbrMaterials();
  const group = new Group();
  group.name = "baluster-gallery-benchmark";

  const anchor = resolveWestGalleryAnchor();
  const corridor = GALLERY_BENCHMARK.corridorWidthM.value;
  const innerWallT = 0.7;
  const origin = galleryBenchmarkOrigin();

  const bayCount = GALLERY_BENCHMARK.bayCount;
  const bayPitch = GALLERY_BENCHMARK.bayPitchM;
  const length = bayCount * bayPitch + 0.7;
  const innerX = -(corridor * 0.5 + innerWallT * 0.5);
  const windowX = corridor * 0.5 + 0.18;
  const pillarX = corridor * 0.5 - 0.08;
  const verandaX = windowX + 1.15;

  addFlagstones(group, materials.floor, length, corridor + 0.35);
  add(
    group,
    makeBoxMesh(1.7, 0.08, length, materials.floor, false),
    verandaX,
    0.02,
    0,
  );

  add(
    group,
    makeBoxMesh(innerWallT, 3.85, length, materials.stone),
    innerX,
    1.925,
    0,
  );
  addReliefDado(group, materials, innerX + innerWallT * 0.5 + 0.02, length);

  const wallH = 3.55;
  add(
    group,
    makeBoxMesh(0.36, 0.92, length, materials.stone),
    windowX,
    0.46,
    0,
  );
  add(
    group,
    makeBoxMesh(0.36, 0.7, length, materials.stone),
    windowX,
    wallH - 0.2,
    0,
  );

  const windowZs: number[] = [];
  const pierZs: number[] = [];
  for (let bay = 0; bay < bayCount; bay += 1) {
    const z = -((bayCount - 1) * bayPitch) * 0.5 + bay * bayPitch;
    windowZs.push(z);
    addBalusterWindow(group, materials, windowX, z);

    if (bay < bayCount - 1) {
      add(
        group,
        makeBoxMesh(0.36, wallH - 0.9, bayPitch - 1.7, materials.stone),
        windowX,
        0.92 + (wallH - 0.9) * 0.5,
        z + bayPitch * 0.5,
      );
    }
  }

  const firstWindowZ = windowZs[0] ?? 0;
  pierZs.push(firstWindowZ - bayPitch * 0.5);
  for (let bay = 0; bay < bayCount - 1; bay += 1) {
    pierZs.push((windowZs[bay] ?? 0) + bayPitch * 0.5);
  }
  pierZs.push((windowZs[windowZs.length - 1] ?? 0) + bayPitch * 0.5);

  for (const z of pierZs) {
    lotusBase(group, materials.dressed, pillarX, z, 0.24);
    const pillar = makeChamferedPillar(0.21, 2.95, 0.045, materials.dressed);
    pillar.position.set(pillarX, 0.22, z);
    group.add(pillar);
    lotusCapital(group, materials.dressed, pillarX, 3.17, z, 0.24);

    lotusBase(group, materials.dressed, verandaX, z, 0.18);
    const verandaPillar = makeChamferedPillar(0.16, 2.35, 0.035, materials.dressed);
    verandaPillar.position.set(verandaX, 0.18, z);
    group.add(verandaPillar);
    lotusCapital(group, materials.dressed, verandaX, 2.53, z, 0.18);
  }

  add(
    group,
    makeBoxMesh(0.5, wallH, 0.42, materials.stone),
    windowX,
    wallH * 0.5,
    -length * 0.5 + 0.1,
  );
  add(
    group,
    makeBoxMesh(0.5, wallH, 0.42, materials.stone),
    windowX,
    wallH * 0.5,
    length * 0.5 - 0.1,
  );

  add(group, makeBoxMesh(0.32, 0.14, length, materials.dressed), innerX + 0.22, 3.5, 0);
  add(group, makeBoxMesh(0.32, 0.14, length, materials.dressed), windowX - 0.04, 3.5, 0);
  const vaultTop = addCorbelVault(group, materials.dressed, length - 0.15, corridor * 0.5, 3.58);
  addHalfVaultEave(group, materials.stone, materials.roof, length, windowX + 0.2, 3.48);

  const roofY = vaultTop + 0.18;
  add(group, makeBoxMesh(corridor + 1.3, 0.16, length + 0.2, materials.roof), 0.1, roofY, 0);
  add(group, makeBoxMesh(0.22, 0.18, length + 0.28, materials.roof), 0.1, roofY + 0.16, 0);
  for (let i = 0; i < 11; i += 1) {
    const z = -length * 0.5 + (i + 0.5) * (length / 11);
    add(group, makeBoxMesh(corridor + 1.15, 0.05, 0.07, materials.roof), 0.1, roofY + 0.1, z);
  }

  add(
    group,
    makeBoxMesh(innerWallT + corridor + 2.6, 3.9, 0.32, materials.stone),
    0.4,
    1.95,
    -length * 0.5,
  );
  add(
    group,
    makeBoxMesh(innerWallT + corridor + 2.6, 3.9, 0.32, materials.stone),
    0.4,
    1.95,
    length * 0.5,
  );

  const dishZ = windowZs[1] ?? 0;
  const dish = makeCylinderMesh(0.22, 0.24, 0.09, materials.dressed, 20);
  dish.position.set(windowX - 0.18, 1.08, dishZ);
  group.add(dish);
  const dishWell = makeCylinderMesh(0.13, 0.14, 0.045, materials.stoneDark, 16);
  dishWell.position.set(windowX - 0.18, 1.135, dishZ);
  group.add(dishWell);

  const lookTarget = origin.clone();
  lookTarget.y += 1.7;
  const detailTarget = new Vector3(origin.x + windowX, origin.y + 1.85, origin.z + dishZ);
  const windowCenter = detailTarget.clone();

  const discardBox = new Box3();
  const updateDiscard = (groundY: number) => {
    const y0 = groundY + GALLERY_BENCHMARK.floorLocalY - 0.15;
    discardBox.min.set(
      origin.x + innerX - innerWallT * 0.5 - 0.2,
      y0,
      origin.z - length * 0.5 - 0.15,
    );
    discardBox.max.set(
      Math.max(origin.x + verandaX + 1.6, anchor.outerFaceX + 0.8),
      y0 + 8.4,
      origin.z + length * 0.5 + 0.15,
    );
  };
  updateDiscard(0);

  group.position.copy(origin);

  return {
    group,
    origin,
    floorY: origin.y,
    lookTarget,
    detailTarget,
    windowCenter,
    discardBox,
    materials,
    setGroundY: (groundY) => {
      origin.y = groundY + GALLERY_BENCHMARK.floorLocalY;
      group.position.y = origin.y;
      lookTarget.y = origin.y + 1.7;
      detailTarget.y = origin.y + 1.85;
      windowCenter.y = origin.y + 1.85;
      updateDiscard(groundY);
    },
    dispose: () => {
      group.traverse((object: Object3D) => {
        const mesh = object as Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
        }
      });
      materials.dispose();
    },
  };
}

export function applyGalleryMassingDiscard(
  root: Object3D,
  discardBox: Box3,
): void {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    if (
      mesh.name !== OUTER_GALLERY.name &&
      mesh.name !== `${OUTER_GALLERY.name} roof`
    ) {
      return;
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      patchDiscardMaterial(material as MeshStandardMaterial, discardBox);
    }
  });
}

function patchDiscardMaterial(
  material: MeshStandardMaterial,
  discardBox: Box3,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGalleryDiscardMin = { value: discardBox.min };
    shader.uniforms.uGalleryDiscardMax = { value: discardBox.max };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vGalleryWorld;`,
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
         vGalleryWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vGalleryWorld;
         uniform vec3 uGalleryDiscardMin;
         uniform vec3 uGalleryDiscardMax;`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
         if (vGalleryWorld.x > uGalleryDiscardMin.x && vGalleryWorld.x < uGalleryDiscardMax.x &&
             vGalleryWorld.y > uGalleryDiscardMin.y && vGalleryWorld.y < uGalleryDiscardMax.y &&
             vGalleryWorld.z > uGalleryDiscardMin.z && vGalleryWorld.z < uGalleryDiscardMax.z) {
           discard;
         }`,
      );
  };
  material.customProgramCacheKey = () => "gallery-benchmark-discard";
  material.needsUpdate = true;
}
