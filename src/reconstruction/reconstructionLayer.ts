import {
  Group,
  Object3D,
  Raycaster,
  Vector3,
} from "three";
import { landmarkScenePosition } from "../geo/coordinates";
import { BAKED_ELEVATION } from "../geo/elevation";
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

export type ReconstructionLayerMode = "lowpoly" | "hybrid" | "tiles";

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
  applyElevation: (nextGround: number, nextWater: number) => void;
  snapToTerrain: (terrainRoot: Object3D) => boolean;
  setMode: (mode: ReconstructionLayerMode, tilesRoot: Object3D) => void;
  getMode: () => ReconstructionLayerMode;
  dispose: () => void;
}

function sampleHeight(
  terrainRoot: Object3D,
  x: number,
  z: number,
): number | null {
  const raycaster = new Raycaster();
  const wasVisible = terrainRoot.visible;
  terrainRoot.visible = true;
  terrainRoot.updateMatrixWorld(true);
  raycaster.set(new Vector3(x, 420, z), new Vector3(0, -1, 0));
  raycaster.far = 700;
  const hits = raycaster.intersectObject(terrainRoot, true);
  terrainRoot.visible = wasVisible;
  return hits[0]?.point.y ?? null;
}

/** Lowest hit in a 2 m cross: live tiles are a surface model, so canopy sits above bare ground. */
function sampleBareGround(
  terrainRoot: Object3D,
  x: number,
  z: number,
): number | null {
  const offsets: Array<[number, number]> = [
    [0, 0],
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];
  const hits = offsets
    .map(([dx, dz]) => sampleHeight(terrainRoot, x + dx, z + dz))
    .filter((value): value is number => value !== null);
  if (hits.length === 0) return null;
  return Math.min(...hits);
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

  group.add(massing.group, temple.group, gallery.group, water.group);

  let mode: ReconstructionLayerMode = "lowpoly";
  let groundY = BAKED_ELEVATION.groundY;
  let waterY = BAKED_ELEVATION.waterY;
  let snapped = false;

  const applyHeights = () => {
    massing.group.position.y = groundY;
    temple.setGroundY(groundY);
    gallery.setGroundY(groundY);
    water.group.position.y = waterY;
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
    applyElevation: (nextGround, nextWater) => {
      groundY = nextGround;
      waterY = nextWater;
      applyHeights();
    },
    snapToTerrain: (terrainRoot) => {
      const rawGround = massing.samplePoints.ground
        .map((point) => sampleBareGround(terrainRoot, point.x, point.z))
        .filter((value): value is number => value !== null);
      const rawMedian = median(rawGround);
      // Live tiles are a surface model: drop hits that sit on canopy or masonry
      // well above the open-lawn median.
      const groundSamples =
        rawMedian === null
          ? []
          : rawGround.filter((value) => value <= rawMedian + 2.5);
      const sampledGround = median(groundSamples.length > 0 ? groundSamples : rawGround);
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
      applyHeights();
      snapped = true;
      return true;
    },
    setMode: (next, tilesRoot) => {
      mode = next;
      const showTiles = next !== "lowpoly";
      const showReconstruction = next !== "tiles";
      tilesRoot.visible = showTiles;
      massing.group.visible = showReconstruction;
      temple.group.visible = showReconstruction;
      gallery.group.visible = showReconstruction;
      water.group.visible = showReconstruction;
    },
    getMode: () => mode,
    dispose: () => {
      gallery.dispose();
      temple.dispose();
      kitMaterials.dispose();
      water.dispose();
    },
  };
}
