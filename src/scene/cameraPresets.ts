import { Vector3 } from "three";
import { landmarkScenePosition, moatSceneBounds } from "../geo/coordinates";
import { NORTH_REFLECTION_POND } from "../geo/footprints";
import { ringToScene } from "../reconstruction/footprintGeometry";

export type CameraPresetId =
  | "overview"
  | "moat-complex"
  | "central-sanctuary"
  | "western-causeway"
  | "reflection-pond"
  | "living-courtyard";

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
const moat = moatSceneBounds();
const northPond = ringToScene(NORTH_REFLECTION_POND.outer);
const pondCenter = northPond
  .reduce((sum, point) => sum.add(point), new Vector3())
  .multiplyScalar(1 / northPond.length);
const pondWest = Math.max(...northPond.map((point) => point.x));

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  overview: {
    id: "overview",
    label: "Overview",
    position: new Vector3(sanctuary.x + 420, 380, sanctuary.z + 520),
    target: new Vector3(sanctuary.x, 28, sanctuary.z),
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
    position: new Vector3(causeway.x + 48, 14, causeway.z + 3),
    target: new Vector3(sanctuary.x, 32, sanctuary.z),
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
    position: new Vector3(courtyard.x + 7.4, 27.6, courtyard.z + 8.8),
    target: new Vector3(courtyard.x, 25.1, courtyard.z),
  },
};

export const CAMERA_PRESET_LIST = Object.values(CAMERA_PRESETS);

export function syncPresetElevations(groundY: number, waterY: number): void {
  CAMERA_PRESETS.overview.position.y = groundY + 380;
  CAMERA_PRESETS.overview.target.y = groundY + 28;
  CAMERA_PRESETS["moat-complex"].target.y = groundY + 24;
  CAMERA_PRESETS["central-sanctuary"].position.y = groundY + 58;
  CAMERA_PRESETS["central-sanctuary"].target.y = groundY + 32;
  CAMERA_PRESETS["western-causeway"].position.y = groundY + 12;
  CAMERA_PRESETS["western-causeway"].target.y = groundY + 32;
  CAMERA_PRESETS["reflection-pond"].position.y = waterY + 4.2;
  CAMERA_PRESETS["reflection-pond"].target.y = groundY + 18;
}
