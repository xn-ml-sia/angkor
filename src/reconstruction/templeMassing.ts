import { BoxGeometry, Group, Mesh, Vector3 } from "three";
import { landmarkScenePosition, wgs84ToScene } from "../geo/coordinates";
import {
  BAKAN_GALLERY,
  CORNER_TOWER_ANCHORS,
  MIDDLE_GALLERY,
  OUTER_GALLERY,
  OUTER_WALLS,
} from "../geo/footprints";
import { createPrasatTower } from "../kit/prasatTower";
import type { KitMaterials } from "../kit/materials";
import { mergeObjectByMaterial, disposeObjectGeometries } from "../temple/merge";
import { PUBLISHED_DIMENSIONS } from "./publishedDimensions";
import {
  polygonCentroid,
  polylineToScene,
  ringToScene,
  wallBoxesFromPolyline,
} from "./footprintGeometry";

export interface TempleMassing {
  group: Group;
  towers: Group;
  samplePoints: {
    ground: Vector3[];
    bakan: Vector3;
    outerGallery: Vector3;
    middleGallery: Vector3;
  };
}

export function createTempleMassing(kitMaterials: KitMaterials): TempleMassing {
  const group = new Group();
  group.name = "temple-massing";

  const wallHeight = PUBLISHED_DIMENSIONS.outerWallHeightM.value;
  const wallRoot = new Group();
  for (const wall of OUTER_WALLS) {
    const boxes = wallBoxesFromPolyline(
      polylineToScene(wall),
      3.2,
      wallHeight,
    );
    for (const box of boxes) {
      const mesh = new Mesh(
        new BoxGeometry(box.thickness, box.height, box.length),
        kitMaterials.laterite,
      );
      mesh.position.copy(box.position);
      mesh.rotation.y = box.yaw;
      wallRoot.add(mesh);
    }
  }
  const walls = mergeObjectByMaterial(wallRoot, "outer-laterite-walls");
  disposeObjectGeometries(wallRoot);
  group.add(walls);

  const bakanH = PUBLISHED_DIMENSIONS.osmGalleryHeightsM.inner;
  const centralTowerHeight =
    PUBLISHED_DIMENSIONS.centralTowerHeightM.value - bakanH;
  const cornerTowerHeight =
    PUBLISHED_DIMENSIONS.cornerTowerHeightM.value - bakanH;

  const towers = new Group();
  towers.name = "quincunx-towers";
  const sanctuary = landmarkScenePosition("centralSanctuary");
  const towerRoot = new Group();
  const central = createPrasatTower({
    name: "central-prasat",
    heightM: centralTowerHeight,
    baseHalfM: 8.1,
    materials: kitMaterials,
  });
  central.position.set(sanctuary.x, bakanH, sanctuary.z);
  towerRoot.add(central);

  const cornerHalf = 6.35;
  for (const [name, anchor] of Object.entries(CORNER_TOWER_ANCHORS)) {
    const position = wgs84ToScene(anchor);
    const tower = createPrasatTower({
      name: `${name}-prasat`,
      heightM: cornerTowerHeight,
      baseHalfM: cornerHalf,
      materials: kitMaterials,
    });
    tower.position.set(position.x, bakanH, position.z);
    towerRoot.add(tower);
  }
  const mergedTowers = mergeObjectByMaterial(towerRoot, "merged-prasat-towers");
  disposeObjectGeometries(towerRoot);
  towers.add(mergedTowers);
  group.add(towers);

  const westGate = landmarkScenePosition("westGate");
  const outerGalleryCenter = polygonCentroid(ringToScene(OUTER_GALLERY.outer));
  const middleGalleryCenter = polygonCentroid(ringToScene(MIDDLE_GALLERY.outer));
  const bakanCenter = polygonCentroid(ringToScene(BAKAN_GALLERY.outer));

  return {
    group,
    towers,
    samplePoints: {
      ground: [
        landmarkScenePosition("westernCauseway"),
        westGate.clone(),
        new Vector3(bakanCenter.x + 40, 0, bakanCenter.z + 55),
        new Vector3(outerGalleryCenter.x + 80, 0, outerGalleryCenter.z),
      ],
      bakan: bakanCenter,
      outerGallery: outerGalleryCenter,
      middleGallery: middleGalleryCenter,
    },
  };
}
