import * as THREE from "three";
import type { LandDisc } from "../contract";

export interface FrameState {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
}

export function createClusterCamera() {
  const current: FrameState = { x: 11, y: 8.5, z: 15, tx: 0, ty: 0.7, tz: 0 };
  let primed = false;

  const targetFrom = (discs: LandDisc[], aspect: number): FrameState => {
    if (discs.length === 0) {
      return { x: 10, y: 7.5, z: 14, tx: 0, ty: 0.6, tz: 0 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const disc of discs) {
      minX = Math.min(minX, disc.x - disc.radius);
      maxX = Math.max(maxX, disc.x + disc.radius);
      minZ = Math.min(minZ, disc.z - disc.radius);
      maxZ = Math.max(maxZ, disc.z + disc.radius);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const span = Math.max(maxX - minX, maxZ - minZ, 8);
    const dist = span * (aspect < 0.8 ? 1.55 : 1.22) + 6;
    return {
      x: cx + dist * 0.62,
      y: 4.2 + span * 0.28,
      z: cz + dist * 0.78,
      tx: cx,
      ty: 0.85,
      tz: cz,
    };
  };

  return {
    update(camera: THREE.PerspectiveCamera, discs: LandDisc[], dt: number, time: number, lively: boolean) {
      const goal = targetFrom(discs, camera.aspect);
      if (!primed) {
        Object.assign(current, goal);
        primed = true;
      }
      const k = 1 - Math.exp(-dt * 2.4);
      current.x += (goal.x - current.x) * k;
      current.y += (goal.y - current.y) * k;
      current.z += (goal.z - current.z) * k;
      current.tx += (goal.tx - current.tx) * k;
      current.ty += (goal.ty - current.ty) * k;
      current.tz += (goal.tz - current.tz) * k;
      const sway = lively ? Math.sin(time * 0.11) * 0.35 : 0;
      camera.position.set(current.x + sway, current.y, current.z);
      camera.lookAt(current.tx, current.ty, current.tz);
    },
    jump() {
      primed = false;
    },
  };
}
