import type {
  BufferGeometry,
  Camera,
  Group,
  Material,
  Object3D,
  Scene,
  WebGLRenderer,
} from "three";
import type { Reflector } from "three/addons/objects/Reflector.js";

interface ThrottledReflector extends Reflector {
  userData: {
    reflectionCadence?: number;
    reflectionFrame?: number;
    reflectionForce?: boolean;
    originalBeforeRender?: Reflector["onBeforeRender"];
  };
}

export function installReflectionThrottle(reflectors: Reflector[]): void {
  for (const reflector of reflectors) {
    const mesh = reflector as ThrottledReflector;
    if (mesh.userData.originalBeforeRender) continue;
    const original = mesh.onBeforeRender.bind(mesh);
    mesh.userData.originalBeforeRender = original;
    mesh.userData.reflectionCadence = 1;
    mesh.userData.reflectionFrame = 0;
    mesh.userData.reflectionForce = true;
    mesh.onBeforeRender = function onThrottledBeforeRender(
      renderer: WebGLRenderer,
      scene: Scene,
      camera: Camera,
      geometry: BufferGeometry,
      material: Material,
      group: Group,
    ) {
      const cadence = Math.max(1, mesh.userData.reflectionCadence ?? 1);
      const frame = (mesh.userData.reflectionFrame ?? 0) + 1;
      mesh.userData.reflectionFrame = frame;
      const force = Boolean(mesh.userData.reflectionForce);
      if (!force && cadence > 1 && frame % cadence !== 0) {
        return;
      }
      mesh.userData.reflectionForce = false;
      const reflectionCamera = mesh.getReflectionCamera(camera);
      reflectionCamera.layers.disable(1);
      original(renderer, scene, camera, geometry, material, group);
    };
  }
}

export function setReflectionCadence(reflectors: Reflector[], cadence: number, force = false): void {
  for (const reflector of reflectors) {
    const mesh = reflector as ThrottledReflector;
    mesh.userData.reflectionCadence = Math.max(1, cadence);
    if (force) mesh.userData.reflectionForce = true;
  }
}

export function forceReflectionUpdate(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as ThrottledReflector;
    if (mesh.userData?.originalBeforeRender) {
      mesh.userData.reflectionForce = true;
    }
  });
}
