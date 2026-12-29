import type { Object3D } from "three";

const DYNAMIC_NAMES = new Set([
  "bakan-swifts",
  "swift-flock",
  "palm-crowns",
  "jungle-canopy-a",
  "jungle-canopy-b",
  "lotus-ripples",
  "living-courtyard",
  "living-grass",
  "sky-dome",
  "crown-ripple",
  "gallery-atmosphere",
  "pointcloud-style",
  "pointcloud-motion",
]);

function isRenderable(object: Object3D): boolean {
  const mesh = object as Object3D & {
    isMesh?: boolean;
    isInstancedMesh?: boolean;
    isPoints?: boolean;
    isLine?: boolean;
  };
  return Boolean(mesh.isMesh || mesh.isInstancedMesh || mesh.isPoints || mesh.isLine);
}

function isDynamic(object: Object3D, filmActive: boolean): boolean {
  if (DYNAMIC_NAMES.has(object.name)) return true;
  if (object.type === "Camera" || object.type === "PerspectiveCamera") return true;
  let current: Object3D | null = object;
  while (current) {
    if (DYNAMIC_NAMES.has(current.name)) return true;
    if (filmActive && (current.name === "reconstruction-layer" || current.name === "angkor-park")) {
      return true;
    }
    if (current.userData?.tilesRenderer) return true;
    current = current.parent;
  }
  return false;
}

export function freezeStaticMatrices(root: Object3D, filmActive = false): number {
  let frozen = 0;
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!isRenderable(object) || isDynamic(object, filmActive)) {
      object.matrixAutoUpdate = true;
      return;
    }
    object.updateMatrix();
    object.matrixAutoUpdate = false;
    frozen += 1;
  });
  return frozen;
}

export function unfreezeMatrices(root: Object3D): void {
  root.traverse((object) => {
    object.matrixAutoUpdate = true;
  });
}
