import {
  Box3,
  Group,
  Mesh,
  Vector3,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { OUTER_GALLERY } from "../geo/footprints";
import {
  createKitMaterials,
  type KitMaterials,
} from "../kit/materials";
import {
  galleryBayPoses,
  stampGalleryBays,
  type InstancedKitRun,
} from "../kit/instancedKit";
import { GALLERY_BAY } from "../kit/galleryBay";
import {
  chamferedPillarGeometry,
  latheGeometry,
  lotusCollarProfile,
  makeBoxMesh,
  makeCylinderMesh,
} from "../kit/geometry";
import { ringToScene } from "./footprintGeometry";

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
  materials: KitMaterials;
  kitDrawCalls: number;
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

function addEndPier(
  group: Group,
  materials: KitMaterials,
  x: number,
  z: number,
  half: number,
  height: number,
  capitalY: number,
): void {
  const stone = materials.carved;
  add(group, makeBoxMesh(half * 2.45, 0.07, half * 2.45, stone), x, 0.035, z);
  add(group, makeBoxMesh(half * 2.18, 0.06, half * 2.18, stone), x, 0.1, z);
  const base = new Mesh(latheGeometry(lotusCollarProfile(half * 1.15, 0.12), 14), stone);
  base.position.set(x, 0.13, z);
  base.castShadow = true;
  group.add(base);
  const pillar = new Mesh(chamferedPillarGeometry(half * 0.88, height, 0.04), stone);
  pillar.position.set(x, 0.22, z);
  pillar.castShadow = true;
  pillar.receiveShadow = true;
  group.add(pillar);
  const capital = new Mesh(latheGeometry(lotusCollarProfile(half * 1.12, 0.11), 14), stone);
  capital.position.set(x, capitalY, z);
  capital.castShadow = true;
  group.add(capital);
}

export function createGalleryBenchmark(
  sharedMaterials?: KitMaterials,
): GalleryBenchmark {
  const ownsMaterials = !sharedMaterials;
  const materials = sharedMaterials ?? createKitMaterials();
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

  const poses = galleryBayPoses(new Vector3(0, 0, 0), bayCount, 0, bayPitch);
  const run: InstancedKitRun = stampGalleryBays(materials, poses, {
    balusterCount: 7,
  });
  group.add(run.group);

  const lastBayZ = ((bayCount - 1) * bayPitch) * 0.5;
  addEndPier(group, materials, pillarX, lastBayZ + bayPitch * 0.5, 0.24, 2.95, 3.17);
  addEndPier(group, materials, verandaX, lastBayZ + bayPitch * 0.5, 0.18, 2.35, 2.53);

  add(
    group,
    makeBoxMesh(innerWallT + corridor + 2.6, 5.55, 0.36, materials.ashlar),
    0.4,
    2.775,
    -length * 0.5,
  );
  add(
    group,
    makeBoxMesh(innerWallT + corridor + 2.6, 5.55, 0.36, materials.ashlar),
    0.4,
    2.775,
    length * 0.5,
  );
  add(
    group,
    makeBoxMesh(corridor + 1.5, 0.28, 0.42, materials.roof),
    0.12,
    5.18,
    -length * 0.5,
  );
  add(
    group,
    makeBoxMesh(corridor + 1.5, 0.28, 0.42, materials.roof),
    0.12,
    5.18,
    length * 0.5,
  );

  const dishZ = -((bayCount - 1) * bayPitch) * 0.5 + bayPitch;
  const dish = makeCylinderMesh(0.22, 0.24, 0.09, materials.carved, 20);
  dish.position.set(windowX - 0.18, 1.08, dishZ);
  group.add(dish);
  const dishWell = makeCylinderMesh(0.13, 0.14, 0.045, materials.dark, 16);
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
    kitDrawCalls: run.drawCalls,
    setGroundY: (groundY) => {
      origin.y = groundY + GALLERY_BENCHMARK.floorLocalY;
      group.position.y = origin.y;
      lookTarget.y = origin.y + 1.7;
      detailTarget.y = origin.y + 1.85;
      windowCenter.y = origin.y + 1.85;
      updateDiscard(groundY);
    },
    dispose: () => {
      run.dispose();
      group.traverse((object: Object3D) => {
        const mesh = object as Mesh;
        if (mesh.isMesh && mesh.geometry) {
          mesh.geometry.dispose();
        }
      });
      if (ownsMaterials) {
        materials.dispose();
      }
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

export { GALLERY_BAY };
