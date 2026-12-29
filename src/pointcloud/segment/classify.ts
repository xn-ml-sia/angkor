import type * as THREE from "three";
import { pointInRing } from "../../lowpoly/regions";
import {
  BAKAN_GALLERY,
  CRUCIFORM_TERRACE,
  EAST_GOPURA,
  MIDDLE_GALLERY,
  NORTH_GOPURA,
  OUTER_GALLERY,
  PREAH_POAN,
  SOUTH_GOPURA,
  WEST_GOPURA,
  WESTERN_CAUSEWAY,
} from "../../geo/footprints";
import { ringToScene } from "../../reconstruction/footprintGeometry";
import type { Segment } from "../contract";

const SKIP_NAMES = [
  "sky-dome",
  "warmwat-sky",
  "warmwat-painted-clouds",
  "warmwat-rainbow",
  "warmwat-stars",
  "warmwat-sky-wash",
  "weather-stars",
  "weather-lightning",
  "weather-rain",
  "temple-pins",
  "warmwat-people",
  "warmwat-boats",
  "warmwat-naga",
  "naga-splash",
  "swift-flock",
  "bakan-swifts",
  "living-courtyard",
  "living-grass",
  "warmwat-lanterns",
  "weather-lanterns",
  "warmwat-sky-water-lanterns",
  "warmwat-lantern-glows",
  "warmwat-lamp-posts",
  "warmwat-lamp-heads",
  "warmwat-rail-lamp-posts",
  "warmwat-rail-lamp-heads",
  "warmwat-lamp-glows",
  "gallery-atmosphere",
  "lotus-ripples",
  "film-crown-ripple",
];

const TOWER_NAMES = [
  "quincunx-towers",
  "central-prasat",
  "northwest-prasat",
  "northeast-prasat",
  "southwest-prasat",
  "southeast-prasat",
];

const GALLERY_NAMES = [
  "instanced-complex-galleries",
  "instanced-corner-pavilions",
  "instanced-libraries",
  "instanced-gopura-portals",
  "instanced-gallery-bays",
  "instanced-baluster-windows",
  "baluster-gallery-benchmark",
  "outer-laterite-walls",
  "outer-west-gopura",
  "west-gopura-towers",
  "west-gopura-plinth",
  "west-gopura-deck",
  "bay-flagstone",
  "bay-ashlar",
  "bay-carved",
  "bay-dark",
  "bay-roof",
  "bay-relief",
  "window-ashlar",
  "window-carved",
  "window-dark",
  "window-relief",
  "gopura-portal",
  "gallery-bay",
  "baluster-window",
];

const TERRACE_NAMES = [
  "bakan-terrace",
  "bakan-stairs",
  "cruciform-terrace",
  "sandstone-paving",
  "third-gallery-plinth",
  "second-gallery-plinth",
  "preah-poan-plinth",
  "preah-poan-basins",
];

const CAUSEWAY_NAMES = [
  "causeway-deck",
  "inner-causeway",
  "instanced-naga-balustrade",
  "instanced-naga-terminals",
  "instanced-lion-plinths",
  "naga-balustrade-segment",
  "naga-terminal",
  "lion-plinth",
];

const WATER_NAMES = [
  "reflection-water",
  "north-reflection-pond",
  "south-reflection-pond",
  "western-moat-reflection",
  "moat-water",
  "park-water",
  "west-baray",
  "east-baray",
  "jayatataka",
  "srah-srang",
  "siem-reap-river",
  "warmwat-water",
  "preah-poan-basin-water",
];

const FOLIAGE_NAMES = [
  "lowpoly-foliage",
  "lowpoly-lotus",
  "park-canopy",
  "palm-trunks",
  "palm-crowns",
  "jungle-trunks",
  "jungle-canopy-a",
  "jungle-canopy-b",
  "grass-clusters",
  "lotus-pads",
  "lotus-blossoms",
];

const TERRAIN_NAMES = [
  "lowpoly-terrain",
  "park-terrain",
  "park-hills",
  "park-landscape",
  "angkor-tiles-host",
  "phnom-bakheng",
  "phnom-krom",
  "phnom-bok",
];

const TEMPLE_NAMES = [
  "park-temples",
  "angkor-thom-walls",
];

const SKIP_SET = new Set(SKIP_NAMES);
const TOWER_SET = new Set(TOWER_NAMES);
const GALLERY_SET = new Set(GALLERY_NAMES);
const TERRACE_SET = new Set(TERRACE_NAMES);
const CAUSEWAY_SET = new Set(CAUSEWAY_NAMES);
const WATER_SET = new Set(WATER_NAMES);
const FOLIAGE_SET = new Set(FOLIAGE_NAMES);
const TERRAIN_SET = new Set(TERRAIN_NAMES);
const TEMPLE_SET = new Set(TEMPLE_NAMES);

const CAUSEWAY_RING = ringToScene(WESTERN_CAUSEWAY.outer);
const TERRACE_RING = ringToScene(CRUCIFORM_TERRACE.outer);
const BAKAN_RING = ringToScene(BAKAN_GALLERY.outer);
const PREAH_POAN_RING = ringToScene(PREAH_POAN.outer);
const GALLERY_RINGS = [
  ringToScene(OUTER_GALLERY.outer),
  ringToScene(MIDDLE_GALLERY.outer),
  ringToScene(WEST_GOPURA.outer),
  ringToScene(NORTH_GOPURA.outer),
  ringToScene(SOUTH_GOPURA.outer),
  ringToScene(EAST_GOPURA.outer),
];

