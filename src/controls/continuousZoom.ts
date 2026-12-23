import { Fog, type PerspectiveCamera, type Scene } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { TimeOfDayPreset } from "../atmosphere/timeOfDay";

export interface ContinuousZoomState {
  altitudeM: number;
  macro: number;
  labelOpacity: number;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function measureAltitude(cameraY: number, groundY: number): number {
  return Math.max(0.4, cameraY - groundY);
}

export function applyContinuousZoom(
  camera: PerspectiveCamera,
  controls: OrbitControls,
  scene: Scene,
  tod: TimeOfDayPreset,
  groundY: number,
): ContinuousZoomState {
  const altitudeM = measureAltitude(camera.position.y, groundY);
  const macro = clamp01((altitudeM - 180) / 9000);

  controls.zoomSpeed = lerp(0.55, 2.35, macro);
  controls.panSpeed = lerp(0.45, 1.85, macro);
  controls.rotateSpeed = lerp(0.55, 0.92, macro);
  controls.maxDistance = 22000;
  controls.minDistance = 0.55;

  const near = lerp(0.12, 6.5, macro);
  const far = lerp(9000, 72000, macro);
  if (Math.abs(camera.near - near) > 0.01 || Math.abs(camera.far - far) > 1) {
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  }

  const fog = scene.fog;
  if (fog instanceof Fog) {
    fog.near = lerp(tod.fogNear * 0.55, 16000, macro);
    fog.far = lerp(Math.max(tod.fogFar, 2800), 62000, macro);
    fog.color.set(tod.fogColor);
  }

  const labelOpacity =
    altitudeM > 2200
      ? 1
      : altitudeM > 700
        ? (altitudeM - 700) / 1500
        : altitudeM >= 180
          ? 0.15
          : altitudeM > 130
            ? 0.15 * ((altitudeM - 130) / 50)
            : 0;

  return { altitudeM, macro, labelOpacity };
}
