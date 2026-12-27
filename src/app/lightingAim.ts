import { Vector3 } from "three";
import { aimSun, sunOffsetFromPreset } from "../atmosphere/applyAtmosphere";
import type { SkyDome } from "../atmosphere/skyDome";
import { TIME_OF_DAY, type TimeOfDayId } from "../atmosphere/timeOfDay";
import type { LivingCourtyard } from "../living/livingCourtyard";
import type { ReconstructionLayer } from "../reconstruction/reconstructionLayer";
import { CAMERA_PRESETS, type CameraPresetId } from "../scene/cameraPresets";
import {
  setGalleryFill,
  setGalleryShadowFrustum,
  setTempleFill,
  setTempleShadowFrustum,
  setTempleSunAppearance,
  type SceneLights,
} from "../scene/lighting";

export function aimActiveLights(
  preset: CameraPresetId,
  timeOfDay: TimeOfDayId,
  lights: SceneLights,
  sky: SkyDome,
  reconstruction: ReconstructionLayer,
  courtyard: LivingCourtyard,
): void {
  if (preset === "living-courtyard") {
    aimCourtyardLights(timeOfDay, lights, courtyard);
    return;
  }
  if (preset === "baluster-gallery" || preset === "baluster-detail") {
    aimGalleryLights(timeOfDay, lights, reconstruction);
    return;
  }
  aimTempleLights(timeOfDay, lights, sky, reconstruction);
}

export function aimTempleLights(
  timeOfDay: TimeOfDayId,
  lights: SceneLights,
  sky: SkyDome,
  reconstruction: ReconstructionLayer,
): void {
  const sanctuary = CAMERA_PRESETS["central-sanctuary"].target;
  const ground = reconstruction.groundY;
  const tod = TIME_OF_DAY[timeOfDay];
  setTempleSunAppearance(lights.sun);
  setTempleShadowFrustum(lights.sun);
  setTempleFill(lights);
  lights.sun.color.set(tod.sunColor);
  lights.sun.intensity = tod.sunIntensity;
  lights.courtyardBacklight.intensity = 1.05;
  aimSun(lights.sun, sanctuary.x, ground, sanctuary.z, tod, 420);
  lights.courtyardBacklight.target.position.set(sanctuary.x, ground + 20, sanctuary.z);
  lights.courtyardBacklight.position.set(sanctuary.x + 90, ground + 48, sanctuary.z - 70);
  const offset = sunOffsetFromPreset(tod, 1);
  sky.setTimeOfDay(tod, new Vector3(offset.x, offset.y, offset.z));
}

function aimGalleryLights(
  timeOfDay: TimeOfDayId,
  lights: SceneLights,
  reconstruction: ReconstructionLayer,
): void {
  const origin = reconstruction.gallery.origin;
  const tod = TIME_OF_DAY[timeOfDay];
  setGalleryShadowFrustum(lights.sun);
  setGalleryFill(lights);
  lights.sun.color.set(tod.sunColor);
  lights.sun.intensity = Math.max(2.4, tod.sunIntensity + 0.8);
  lights.sun.target.position.set(origin.x, origin.y + 1.4, origin.z);
  lights.sun.position.set(origin.x + 12.2, origin.y + 7.6, origin.z - 10.4);
  lights.courtyardBacklight.target.position.set(origin.x, origin.y + 1.6, origin.z);
  lights.courtyardBacklight.position.set(origin.x - 4, origin.y + 3.2, origin.z + 5);
  lights.sun.shadow.camera.updateProjectionMatrix();
}

function aimCourtyardLights(
  timeOfDay: TimeOfDayId,
  lights: SceneLights,
  courtyard: LivingCourtyard,
): void {
  const { origin } = courtyard;
  const tod = TIME_OF_DAY[timeOfDay];
  setTempleSunAppearance(lights.sun);
  setTempleShadowFrustum(lights.sun);
  setTempleFill(lights);
  lights.sun.color.set(tod.sunColor);
  lights.sun.intensity = tod.sunIntensity;
  lights.courtyardBacklight.intensity = 1.15;
  aimSun(lights.sun, origin.x, origin.y, origin.z, tod, 28);
  lights.courtyardBacklight.target.position.copy(origin);
  lights.courtyardBacklight.position.set(origin.x + 6, origin.y + 5.5, origin.z - 9);
}
