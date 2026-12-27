import type { Camera, Object3D, Scene, WebGLRenderer } from "three";

export async function precompileScene(
  renderer: WebGLRenderer,
  root: Object3D,
  camera: Camera,
  targetScene?: Scene,
): Promise<void> {
  const compileAsync = renderer.compileAsync?.bind(renderer);
  if (compileAsync) {
    await compileAsync(root, camera, targetScene ?? null);
    return;
  }
  renderer.compile(root, camera, targetScene ?? null);
}
