import { Plane, Raycaster, Vector2, Vector3, type PerspectiveCamera } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { LivingCourtyard } from "../living/livingCourtyard";
import type { WindField } from "../living/windField";

export class CourtyardInput {
  gustMode = false;
  shiftHeld = false;
  private pointerDown = false;
  private pullingCloth = false;
  private readonly lastPointerWorld = new Vector3();
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  readonly groundPlane = new Plane(new Vector3(0, 1, 0), 0);

  private readonly canvas: HTMLCanvasElement;
  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly courtyard: LivingCourtyard;
  private readonly wind: WindField;

  constructor(
    canvas: HTMLCanvasElement,
    camera: PerspectiveCamera,
    controls: OrbitControls,
    courtyard: LivingCourtyard,
    wind: WindField,
  ) {
    this.canvas = canvas;
    this.camera = camera;
    this.controls = controls;
    this.courtyard = courtyard;
    this.wind = wind;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointerleave", this.onPointerUp);
  }

  private interactionActive(event: PointerEvent): boolean {
    return this.gustMode || event.shiftKey || this.shiftHeld;
  }

  private setPointerFromEvent(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  private projectPointerToCourtyard(): Vector3 | null {
    const hit = new Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return hit;
    }
    return null;
  }

  private readonly onPointerDown = (event: PointerEvent) => {
    if (!this.interactionActive(event)) return;
    this.pointerDown = true;
    this.controls.enabled = false;
    this.setPointerFromEvent(event);

    const clothHits = this.raycaster.intersectObject(this.courtyard.group, true);
    if (clothHits[0] && this.courtyard.tryBeginPull(clothHits[0].point)) {
      this.pullingCloth = true;
      return;
    }

    const ground = this.projectPointerToCourtyard();
    if (ground) this.lastPointerWorld.copy(ground);
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    if (!this.pointerDown) return;
    this.setPointerFromEvent(event);

    if (this.pullingCloth) {
      const clothHits = this.raycaster.intersectObject(this.courtyard.group, true);
      const point = clothHits[0]?.point ?? this.projectPointerToCourtyard();
      if (point) this.courtyard.dragPull(point);
      return;
    }

    const ground = this.projectPointerToCourtyard();
    if (!ground) return;
    const delta = ground.clone().sub(this.lastPointerWorld);
    if (delta.lengthSq() > 0.0004) {
      this.wind.addGust(ground, delta, 1.8 + delta.length() * 0.35, 7.5);
      this.lastPointerWorld.copy(ground);
    }
  };

  private readonly onPointerUp = () => {
    if (this.pullingCloth) this.courtyard.endPull();
    this.pointerDown = false;
    this.pullingCloth = false;
    this.controls.enabled = true;
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Shift") this.shiftHeld = true;
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    if (event.key === "Shift") this.shiftHeld = false;
  };
}
