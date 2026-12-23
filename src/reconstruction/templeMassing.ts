import {
  BoxGeometry,
  Group,
  Mesh,
  Vector3,
} from "three";
import { landmarkScenePosition, wgs84ToScene } from "../geo/coordinates";
import {
  BAKAN_GALLERY,
  CORNER_TOWER_ANCHORS,
  CRUCIFORM_TERRACE,
  EAST_GOPURA,
  MIDDLE_GALLERY,
  NORTH_GOPURA,
  NORTH_INNER_LIBRARY,
  NORTH_LIBRARY,
  OUTER_GALLERY,
  OUTER_WALLS,
  PREAH_POAN,
  SOUTH_GOPURA,
  SOUTH_INNER_LIBRARY,
  SOUTH_LIBRARY,
  WEST_GOPURA,
  WESTERN_CAUSEWAY,
} from "../geo/footprints";
import {
  extrudePolygon,
  polygonCentroid,
  polylineToScene,
  ringToScene,
  wallBoxesFromPolyline,
} from "./footprintGeometry";
import { createPrasatTower } from "../kit/prasatTower";
import type { KitMaterials } from "../kit/materials";
import { PUBLISHED_DIMENSIONS } from "./publishedDimensions";
import type { SandstoneMaterials } from "./sandstoneMaterials";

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

function addExtruded(
  group: Group,
  geometry: Mesh["geometry"],
  material: Mesh["material"],
  y: number,
  name: string,
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;
  group.add(mesh);
  return mesh;
}

function addLibrary(
  group: Group,
  polygon: typeof NORTH_LIBRARY,
  materials: SandstoneMaterials,
  y: number,
): void {
  const body = extrudePolygon(polygon, 5.4);
  addExtruded(group, body, materials.sandstone, y, polygon.name);

  const roof = extrudePolygon(polygon, 2.1);
  const roofMesh = addExtruded(
    group,
    roof,
    materials.roof,
    y + 5.4,
    `${polygon.name} roof`,
  );
  roofMesh.scale.set(1.04, 1, 1.04);
}

function addGopuraTowers(
  group: Group,
  polygon: typeof WEST_GOPURA,
  materials: KitMaterials,
  y: number,
  count: number,
): void {
  const points = ringToScene(polygon.outer);
  const center = polygonCentroid(points);
  const zs = points.map((p) => p.z);
  const spanZ = Math.max(...zs) - Math.min(...zs);
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const tower = createPrasatTower({
      name: `${polygon.name} tower ${i + 1}`,
      heightM: i === Math.floor(count / 2) ? 18 : 14,
      baseHalfM: 4.2,
      materials,
    });
    tower.position.set(
      center.x,
      y,
      Math.min(...zs) + spanZ * (0.18 + t * 0.64),
    );
    group.add(tower);
  }
}

