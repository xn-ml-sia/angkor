import { Color, Fog, type DirectionalLight, type Scene } from "three";
import type { SceneLights } from "../scene/lighting";
import type { TimeOfDayPreset } from "./timeOfDay";

export function applyTimeOfDay(
  scene: Scene,
  lights: SceneLights,
  preset: TimeOfDayPreset,
): void {
  scene.background = new Color(preset.skyHorizon);
  scene.fog = new Fog(preset.fogColor, preset.fogNear, preset.fogFar);

  lights.sun.color.set(preset.sunColor);
  lights.sun.intensity = preset.sunIntensity;
  lights.hemisphere.color.set(preset.hemisphereSky);
  lights.hemisphere.groundColor.set(preset.hemisphereGround);
  lights.hemisphere.intensity = preset.hemisphereIntensity;
  lights.ambient.color.set(preset.ambientColor);
  lights.ambient.intensity = preset.ambientIntensity;
  lights.fill.color.set(preset.fillColor);
  lights.fill.intensity = preset.fillIntensity;
}

export function sunOffsetFromPreset(
  preset: TimeOfDayPreset,
  distance: number,
): { x: number; y: number; z: number } {
  const elevation = preset.sunElevation;
  const azimuth = preset.sunAzimuth;
  const horiz = Math.cos(elevation) * distance;
  return {
    x: Math.cos(azimuth) * horiz,
    y: Math.sin(elevation) * distance,
    z: Math.sin(azimuth) * horiz,
  };
}

export function aimSun(
  sun: DirectionalLight,
  targetX: number,
  targetY: number,
  targetZ: number,
  preset: TimeOfDayPreset,
  distance: number,
): void {
  const offset = sunOffsetFromPreset(preset, distance);
  sun.target.position.set(targetX, targetY, targetZ);
  sun.position.set(targetX + offset.x, targetY + offset.y, targetZ + offset.z);
}
