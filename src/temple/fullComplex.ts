import {
  BoxGeometry,
  Group,
  Mesh,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import { landmarkScenePosition } from "../geo/coordinates";
import {
  BAKAN_GALLERY,
  CRUCIFORM_TERRACE,
  EAST_GOPURA,
  MIDDLE_GALLERY,
  NORTH_GOPURA,
  NORTH_INNER_LIBRARY,
  NORTH_LIBRARY,
  OUTER_GALLERY,
  PREAH_POAN,
  SOUTH_GOPURA,
  SOUTH_INNER_LIBRARY,
  SOUTH_LIBRARY,
  WEST_GOPURA,
  WESTERN_CAUSEWAY,
  type Wgs84Ring,
} from "../geo/footprints";
import { createPrasatTower } from "../kit/prasatTower";
import {
  createGalleryBayPrototype,
  disposeGalleryBayPrototype,
  GALLERY_BAY,
} from "../kit/galleryBay";
import {
  createInstancedMesh,
  stampAlongPolyline,
  stampGopuraPortals,
  stampLionPlinths,
  stampNagaBalustrade,
  stampNagaTerminals,
  type InstancedKitRun,
  type StampPose,
} from "../kit/instancedKit";
import type { KitMaterials } from "../kit/materials";
import { NAGA_SEGMENT_LENGTH_M } from "../kit/nagaBalustrade";
import { assignMeterUvs } from "../kit/geometry";
import {
  extrudePolygon,
  extrudeRing,
  polygonCentroid,
  ringToScene,
} from "../reconstruction/footprintGeometry";
import {
  bakanEnclosureFrame,
  benchmarkSkipBand,
  cruciformBasinCenters,
  cruciformGalleryPoses,
  enclosureCornerPoses,
  enclosureGalleryPoses,
  enclosureGopuraPoses,
  secondEnclosureFrame,
  thirdEnclosureFrame,
} from "./layout";
import { disposeObjectGeometries, mergeObjectByMaterial } from "./merge";
import {
  createCornerPavilionPrototype,
  createLibraryPrototype,
  disposeCornerPavilionPrototype,
  disposeLibraryPrototype,
} from "./prototypes";

export interface FullTempleComplex {
  group: Group;
  drawCalls: number;
  setGroundY: (groundY: number) => void;
  dispose: () => void;
}

const UP = new Vector3(0, 1, 0);

function addMesh(
  group: Group,
  geometry: BufferGeometry,
  material: Material,
  name: string,
): Mesh {
  assignMeterUvs(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;
  group.add(mesh);
  return mesh;
}

function extrudedPaving(
  polygon: Parameters<typeof extrudePolygon>[0],
  height: number,
  material: Material,
  y: number,
  name: string,
): Mesh {
  const geometry = extrudePolygon(polygon, height);
  const mesh = addMesh(new Group(), geometry, material, name);
  mesh.position.y = y;
  return mesh;
}

function stampPrototype(
  group: Group,
  parts: Array<{ geometry: BufferGeometry; material: Material; name: string }>,
  poses: StampPose[],
): number {
  if (poses.length === 0) return 0;
  let calls = 0;
  for (const part of parts) {
    group.add(createInstancedMesh(part.geometry, part.material, poses, part.name));
    calls += 1;
  }
  return calls;
}

function windowPosesFrom(
  poses: StampPose[],
  localX: number,
  localZ = 0,
  extraYaw = 0,
): StampPose[] {
  return poses.map((pose) => {
    const offset = new Vector3(localX, 0, localZ).applyAxisAngle(UP, pose.yaw);
    return {
      position: pose.position.clone().add(offset),
      yaw: pose.yaw + extraYaw,
    };
  });
}

function transformLocalPose(
  parent: StampPose,
  localX: number,
  localZ: number,
  localYaw: number,
): StampPose {
  const offset = new Vector3(localX, 0, localZ).applyAxisAngle(UP, parent.yaw);
  return {
    position: parent.position.clone().add(offset),
    yaw: parent.yaw + localYaw,
  };
}

function addBakanTerrace(group: Group, materials: KitMaterials): void {
  const center = polygonCentroid(ringToScene(BAKAN_GALLERY.outer));
  const courses = 5;
  const height = 23;
  for (let i = 0; i < courses; i += 1) {
    const t = i / courses;
    const geometry = extrudePolygon(BAKAN_GALLERY, height / courses - 0.04);
    assignMeterUvs(geometry);
    const mesh = new Mesh(
      geometry,
      i % 2 === 0 ? materials.ashlar : materials.carved,
    );
    const scale = 1 - t * 0.028;
    mesh.scale.set(scale, 1, scale);
    mesh.position.set(
      center.x * (1 - scale),
      (height / courses) * i,
      center.z * (1 - scale),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `bakan-course-${i}`;
    group.add(mesh);
  }

  const terrace = extrudePolygon(
    { ...BAKAN_GALLERY, holes: undefined },
    0.42,
  );
  const terraceMesh = addMesh(group, terrace, materials.flagstone, "bakan-terrace");
  terraceMesh.position.y = height + 0.04;
}

function addAxialStairs(group: Group, materials: KitMaterials): void {
  const center = polygonCentroid(ringToScene(BAKAN_GALLERY.outer));
  const outer = ringToScene(BAKAN_GALLERY.outer);
  const maxX = Math.max(...outer.map((p) => p.x));
  const minX = Math.min(...outer.map((p) => p.x));
  const maxZ = Math.max(...outer.map((p) => p.z));
  const minZ = Math.min(...outer.map((p) => p.z));
  const rise = 23;
  const steps = 34;
  const run = 16.5;
  const flights: Array<{
    origin: Vector3;
    dir: Vector3;
    width: number;
    alongX: boolean;
  }> = [
    {
      origin: new Vector3(maxX + run, 0, center.z),
      dir: new Vector3(-1, 0, 0),
      width: 8.4,
      alongX: true,
    },
    {
      origin: new Vector3(minX - run, 0, center.z),
      dir: new Vector3(1, 0, 0),
      width: 8.4,
      alongX: true,
    },
    {
      origin: new Vector3(center.x, 0, maxZ + run),
      dir: new Vector3(0, 0, -1),
      width: 8.4,
      alongX: false,
    },
    {
      origin: new Vector3(center.x, 0, minZ - run),
      dir: new Vector3(0, 0, 1),
      width: 8.4,
      alongX: false,
    },
  ];

  const stairGroup = new Group();
  for (const flight of flights) {
    for (let i = 0; i < steps; i += 1) {
      const t = (i + 0.5) / steps;
      const y = rise * ((i + 1) / steps);
      const geometry = flight.alongX
        ? new BoxGeometry(run / steps + 0.06, 0.42, flight.width)
        : new BoxGeometry(flight.width, 0.42, run / steps + 0.06);
      const mesh = new Mesh(geometry, materials.ashlar);
      mesh.position.copy(flight.origin).addScaledVector(flight.dir, t * run);
      mesh.position.y = y - 0.21;
      stairGroup.add(mesh);
      const stepRise = rise / steps;
      const riser = flight.alongX
        ? new BoxGeometry(0.16, stepRise, flight.width)
        : new BoxGeometry(flight.width, stepRise, 0.16);
      const riserMesh = new Mesh(riser, materials.carved);
      riserMesh.position.copy(flight.origin).addScaledVector(flight.dir, t * run);
      riserMesh.position.y = y - stepRise * 0.5;
      stairGroup.add(riserMesh);
    }
    const railOffset = flight.width * 0.5 + 0.28;
    for (const side of [-1, 1]) {
      const rail = flight.alongX
        ? new BoxGeometry(run, 1.15, 0.32)
        : new BoxGeometry(0.32, 1.15, run);
      const mesh = new Mesh(rail, materials.carved);
      mesh.position.copy(flight.origin).addScaledVector(flight.dir, run * 0.5);
      if (flight.alongX) mesh.position.z += side * railOffset;
      else mesh.position.x += side * railOffset;
      mesh.position.y = rise * 0.52;
      mesh.rotation.z = flight.alongX ? Math.atan2(rise, run) * (flight.dir.x < 0 ? 1 : -1) : 0;
      mesh.rotation.x = flight.alongX ? 0 : Math.atan2(rise, run) * (flight.dir.z < 0 ? -1 : 1);
      stairGroup.add(mesh);
    }
  }
  const merged = mergeObjectByMaterial(stairGroup, "bakan-stairs");
  disposeObjectGeometries(stairGroup);
  group.add(merged);
}

function addWestGopura(group: Group, materials: KitMaterials): Group {
  const gopura = new Group();
  gopura.name = "outer-west-gopura";
  const body = extrudePolygon(WEST_GOPURA, 1.55);
  const bodyMesh = addMesh(gopura, body, materials.ashlar, "west-gopura-plinth");
  bodyMesh.position.y = 0;

  const roof = extrudePolygon(WEST_GOPURA, 0.28);
  const roofMesh = addMesh(gopura, roof, materials.flagstone, "west-gopura-deck");
  roofMesh.position.y = 1.55;

  const center = polygonCentroid(ringToScene(WEST_GOPURA.outer));
  const towers = new Group();
  const towerOffsets = [-16.8, 0, 16.8];
  for (let i = 0; i < 3; i += 1) {
    const tower = createPrasatTower({
      name: `west-gopura-tower-${i + 1}`,
      heightM: i === 1 ? 17.6 : 13.8,
      baseHalfM: i === 1 ? 4.55 : 3.65,
      materials,
    });
    tower.position.set(center.x, 1.85, center.z + towerOffsets[i]!);
    towers.add(tower);
  }
  gopura.add(mergeObjectByMaterial(towers, "west-gopura-towers"));
  disposeObjectGeometries(towers);

  const wingPoses: StampPose[] = [];
  const wingZ0 = center.z - 78;
  const wingZ1 = center.z + 78;
  wingPoses.push(
    ...stampAlongPolyline(
      [new Vector3(center.x + 6.4, 0, wingZ0), new Vector3(center.x + 6.4, 0, center.z - 14)],
      GALLERY_BAY.pitchM,
      1.85,
    ),
    ...stampAlongPolyline(
      [new Vector3(center.x + 6.4, 0, center.z + 14), new Vector3(center.x + 6.4, 0, wingZ1)],
      GALLERY_BAY.pitchM,
      1.85,
    ),
  );
  group.add(gopura);
  gopura.userData.wingPoses = wingPoses;
  return gopura;
}

function libraryPose(
  polygon: typeof NORTH_LIBRARY,
  y: number,
  yaw: number,
): StampPose {
  const center = polygonCentroid(ringToScene(polygon.outer));
  return { position: new Vector3(center.x, y, center.z), yaw };
}

export function createFullTempleComplex(
  materials: KitMaterials,
): FullTempleComplex {
  const group = new Group();
  group.name = "full-temple-complex";
  const runs: InstancedKitRun[] = [];
  const owned: Array<{ dispose: () => void }> = [];
  let drawCalls = 0;

  const paving = new Group();
  paving.name = "sandstone-paving";
  paving.add(
    extrudedPaving(WESTERN_CAUSEWAY, 1.35, materials.flagstone, 0, "causeway-deck"),
  );
  paving.add(
    extrudedPaving(CRUCIFORM_TERRACE, 2.4, materials.flagstone, 0, "cruciform-terrace"),
  );
  paving.add(
    extrudedPaving(OUTER_GALLERY, 2.08, materials.ashlar, 0, "third-gallery-plinth"),
  );
  paving.add(
    extrudedPaving(MIDDLE_GALLERY, 2.22, materials.ashlar, 4.05, "second-gallery-plinth"),
  );
  paving.add(
    extrudedPaving(PREAH_POAN, 3.35, materials.ashlar, 0, "preah-poan-plinth"),
  );
  for (const gate of [NORTH_GOPURA, SOUTH_GOPURA, EAST_GOPURA]) {
    paving.add(extrudedPaving(gate, 2.15, materials.ashlar, 0, gate.name));
    const roof = extrudedPaving(gate, 0.32, materials.flagstone, 2.15, `${gate.name} deck`);
    paving.add(roof);
  }
  const courtyardHoles: Array<{
    ring: Wgs84Ring;
    y: number;
    name: string;
  }> = [];
  if (OUTER_GALLERY.holes?.[0]) {
    courtyardHoles.push({
      ring: OUTER_GALLERY.holes[0],
      y: 0.04,
      name: "third-courtyard",
    });
  }
  if (MIDDLE_GALLERY.holes?.[0]) {
    courtyardHoles.push({
      ring: MIDDLE_GALLERY.holes[0],
      y: 4.12,
      name: "second-courtyard",
    });
  }
  for (const courtyard of courtyardHoles) {
    const geometry = extrudeRing(courtyard.ring, 0.16);
    const mesh = addMesh(paving, geometry, materials.laterite, courtyard.name);
    mesh.position.y = courtyard.y;
  }
  const mergedPaving = mergeObjectByMaterial(paving, "sandstone-paving");
  disposeObjectGeometries(paving);
  group.add(mergedPaving);
  drawCalls += mergedPaving.children.length;

  const westGate = landmarkScenePosition("westGate");
  const terrace = polygonCentroid(ringToScene(CRUCIFORM_TERRACE.outer));
  const innerLength = Math.abs(westGate.x - terrace.x);
  const innerCauseway = addMesh(
    group,
    new BoxGeometry(innerLength, 1.15, 11.4),
    materials.flagstone,
    "inner-causeway",
  );
  innerCauseway.position.set(
    (westGate.x + terrace.x) * 0.5,
    0.58,
    (westGate.z + terrace.z) * 0.5,
  );
  drawCalls += 1;

  addBakanTerrace(group, materials);
  addAxialStairs(group, materials);
  drawCalls += 5 + 2 + 2;

  const basins = new Group();
  for (const center of cruciformBasinCenters()) {
    const basin = addMesh(
      basins,
      new BoxGeometry(9.4, 0.55, 9.4),
      materials.dark,
      "preah-poan-basin",
    );
    basin.position.set(center.x, 3.15, center.z);
    const water = addMesh(
      basins,
      new BoxGeometry(8.2, 0.08, 8.2),
      materials.dark,
      "preah-poan-basin-water",
    );
    water.position.set(center.x, 3.38, center.z);
  }
  const mergedBasins = mergeObjectByMaterial(basins, "preah-poan-basins");
  disposeObjectGeometries(basins);
  group.add(mergedBasins);
  drawCalls += mergedBasins.children.length;

  const third = thirdEnclosureFrame();
  const second = secondEnclosureFrame();
  const bakan = bakanEnclosureFrame();
  const galleryPoses = [
    ...enclosureGalleryPoses(third, [benchmarkSkipBand()]),
    ...enclosureGalleryPoses(second),
    ...enclosureGalleryPoses(bakan),
    ...cruciformGalleryPoses(3.4),
  ];

  const westGopura = addWestGopura(group, materials);
  const wingPoses = (westGopura.userData.wingPoses as StampPose[]) ?? [];
  galleryPoses.push(...wingPoses);
  drawCalls += westGopura.children.length;

  const galleryPrototype = createGalleryBayPrototype({
    balusterCount: 7,
    radialSegments: 10,
  });
  owned.push({ dispose: () => disposeGalleryBayPrototype(galleryPrototype) });
  const galleryGroup = new Group();
  galleryGroup.name = "instanced-complex-galleries";
  drawCalls += stampPrototype(
    galleryGroup,
    [
      { geometry: galleryPrototype.flagstone, material: materials.flagstone, name: "bay-flagstone" },
      { geometry: galleryPrototype.ashlar, material: materials.ashlar, name: "bay-ashlar" },
      { geometry: galleryPrototype.carved, material: materials.carved, name: "bay-carved" },
      { geometry: galleryPrototype.dark, material: materials.dark, name: "bay-dark" },
      { geometry: galleryPrototype.roof, material: materials.roof, name: "bay-roof" },
      { geometry: galleryPrototype.relief, material: materials.relief, name: "bay-relief" },
    ],
    galleryPoses,
  );
  const galleryWindows = windowPosesFrom(galleryPoses, galleryPrototype.windowX);
  drawCalls += stampPrototype(
    galleryGroup,
    [
      { geometry: galleryPrototype.window.ashlar, material: materials.ashlar, name: "window-ashlar" },
      { geometry: galleryPrototype.window.carved, material: materials.carved, name: "window-carved" },
      { geometry: galleryPrototype.window.dark, material: materials.dark, name: "window-dark" },
      { geometry: galleryPrototype.window.relief, material: materials.relief, name: "window-relief" },
    ],
    galleryWindows,
  );
  group.add(galleryGroup);

  const pavilion = createCornerPavilionPrototype();
  owned.push({ dispose: () => disposeCornerPavilionPrototype(pavilion) });
  const pavilionPoses = [
    ...enclosureCornerPoses(third),
    ...enclosureCornerPoses(second),
    ...enclosureCornerPoses(bakan),
  ];
  const pavilionGroup = new Group();
  pavilionGroup.name = "instanced-corner-pavilions";
  drawCalls += stampPrototype(
    pavilionGroup,
    [
      { geometry: pavilion.ashlar, material: materials.ashlar, name: "pavilion-ashlar" },
      { geometry: pavilion.carved, material: materials.carved, name: "pavilion-carved" },
      { geometry: pavilion.roof, material: materials.roof, name: "pavilion-roof" },
      { geometry: pavilion.dark, material: materials.dark, name: "pavilion-dark" },
      { geometry: pavilion.relief, material: materials.relief, name: "pavilion-relief" },
    ],
    pavilionPoses,
  );
  const pavilionWindows: StampPose[] = [];
  for (const pose of pavilionPoses) {
    pavilionWindows.push(
      transformLocalPose(pose, pavilion.windowOffsetM, 0, 0),
      transformLocalPose(pose, -pavilion.windowOffsetM, 0, Math.PI),
      transformLocalPose(pose, 0, pavilion.windowOffsetM, -Math.PI * 0.5),
      transformLocalPose(pose, 0, -pavilion.windowOffsetM, Math.PI * 0.5),
    );
  }
  drawCalls += stampPrototype(
    pavilionGroup,
    [
      { geometry: pavilion.window.ashlar, material: materials.ashlar, name: "pavilion-window-ashlar" },
      { geometry: pavilion.window.carved, material: materials.carved, name: "pavilion-window-carved" },
      { geometry: pavilion.window.dark, material: materials.dark, name: "pavilion-window-dark" },
      { geometry: pavilion.window.relief, material: materials.relief, name: "pavilion-window-relief" },
    ],
    pavilionWindows,
  );
  group.add(pavilionGroup);

  const gopuraPoses = [
    ...enclosureGopuraPoses(third),
    ...enclosureGopuraPoses(second),
    ...enclosureGopuraPoses(bakan),
    {
      position: new Vector3(westGate.x + 8.4, 1.85, westGate.z),
      yaw: 0,
    },
  ];
  const gopuras = stampGopuraPortals(materials, gopuraPoses);
  runs.push(gopuras);
  group.add(gopuras.group);
  drawCalls += gopuras.drawCalls;

  const outerLibrary = createLibraryPrototype(27.4, 38.5);
  const innerLibrary = createLibraryPrototype(20.1, 33.5);
  owned.push(
    { dispose: () => disposeLibraryPrototype(outerLibrary) },
    { dispose: () => disposeLibraryPrototype(innerLibrary) },
  );
  const outerLibPoses = [
    libraryPose(NORTH_LIBRARY, 0, Math.PI * 0.5),
    libraryPose(SOUTH_LIBRARY, 0, -Math.PI * 0.5),
  ];
  const innerLibPoses = [
    libraryPose(NORTH_INNER_LIBRARY, 4.2, Math.PI * 0.5),
    libraryPose(SOUTH_INNER_LIBRARY, 4.2, -Math.PI * 0.5),
  ];
  const libraryGroup = new Group();
  libraryGroup.name = "instanced-libraries";
  const stampLibrary = (
    prototype: typeof outerLibrary,
    poses: StampPose[],
    prefix: string,
  ) => {
    drawCalls += stampPrototype(
      libraryGroup,
      [
        { geometry: prototype.ashlar, material: materials.ashlar, name: `${prefix}-ashlar` },
        { geometry: prototype.carved, material: materials.carved, name: `${prefix}-carved` },
        { geometry: prototype.roof, material: materials.roof, name: `${prefix}-roof` },
        { geometry: prototype.dark, material: materials.dark, name: `${prefix}-dark` },
        { geometry: prototype.flagstone, material: materials.flagstone, name: `${prefix}-flagstone` },
        { geometry: prototype.relief, material: materials.relief, name: `${prefix}-relief` },
      ],
      poses,
    );
    const windows: StampPose[] = [];
    for (const pose of poses) {
      for (const local of prototype.windowPoses) {
        windows.push(transformLocalPose(pose, local.x, local.z, local.yaw));
      }
    }
    drawCalls += stampPrototype(
      libraryGroup,
      [
        { geometry: prototype.window.ashlar, material: materials.ashlar, name: `${prefix}-win-ashlar` },
        { geometry: prototype.window.carved, material: materials.carved, name: `${prefix}-win-carved` },
        { geometry: prototype.window.dark, material: materials.dark, name: `${prefix}-win-dark` },
        { geometry: prototype.window.relief, material: materials.relief, name: `${prefix}-win-relief` },
      ],
      windows,
    );
  };
  stampLibrary(outerLibrary, outerLibPoses, "outer-library");
  stampLibrary(innerLibrary, innerLibPoses, "inner-library");
  group.add(libraryGroup);

  const causeway = landmarkScenePosition("westernCauseway");
  const railHalf = 5.65;
  const outerWest = 810.5;
  const outerEast = 586.2;
  const innerWest = westGate.x - 18;
  const innerEast = terrace.x + 8;
  const nagaPoses = [
    ...stampAlongPolyline(
      [
        new Vector3(outerWest, 0, causeway.z + railHalf),
        new Vector3(outerEast, 0, causeway.z + railHalf),
      ],
      NAGA_SEGMENT_LENGTH_M,
      1.35,
    ),
    ...stampAlongPolyline(
      [
        new Vector3(outerWest, 0, causeway.z - railHalf),
        new Vector3(outerEast, 0, causeway.z - railHalf),
      ],
      NAGA_SEGMENT_LENGTH_M,
      1.35,
    ),
    ...stampAlongPolyline(
      [
        new Vector3(innerWest, 0, terrace.z + 5.4),
        new Vector3(innerEast, 0, terrace.z + 5.4),
      ],
      NAGA_SEGMENT_LENGTH_M,
      1.15,
    ),
    ...stampAlongPolyline(
      [
        new Vector3(innerWest, 0, terrace.z - 5.4),
        new Vector3(innerEast, 0, terrace.z - 5.4),
      ],
      NAGA_SEGMENT_LENGTH_M,
      1.15,
    ),
  ];
  const naga = stampNagaBalustrade(materials, nagaPoses);
  runs.push(naga);
  group.add(naga.group);
  drawCalls += naga.drawCalls;

  const terminals = stampNagaTerminals(materials, [
    { position: new Vector3(outerWest, 1.35, causeway.z + railHalf), yaw: Math.PI * 0.5 },
    { position: new Vector3(outerWest, 1.35, causeway.z - railHalf), yaw: Math.PI * 0.5 },
    { position: new Vector3(outerEast, 1.35, causeway.z + railHalf), yaw: -Math.PI * 0.5 },
    { position: new Vector3(outerEast, 1.35, causeway.z - railHalf), yaw: -Math.PI * 0.5 },
    { position: new Vector3(innerWest, 1.15, terrace.z + 5.4), yaw: Math.PI * 0.5 },
    { position: new Vector3(innerWest, 1.15, terrace.z - 5.4), yaw: Math.PI * 0.5 },
    { position: new Vector3(innerEast, 1.15, terrace.z + 5.4), yaw: -Math.PI * 0.5 },
    { position: new Vector3(innerEast, 1.15, terrace.z - 5.4), yaw: -Math.PI * 0.5 },
  ]);
  runs.push(terminals);
  group.add(terminals.group);
  drawCalls += terminals.drawCalls;

  const lionPoses: StampPose[] = [];
  for (let x = outerWest - 18; x > outerEast + 12; x -= 36) {
    lionPoses.push(
      { position: new Vector3(x, 1.35, causeway.z + 3.55), yaw: Math.PI * 0.5 },
      { position: new Vector3(x, 1.35, causeway.z - 3.55), yaw: Math.PI * 0.5 },
    );
  }
  for (let x = innerWest - 16; x > innerEast + 10; x -= 42) {
    lionPoses.push(
      { position: new Vector3(x, 1.15, terrace.z + 3.4), yaw: Math.PI * 0.5 },
      { position: new Vector3(x, 1.15, terrace.z - 3.4), yaw: Math.PI * 0.5 },
    );
  }
  const lions = stampLionPlinths(materials, lionPoses);
  runs.push(lions);
  group.add(lions.group);
  drawCalls += lions.drawCalls;

  const applyHeights = (groundY: number) => {
    group.position.y = groundY;
  };
  applyHeights(24);

  return {
    group,
    drawCalls,
    setGroundY: applyHeights,
    dispose: () => {
      for (const run of runs) run.dispose();
      for (const item of owned) item.dispose();
      disposeObjectGeometries(group);
    },
  };
}

export function countVisibleMeshes(root: Group): number {
  let count = 0;
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh && object.visible) count += 1;
  });
  return count;
}
