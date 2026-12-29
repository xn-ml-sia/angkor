import { Vector3, type PerspectiveCamera } from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";

const MOVE_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

export class WalkFlyControls {
  enabled = true;
  private readonly keys = new Set<string>();
  private readonly forward = new Vector3();
  private readonly right = new Vector3();
  private readonly delta = new Vector3();
  private readonly camera: PerspectiveCamera;
  private readonly orbit: OrbitControls;

  constructor(camera: PerspectiveCamera, orbit: OrbitControls) {
    this.camera = camera;
    this.orbit = orbit;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
  }

  update(dt: number, groundY: number, shiftHeld: boolean): void {
    if (!this.enabled || this.keys.size === 0) return;

    this.camera.getWorldDirection(this.forward);
    this.forward.y = 0;
    if (this.forward.lengthSq() < 1e-6) this.forward.set(0, 0, -1);
    this.forward.normalize();
    this.right.crossVectors(this.forward, this.camera.up).normalize();

    this.delta.set(0, 0, 0);
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) this.delta.add(this.forward);
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) this.delta.sub(this.forward);
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) this.delta.add(this.right);
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) this.delta.sub(this.right);
    if (this.delta.lengthSq() < 1e-6) return;

    const altitude = this.camera.position.y - groundY;
    const walking = altitude < 14;
    const cruise = walking ? 18 : Math.min(920, 64 + altitude * 0.085);
    const speed = cruise * (shiftHeld ? 2.6 : 1) * dt;
    this.delta.normalize().multiplyScalar(speed);

    this.camera.position.add(this.delta);
    this.orbit.target.add(this.delta);

    if (walking) {
      const eye = groundY + 1.72;
      const targetLift = this.orbit.target.y - this.camera.position.y;
      this.camera.position.y += (eye - this.camera.position.y) * Math.min(1, dt * 6);
      this.orbit.target.y = this.camera.position.y + targetLift;
    }
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
  }

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (!this.enabled || !MOVE_KEYS.has(event.code)) return;
    event.preventDefault();
    this.keys.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    this.keys.delete(event.code);
  };
}
