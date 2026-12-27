import { Vector3 } from "three";
import { landmarkScenePosition, moatSceneBounds } from "../geo/coordinates";
import { BAKED_ELEVATION, courtyardDeckY } from "../geo/elevation";
import { NORTH_REFLECTION_POND } from "../geo/footprints";
import { ringToScene } from "../reconstruction/footprintGeometry";
import { galleryBenchmarkOrigin } from "../reconstruction/galleryBenchmark";

export type CameraPresetId =
  | "park-atlas"
  | "overview"
  | "moat-complex"
  | "central-sanctuary"
  | "western-causeway"
  | "reflection-pond"
  | "living-courtyard"
  | "baluster-gallery"
  | "baluster-detail";

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: Vector3;
  target: Vector3;
}

const sanctuary = landmarkScenePosition("centralSanctuary");
const causeway = landmarkScenePosition("westernCauseway");
const westGate = landmarkScenePosition("westGate");
const courtyard = causeway.clone().lerp(westGate, 0.42);

/** Local offsets from the living-courtyard origin. Kept clear of posts and the HUD. */
export const LIVING_COURTYARD_VIEW = {
  position: new Vector3(0.55, 3.35, 4.15),
  target: new Vector3(0.25, 1.78, -2.2),
};
const moat = moatSceneBounds();
const northPond = ringToScene(NORTH_REFLECTION_POND.outer);
const pondCenter = northPond
  .reduce((sum, point) => sum.add(point), new Vector3())
  .multiplyScalar(1 / northPond.length);
const pondWest = Math.max(...northPond.map((point) => point.x));
const galleryOrigin = galleryBenchmarkOrigin();

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  "park-atlas": {
    id: "park-atlas",
    label: "Park Atlas",
    position: new Vector3(sanctuary.x + 2600, 11800, sanctuary.z - 5200),
    target: new Vector3(sanctuary.x + 2100, 40, sanctuary.z + 2400),
  },
  overview: {
    id: "overview",
    label: "Overview",
    position: new Vector3(sanctuary.x + 420, BAKED_ELEVATION.groundY + 380, sanctuary.z + 520),
    target: new Vector3(sanctuary.x, BAKED_ELEVATION.groundY + 28, sanctuary.z),
  },
  "moat-complex": {
    id: "moat-complex",
    label: "Moat & Complex",
    position: new Vector3(moat.center.x + 40, 620, moat.center.z + 980),
    target: new Vector3(sanctuary.x, 24, sanctuary.z),
  },
  "central-sanctuary": {
    id: "central-sanctuary",
    label: "Central Sanctuary",
    position: new Vector3(sanctuary.x + 96, 58, sanctuary.z + 108),
    target: new Vector3(sanctuary.x, 32, sanctuary.z),
  },
  "western-causeway": {
    id: "western-causeway",
    label: "Western Causeway",
    position: new Vector3(618.5, 7.8, causeway.z + 9.6),
    target: new Vector3(587.2, 6.6, westGate.z + 0.15),
  },
  "reflection-pond": {
    id: "reflection-pond",
    label: "Reflection Pond",
    position: new Vector3(pondWest + 8, 5.4, pondCenter.z),
    target: new Vector3(sanctuary.x, 18, sanctuary.z),
  },
  "living-courtyard": {
    id: "living-courtyard",
    label: "Living Courtyard",
    position: new Vector3(
      courtyard.x + LIVING_COURTYARD_VIEW.position.x,
      courtyardDeckY() + LIVING_COURTYARD_VIEW.position.y,
      courtyard.z + LIVING_COURTYARD_VIEW.position.z,
    ),
    target: new Vector3(
      courtyard.x + LIVING_COURTYARD_VIEW.target.x,
      courtyardDeckY() + LIVING_COURTYARD_VIEW.target.y,
      courtyard.z + LIVING_COURTYARD_VIEW.target.z,
    ),
  },
  "baluster-gallery": {
    id: "baluster-gallery",
    label: "Baluster Gallery",
    position: new Vector3(
      galleryOrigin.x - 0.12,
      galleryOrigin.y + 1.52,
      galleryOrigin.z - 4.45,
    ),
    target: new Vector3(
      galleryOrigin.x + 0.7,
      galleryOrigin.y + 2.2,
      galleryOrigin.z + 2.55,
    ),
  },
  "baluster-detail": {
    id: "baluster-detail",
    label: "Baluster Detail",
    position: new Vector3(
      galleryOrigin.x - 0.62,
      galleryOrigin.y + 1.5,
      galleryOrigin.z - 3.08,
    ),
    target: new Vector3(
      galleryOrigin.x + 1.24,
      galleryOrigin.y + 1.46,
      galleryOrigin.z - 1.55,
    ),
  },
};

export const CAMERA_PRESET_LIST = Object.values(CAMERA_PRESETS);

export function syncPresetElevations(groundY: number, waterY: number): void {
  CAMERA_PRESETS["park-atlas"].position.y = groundY + 12000;
  CAMERA_PRESETS["park-atlas"].target.y = groundY + 40;
  CAMERA_PRESETS.overview.position.y = groundY + 380;
  CAMERA_PRESETS.overview.target.y = groundY + 28;
  CAMERA_PRESETS["moat-complex"].target.y = groundY + 24;
  CAMERA_PRESETS["central-sanctuary"].position.y = groundY + 58;
  CAMERA_PRESETS["central-sanctuary"].target.y = groundY + 32;
  CAMERA_PRESETS["western-causeway"].position.y = groundY + 7.2;
  CAMERA_PRESETS["western-causeway"].target.y = groundY + 6.1;
  CAMERA_PRESETS["reflection-pond"].position.y = waterY + 4.2;
  CAMERA_PRESETS["reflection-pond"].target.y = groundY + 18;
  const galleryFloor = groundY + 2.2;
  CAMERA_PRESETS["baluster-gallery"].position.y = galleryFloor + 1.52;
  CAMERA_PRESETS["baluster-gallery"].target.y = galleryFloor + 2.2;
  CAMERA_PRESETS["baluster-detail"].position.y = galleryFloor + 1.5;
  CAMERA_PRESETS["baluster-detail"].target.y = galleryFloor + 1.46;
}