function ancestry(object: THREE.Object3D): THREE.Object3D[] {
  const chain: THREE.Object3D[] = [];
  let current: THREE.Object3D | null = object;
  while (current) {
    chain.push(current);
    current = current.parent;
  }
  return chain;
}

function namesOf(object: THREE.Object3D): string[] {
  return ancestry(object)
    .map((node) => node.name)
    .filter((name) => name.length > 0);
}

function hasSkipAncestor(object: THREE.Object3D): boolean {
  for (const node of ancestry(object)) {
    if (!node.visible) return true;
    const type = node.type;
    if (
      type === "Light" ||
      type === "AmbientLight" ||
      type === "DirectionalLight" ||
      type === "PointLight" ||
      type === "SpotLight" ||
      type === "HemisphereLight" ||
      type === "Camera" ||
      type === "PerspectiveCamera" ||
      type === "OrthographicCamera" ||
      type.endsWith("Helper") ||
      type === "Sprite" ||
      type === "Points" ||
      type === "Line" ||
      type === "LineSegments" ||
      type === "LineLoop"
    ) {
      return true;
    }
    const name = node.name;
    if (!name) continue;
    if (SKIP_SET.has(name)) return true;
    if (name.startsWith("warmwat-people")) return true;
    if (name.startsWith("warmwat-boat")) return true;
    if (name.startsWith("warmwat-lamp")) return true;
    if (name.startsWith("warmwat-sky")) return true;
    if (name.startsWith("weather-")) return true;
    if (name.includes("lantern")) return true;
  }
  return false;
}

function matchName(name: string): Segment | null {
  if (TOWER_SET.has(name) || name.endsWith("-prasat") || name.includes("-prasat-")) {
    if (name.startsWith("west-gopura")) return "gallery";
    return "tower";
  }
  if (name.startsWith("bakan-course-")) return "terrace";
  if (name.startsWith("west-gopura-tower-")) return "gallery";
  if (CAUSEWAY_SET.has(name) || name.includes("causeway") || name.startsWith("naga-") || name.startsWith("lion-")) {
    if (name.includes("naga-creature") || name.includes("warmwat-naga") || name === "naga-body" || name === "naga-hood" || name === "naga-crown") {
      return null;
    }
    return "causeway";
  }
  if (WATER_SET.has(name) || name.includes("moat") || name.includes("baray") || name.includes("pond") || name.includes("water") || name.includes("river")) {
    return "water";
  }
  if (GALLERY_SET.has(name) || name.includes("gallery") || name.includes("gopura") || name.includes("library") || name.includes("pavilion") || name.startsWith("bay-") || name.startsWith("window-")) {
    return "gallery";
  }
  if (TERRACE_SET.has(name) || name.includes("terrace") || name.includes("plinth") || name.includes("basin")) {
    return "terrace";
  }
  if (FOLIAGE_SET.has(name) || name.includes("foliage") || name.includes("canopy") || name.includes("lotus") || name.includes("palm") || name.includes("jungle") || name.includes("grass")) {
    return "foliage";
  }
  if (TEMPLE_SET.has(name) || name.startsWith("thom-") || name.endsWith("-stone") || name.endsWith("-roof") || name.endsWith("-accent")) {
    if (name.startsWith("thom-moat")) return "water";
    return "temple";
  }
  if (TERRAIN_SET.has(name) || name.startsWith("phnom-") || name.includes("terrain")) {
    return "terrain";
  }
  if (name === "North Gate / Kuk Ta Loek" || name === "South Gate / Kuk Ta Pech" || name === "East Gate") {
    return "gallery";
  }
  if (name.endsWith(" roof") && (name.includes("Gate") || name.includes("Kuk Ta"))) {
    return "gallery";
  }
  return null;
}

/** True when the object is sky, a helper, or animated life/light owned by the motion lane. */
export function isSkippedObject(object: THREE.Object3D): boolean {
  return hasSkipAncestor(object);
}

/**
 * Split the merged sandstone-paving mesh by OSM footprints so the causeway,
 * terraces, and gallery plinths keep separate colours.
 */
export function classifyPavingPoint(x: number, z: number): Segment {
  if (pointInRing(x, z, CAUSEWAY_RING)) return "causeway";
  if (pointInRing(x, z, TERRACE_RING) || pointInRing(x, z, BAKAN_RING) || pointInRing(x, z, PREAH_POAN_RING)) {
    return "terrace";
  }
  for (const ring of GALLERY_RINGS) {
    if (pointInRing(x, z, ring)) return "gallery";
  }
  return "terrace";
}

export function isMergedPaving(object: THREE.Object3D): boolean {
  return namesOf(object).includes("sandstone-paving");
}

export function classify(object: THREE.Object3D): Segment | null {
  if (hasSkipAncestor(object)) return null;
  for (const name of namesOf(object)) {
    const segment = matchName(name);
    if (segment) return segment;
  }
  return null;
}

export function objectPath(object: THREE.Object3D): string {
  return ancestry(object)
    .map((node) => node.name || node.type)
    .reverse()
    .join("/");
}