export function createTempleMassing(
  materials: SandstoneMaterials,
  kitMaterials: KitMaterials,
): TempleMassing {
  const group = new Group();
  group.name = "temple-massing";

  const wallHeight = PUBLISHED_DIMENSIONS.outerWallHeightM.value;
  for (const wall of OUTER_WALLS) {
    const boxes = wallBoxesFromPolyline(
      polylineToScene(wall),
      3.2,
      wallHeight,
    );
    for (const box of boxes) {
      const mesh = new Mesh(
        new BoxGeometry(box.thickness, box.height, box.length),
        materials.laterite,
      );
      mesh.position.copy(box.position);
      mesh.rotation.y = box.yaw;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  addExtruded(
    group,
    extrudePolygon(WEST_GOPURA, 11.5),
    materials.sandstone,
    0,
    WEST_GOPURA.name,
  );
  addGopuraTowers(group, WEST_GOPURA, kitMaterials, 11.5, 3);

  for (const gate of [NORTH_GOPURA, SOUTH_GOPURA, EAST_GOPURA]) {
    addExtruded(
      group,
      extrudePolygon(gate, 8.5),
      materials.sandstone,
      0,
      gate.name,
    );
  }

  addExtruded(
    group,
    extrudePolygon(WESTERN_CAUSEWAY, 1.35),
    materials.sandstoneDark,
    0,
    WESTERN_CAUSEWAY.name,
  );

  const westGate = landmarkScenePosition("westGate");
  const terrace = polygonCentroid(ringToScene(CRUCIFORM_TERRACE.outer));
  const innerLength = Math.abs(westGate.x - terrace.x);
  const innerCauseway = new Mesh(
    new BoxGeometry(innerLength, 1.15, 11.4),
    materials.sandstoneDark,
  );
  innerCauseway.position.set(
    (westGate.x + terrace.x) * 0.5,
    0.58,
    (westGate.z + terrace.z) * 0.5,
  );
  innerCauseway.castShadow = true;
  innerCauseway.receiveShadow = true;
  innerCauseway.name = "inner-causeway";
  group.add(innerCauseway);

  addLibrary(group, NORTH_LIBRARY, materials, 0);
  addLibrary(group, SOUTH_LIBRARY, materials, 0);
  addLibrary(group, NORTH_INNER_LIBRARY, materials, 4.2);
  addLibrary(group, SOUTH_INNER_LIBRARY, materials, 4.2);

  addExtruded(
    group,
    extrudePolygon(CRUCIFORM_TERRACE, 2.4),
    materials.sandstone,
    0,
    CRUCIFORM_TERRACE.name,
  );
  addExtruded(
    group,
    extrudePolygon(PREAH_POAN, 6.2),
    materials.sandstone,
    3.4,
    PREAH_POAN.name,
  );

  const outerH = PUBLISHED_DIMENSIONS.osmGalleryHeightsM.outer;
  const middleH = PUBLISHED_DIMENSIONS.osmGalleryHeightsM.middle;
  const bakanH = PUBLISHED_DIMENSIONS.osmGalleryHeightsM.inner;
  const centralTowerHeight =
    PUBLISHED_DIMENSIONS.centralTowerHeightM.value - bakanH;
  const cornerTowerHeight =
    PUBLISHED_DIMENSIONS.cornerTowerHeightM.value - bakanH;

  addExtruded(
    group,
    extrudePolygon(OUTER_GALLERY, outerH),
    materials.sandstone,
    2.2,
    OUTER_GALLERY.name,
  );
  addExtruded(
    group,
    extrudePolygon(OUTER_GALLERY, 1.6),
    materials.roof,
    2.2 + outerH,
    `${OUTER_GALLERY.name} roof`,
  );

  addExtruded(
    group,
    extrudePolygon(MIDDLE_GALLERY, middleH),
    materials.sandstone,
    6.4,
    MIDDLE_GALLERY.name,
  );
  addExtruded(
    group,
    extrudePolygon(MIDDLE_GALLERY, 1.5),
    materials.roof,
    6.4 + middleH,
    `${MIDDLE_GALLERY.name} roof`,
  );

  addExtruded(
    group,
    extrudePolygon(BAKAN_GALLERY, bakanH),
    materials.sandstoneDark,
    0,
    "bakan-platform",
  );
  addExtruded(
    group,
    extrudePolygon(
      {
        ...BAKAN_GALLERY,
        holes: undefined,
      },
      1.2,
    ),
    materials.sandstone,
    bakanH,
    "bakan-terrace",
  );

  const bakanCenter = polygonCentroid(ringToScene(BAKAN_GALLERY.outer));
  const stairMat = materials.sandstoneDark;
  const stairOffsets: Array<[number, number, number, number]> = [
    [18, 0, 7.5, 11],
    [-16, 0, 7.5, 11],
    [0, 16, 11, 7.5],
    [0, -16, 11, 7.5],
  ];
  for (const [dx, dz, sx, sz] of stairOffsets) {
    const stairs = new Mesh(new BoxGeometry(sx, bakanH, sz), stairMat);
    stairs.position.set(bakanCenter.x + dx, bakanH * 0.5, bakanCenter.z + dz);
    stairs.castShadow = true;
    stairs.receiveShadow = true;
    group.add(stairs);
  }

  const towers = new Group();
  towers.name = "quincunx-towers";
  const sanctuary = landmarkScenePosition("centralSanctuary");
  const central = createPrasatTower({
    name: "central-prasat",
      heightM: centralTowerHeight,
    baseHalfM: 8.1,
    materials: kitMaterials,
  });
  central.position.set(sanctuary.x, bakanH, sanctuary.z);
  towers.add(central);

  const cornerHalf = 6.35;
  const cornerHeight = cornerTowerHeight;
  for (const [name, anchor] of Object.entries(CORNER_TOWER_ANCHORS)) {
    const position = wgs84ToScene(anchor);
    const tower = createPrasatTower({
      name: `${name}-prasat`,
      heightM: cornerHeight,
      baseHalfM: cornerHalf,
      materials: kitMaterials,
    });
    tower.position.set(position.x, bakanH, position.z);
    towers.add(tower);
  }
  group.add(towers);

  const outerGalleryCenter = polygonCentroid(ringToScene(OUTER_GALLERY.outer));
  const middleGalleryCenter = polygonCentroid(ringToScene(MIDDLE_GALLERY.outer));

  return {
    group,
    towers,
    samplePoints: {
      ground: [
        landmarkScenePosition("westernCauseway"),
        westGate.clone(),
        new Vector3(terrace.x + 40, 0, terrace.z + 55),
        new Vector3(outerGalleryCenter.x + 80, 0, outerGalleryCenter.z),
      ],
      bakan: bakanCenter,
      outerGallery: outerGalleryCenter,
      middleGallery: middleGalleryCenter,
    },
  };
}
