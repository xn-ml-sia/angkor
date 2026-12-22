import { Vector3 } from "three";
import { landmarkScenePosition, moatSceneBounds } from "../geo/coordinates";

export type CameraPresetId =
  | "overview"
  | "moat-complex"
  | "central-sanctuary"
  | "western-causeway"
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

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  overview: {
    id: "overview",
    label: "Overview",
    position: new Vector3(sanctuary.x + 80, 1450, sanctuary.z + 1750),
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
    position: new Vector3(sanctuary.x + 95, 168, sanctuary.z + 145),
    target: new Vector3(sanctuary.x, 52, sanctuary.z),
  },
  "western-causeway": {
    id: "western-causeway",
    label: "Western Causeway",
    position: new Vector3(causeway.x + 210, 72, causeway.z + 95),
    target: new Vector3(causeway.x - 40, 22, causeway.z),
  },
  "living-courtyard": {
    id: "living-courtyard",
    label: "Living Courtyard",
    position: new Vector3(courtyard.x + 7.4, 27.6, courtyard.z + 8.8),
    target: new Vector3(courtyard.x, 25.1, courtyard.z),
  },
};

export const CAMERA_PRESET_LIST = Object.values(CAMERA_PRESETS);
