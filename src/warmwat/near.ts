import { landmarkScenePosition } from "../geo/coordinates";
import type { WatHost } from "./host";

const SANCTUARY = landmarkScenePosition("centralSanctuary");
/** Park Atlas sits ~12 km up; Overview and Moat & Complex stay inside this band. */
const FAR_ALTITUDE_M = 1800;
const FAR_DISTANCE_M = 3500;

export function cameraNearAngkor(host: WatHost): boolean {
  const camera = host.camera.position;
  if (camera.y - host.groundY > FAR_ALTITUDE_M) return false;
  const dx = camera.x - SANCTUARY.x;
  const dz = camera.z - SANCTUARY.z;
  return dx * dx + dz * dz <= FAR_DISTANCE_M * FAR_DISTANCE_M;
}
