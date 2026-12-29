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

const WORD_BAND = 0.18;

export function createClusterCamera() {
  const current: FrameState = { x: 11, y: 8.5, z: 15, tx: 0, ty: 0.7, tz: 0 };
  let primed = false;

  const targetFrom = (camera: THREE.PerspectiveCamera, discs: LandDisc[]): FrameState => {
    const aspect = Math.max(0.35, camera.aspect || 1);
    const phone = aspect < 0.85;
    if (discs.length === 0) {
      return { x: 12, y: 8, z: 16, tx: 0, ty: 1.1, tz: 0 };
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
    const spanX = Math.max(8, maxX - minX);
    const spanZ = Math.max(8, maxZ - minZ);
    const height = 6.2;
    const pad = phone ? 2.8 : 2.4;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const usable = Math.max(0.58, 1 - WORD_BAND - (phone ? 0.1 : 0.06));

    if (phone) {
      // Portrait: look along the cluster's long axis so the narrow horizontal FOV
      // frames the shorter span, and the tall axis carries the island row.
      const distH = (spanZ / 2 + pad) / Math.max(0.08, Math.tan(hFov / 2));
      const distV = (Math.max(spanX, height) / 2 + pad) / Math.max(0.08, Math.tan((vFov * usable) / 2));
      const dist = Math.max(distH, distV, 16);
      return {
        x: cx + dist * 0.9,
        y: 3.1 + dist * 0.34,
        z: cz + dist * 0.16,
        tx: cx,
        ty: 0.55,
        tz: cz,
      };
    }

    const distH = (spanX / 2 + pad) / Math.max(0.08, Math.tan(hFov / 2));
    const distV = (Math.max(spanZ, height) / 2 + pad) / Math.max(0.08, Math.tan((vFov * usable) / 2));
    const dist = Math.max(distH, distV, 14);
    return {
      x: cx + dist * 0.16,
      y: 2.6 + dist * 0.4,
      z: cz + dist * 0.88,
      tx: cx,
      ty: 0.7,
      tz: cz,
    };
  };

  return {
    update(camera: THREE.PerspectiveCamera, discs: LandDisc[], dt: number, time: number, lively: boolean) {
      const goal = targetFrom(camera, discs);
      if (!primed) {
        Object.assign(current, goal);
        primed = true;
      }
      const k = 1 - Math.exp(-dt * 2.2);
      current.x += (goal.x - current.x) * k;
      current.y += (goal.y - current.y) * k;
      current.z += (goal.z - current.z) * k;
      current.tx += (goal.tx - current.tx) * k;
      current.ty += (goal.ty - current.ty) * k;
      current.tz += (goal.tz - current.tz) * k;
      const sway = lively ? Math.sin(time * 0.11) * 0.28 : 0;
      camera.position.set(current.x + sway, current.y, current.z);
      camera.lookAt(current.tx, current.ty, current.tz);
      camera.updateProjectionMatrix();
    },
    jump() {
      primed = false;
    },
  };
}
