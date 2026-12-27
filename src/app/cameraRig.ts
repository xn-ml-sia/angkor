import { Vector3, type PerspectiveCamera } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { AngkorTemple } from "../data/angkorTemples";
import type { ParkWorld } from "../park/parkWorld";
import {
  CAMERA_PRESETS,
  LIVING_COURTYARD_VIEW,
  type CameraPresetId,
} from "../scene/cameraPresets";

interface CameraTween {
  fromPosition: Vector3;
  toPosition: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
  startedAt: number;
  duration: number;
}

export class CameraRig {
  activePreset: CameraPresetId = "overview";
  holdCamera = false;
  private tween: CameraTween | null = null;

  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;

  constructor(camera: PerspectiveCamera, controls: OrbitControls) {
    this.camera = camera;
    this.controls = controls;
  }

  get tweening(): boolean {
    return this.tween !== null;
  }

  applyPreset(id: CameraPresetId, animate: boolean, onApplied?: () => void): void {
    const preset = CAMERA_PRESETS[id];
    this.activePreset = id;
    this.holdCamera = false;
    onApplied?.();

    if (!animate) {
      this.camera.position.copy(preset.position);
      this.controls.target.copy(preset.target);
      this.controls.update();
      this.tween = null;
      return;
    }

    this.tween = {
      fromPosition: this.camera.position.clone(),
      toPosition: preset.position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: preset.target.clone(),
      startedAt: performance.now(),
      duration: id === "park-atlas" ? 1.7 : 1.15,
    };
  }

  flyToTemple(
    temple: AngkorTemple,
    park: ParkWorld,
    groundY: number,
    animate: boolean,
  ): boolean {
    if (temple.id === "angkor-wat") {
      this.applyPreset("overview", animate);
      return true;
    }
    const instance = park.findTemple(temple.id);
    if (!instance) return false;
    const hill = park.landscape.hillHeightAt(instance.position.x, instance.position.z);
    const target = instance.position.clone();
    target.y = groundY + hill + instance.visitHeight * 0.42;
    const dist = instance.visitDistance;
    const position = new Vector3(
      target.x + dist * 0.72,
      target.y + dist * 0.48,
      target.z + dist * 0.78,
    );
    this.holdCamera = true;
    if (!animate) {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
      this.tween = null;
      return true;
    }
    this.tween = {
      fromPosition: this.camera.position.clone(),
      toPosition: position,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      startedAt: performance.now(),
      duration: 1.85,
    };
    return true;
  }

  updateTween(): void {
    if (!this.tween) return;
    const t = Math.min(1, (performance.now() - this.tween.startedAt) / (this.tween.duration * 1000));
    const eased = 1 - (1 - t) ** 3;
    this.camera.position.lerpVectors(this.tween.fromPosition, this.tween.toPosition, eased);
    this.controls.target.lerpVectors(this.tween.fromTarget, this.tween.toTarget, eased);
    if (t >= 1) this.tween = null;
  }

  syncCourtyardPreset(origin: Vector3, applyCamera: boolean): void {
    const preset = CAMERA_PRESETS["living-courtyard"];
    const ground = origin.y;
    preset.target.set(
      origin.x + LIVING_COURTYARD_VIEW.target.x,
      ground + LIVING_COURTYARD_VIEW.target.y,
      origin.z + LIVING_COURTYARD_VIEW.target.z,
    );
    preset.position.set(
      origin.x + LIVING_COURTYARD_VIEW.position.x,
      ground + LIVING_COURTYARD_VIEW.position.y,
      origin.z + LIVING_COURTYARD_VIEW.position.z,
    );
    if (applyCamera && this.activePreset === "living-courtyard" && !this.tween) {
      this.camera.position.copy(preset.position);
      this.controls.target.copy(preset.target);
    }
  }

  syncActivePresetElevation(applyCamera: boolean, courtyardOrigin: Vector3): void {
    if (this.activePreset === "living-courtyard") {
      this.syncCourtyardPreset(courtyardOrigin, applyCamera);
      return;
    }
    const preset = CAMERA_PRESETS[this.activePreset];
    if (applyCamera && !this.tween && !this.holdCamera) {
      this.camera.position.copy(preset.position);
      this.controls.target.copy(preset.target);
    }
  }
}
