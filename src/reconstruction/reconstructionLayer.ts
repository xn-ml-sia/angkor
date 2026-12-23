import {
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Raycaster,
  ShapeGeometry,
  Vector3,
  type Plane,
} from "three";
import { landmarkScenePosition } from "../geo/coordinates";
import {
  NORTH_REFLECTION_POND,
  SITE_OUTLINE,
  SOUTH_REFLECTION_POND,
  WESTERN_CAUSEWAY,
} from "../geo/footprints";
import { ringToScene, shapeFromRing } from "./footprintGeometry";
import { createKitMaterials } from "../kit/materials";
import {
  createGalleryBenchmark,
  type GalleryBenchmark,
} from "./galleryBenchmark";
import { createReflectionWater, type ReflectionWater } from "./reflectionWater";
import { createTempleMassing, type TempleMassing } from "./templeMassing";
import {
  createFullTempleComplex,
  type FullTempleComplex,
} from "../temple/fullComplex";
import {
  applyTempleCoreClipping,
  createTempleCoreClipPlanes,
} from "../temple/terrainClip";

export type ReconstructionLayerMode = "hybrid" | "tiles" | "silhouette";

export interface ReconstructionLayer {
  group: Group;
  water: ReflectionWater;
  massing: TempleMassing;
  gallery: GalleryBenchmark;
  temple: FullTempleComplex;
  groundY: number;
  waterY: number;
  snapped: boolean;
  update: (time: number) => void;
  snapToTerrain: (terrainRoot: Object3D) => boolean;
  setMode: (mode: ReconstructionLayerMode, tilesRoot: Object3D) => void;
  syncTileClipping: (tilesRoot: Object3D) => void;
  getMode: () => ReconstructionLayerMode;
  dispose: () => void;
}

function sampleHeight(
  terrainRoot: Object3D,
  x: number,
  z: number,
): number | null {
  const raycaster = new Raycaster();
  terrainRoot.updateMatrixWorld(true);
  raycaster.set(new Vector3(x, 420, z), new Vector3(0, -1, 0));
  raycaster.far = 700;
  const hits = raycaster.intersectObject(terrainRoot, true);
  return hits[0]?.point.y ?? null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

export function createReconstructionLayer(): ReconstructionLayer {
  const kitMaterials = createKitMaterials();
  const massing = createTempleMassing(kitMaterials);
  const gallery = createGalleryBenchmark(kitMaterials);
  const temple = createFullTempleComplex(kitMaterials);
  const water = createReflectionWater();
  const group = new Group();
  group.name = "reconstruction-layer";

  const groundMaterial = new MeshStandardMaterial({
    color: "#6f7d58",
    roughness: 1,
    metalness: 0,
  });
  const islandGeometry = new ShapeGeometry(
    shapeFromRing(ringToScene(SITE_OUTLINE.outer), [
      ringToScene(NORTH_REFLECTION_POND.outer),
      ringToScene(SOUTH_REFLECTION_POND.outer),
    ]),
  );
  islandGeometry.rotateX(-Math.PI / 2);
  const silhouetteGround = new Mesh(islandGeometry, groundMaterial);
  silhouetteGround.receiveShadow = true;
  silhouetteGround.visible = false;
  silhouetteGround.name = "silhouette-ground";

  const causewayGroundGeometry = new ShapeGeometry(
    shapeFromRing(ringToScene(WESTERN_CAUSEWAY.outer)),
  );
  causewayGroundGeometry.rotateX(-Math.PI / 2);
  const silhouetteCauseway = new Mesh(causewayGroundGeometry, groundMaterial);
  silhouetteCauseway.receiveShadow = true;
  silhouetteCauseway.visible = false;
  silhouetteCauseway.name = "silhouette-causeway-ground";

  const silhouetteHorizon = new Mesh(new PlaneGeometry(2400, 2200), groundMaterial);
  silhouetteHorizon.rotation.x = -Math.PI / 2;
  silhouetteHorizon.receiveShadow = true;
  silhouetteHorizon.visible = false;
  silhouetteHorizon.name = "silhouette-horizon";

  group.add(
    massing.group,
    temple.group,
    gallery.group,
    water.group,
    silhouetteGround,
    silhouetteCauseway,
    silhouetteHorizon,
  );

  let mode: ReconstructionLayerMode = "hybrid";
  let groundY = 24;
  let waterY = 23.2;
  let snapped = false;
  let templeClipPlanes: Plane[] = createTempleCoreClipPlanes(groundY);

  const syncTileClipping = (tilesRoot: Object3D) => {
    applyTempleCoreClipping(
      tilesRoot,
      mode === "hybrid" ? templeClipPlanes : null,
    );
  };

  const applyHeights = () => {
    massing.group.position.y = groundY;
    temple.setGroundY(groundY);
    gallery.setGroundY(groundY);
    water.group.position.y = waterY;
    silhouetteGround.position.y = groundY - 0.08;
    silhouetteCauseway.position.y = groundY - 0.06;
    silhouetteHorizon.position.y = waterY - 0.35;
    const sanctuary = landmarkScenePosition("centralSanctuary");
    silhouetteHorizon.position.x = sanctuary.x;
    silhouetteHorizon.position.z = sanctuary.z;
  };
  applyHeights();

  return {
    group,
    water,
    massing,
    gallery,
    temple,
    get groundY() {
      return groundY;
    },
    get waterY() {
      return waterY;
    },
    get snapped() {
      return snapped;
    },
    update: (time) => {
      water.update(time);
    },
    snapToTerrain: (terrainRoot) => {
      const groundSamples = massing.samplePoints.ground
        .map((point) => sampleHeight(terrainRoot, point.x, point.z))
        .filter((value): value is number => value !== null);
      const sampledGround = median(groundSamples);
      if (sampledGround === null) {
        return false;
      }

      const causeway = landmarkScenePosition("westernCauseway");
      const waterSamples = [
        ...water.pondCenters,
        new Vector3(causeway.x, 0, causeway.z + 36),
        new Vector3(causeway.x, 0, causeway.z - 36),
        new Vector3(causeway.x + 48, 0, causeway.z + 28),
        new Vector3(causeway.x - 48, 0, causeway.z - 28),
      ]
        .map((point) => sampleHeight(terrainRoot, point.x, point.z))
        .filter(
          (value): value is number =>
            value !== null && value <= sampledGround + 1.4,
        );
      const sampledWater = median(waterSamples);

      groundY = sampledGround + 0.08;
      waterY = (sampledWater ?? sampledGround - 0.35) + 0.42;
      templeClipPlanes = createTempleCoreClipPlanes(groundY);
      applyHeights();
      snapped = true;
      return true;
    },
    setMode: (next, tilesRoot) => {
      mode = next;
      const showTiles = next !== "silhouette";
      const showReconstruction = next !== "tiles";
      tilesRoot.visible = showTiles;
      massing.group.visible = showReconstruction;
      temple.group.visible = showReconstruction;
      gallery.group.visible = showReconstruction;
      water.group.visible = showReconstruction;
      silhouetteGround.visible = next === "silhouette";
      silhouetteCauseway.visible = next === "silhouette";
      silhouetteHorizon.visible = next === "silhouette";
      syncTileClipping(tilesRoot);
    },
    syncTileClipping,
    getMode: () => mode,
    dispose: () => {
      gallery.dispose();
      temple.dispose();
      kitMaterials.dispose();
      water.dispose();
      silhouetteGround.geometry.dispose();
      silhouetteCauseway.geometry.dispose();
      silhouetteHorizon.geometry.dispose();
      groundMaterial.dispose();
    },
  };
}
