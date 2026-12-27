import type { DirectionalLight, WebGLRenderer } from "three";

export interface ShadowCacheState {
  enabled: boolean;
  dirty: boolean;
  lastWindSlot: number;
  lastCameraKey: string;
  updates: number;
}

export function createShadowCache(): ShadowCacheState {
  return {
    enabled: true,
    dirty: true,
    lastWindSlot: -1,
    lastCameraKey: "",
    updates: 0,
  };
}

export function markShadowsDirty(state: ShadowCacheState): void {
  state.dirty = true;
}

export function applyShadowCache(
  renderer: WebGLRenderer,
  sun: DirectionalLight,
  state: ShadowCacheState,
  input: {
    shadowsWanted: boolean;
    filmActive: boolean;
    courtyardLive: boolean;
    foliageLive: boolean;
    windTime: number;
    cameraKey: string;
  },
): void {
  renderer.shadowMap.autoUpdate = false;
  if (state.enabled !== input.shadowsWanted) {
    state.enabled = input.shadowsWanted;
    state.dirty = true;
  }
  renderer.shadowMap.enabled = input.shadowsWanted;
  sun.castShadow = input.shadowsWanted;

  if (!input.shadowsWanted) {
    renderer.shadowMap.needsUpdate = false;
    return;
  }

  const windSlot = Math.floor(input.windTime * 10);
  const foliageMoved = input.foliageLive && windSlot !== state.lastWindSlot;
  const cameraMoved = input.cameraKey !== state.lastCameraKey;
  const liveMotion = input.filmActive || input.courtyardLive || foliageMoved;

  if (state.dirty || liveMotion || (cameraMoved && input.filmActive)) {
    renderer.shadowMap.needsUpdate = true;
    state.updates += 1;
    state.dirty = false;
    state.lastWindSlot = windSlot;
    state.lastCameraKey = input.cameraKey;
    return;
  }

  renderer.shadowMap.needsUpdate = false;
  state.lastCameraKey = input.cameraKey;
}
