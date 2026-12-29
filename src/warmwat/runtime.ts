import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { moatSceneBounds } from "../geo/coordinates";
import { ringToScene } from "../reconstruction/footprintGeometry";
import {
  inMoatWater,
  loadSiteRegions,
  pointInRing,
  type SiteRegions,
} from "../lowpoly/regions";
import { terrainHeightAt } from "../lowpoly/terrain";
import type { QualityTier } from "../render/quality";
import type { SpatialSoundscape } from "../audio/spatialSound";
import type { WatEvent, WatHost, WatModule, WatMood, WatQuality, WaterArea } from "./host";
import { WARMWAT_MODULES } from "./modules";

export interface WarmWatRuntime {
  host: WatHost;
  setActive: (active: boolean) => void;
  isActive: () => boolean;
  setHeights: (groundY: number, waterY: number) => void;
  setQuality: (tier: QualityTier) => void;
  update: (time: number, dt: number) => void;
  dispose: () => void;
}

interface WarmWatRuntimeOptions {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  sound: SpatialSoundscape;
  groundY: number;
  waterY: number;
  quality: QualityTier;
}

function emptyMood(): WatMood {
  return {
    dawn: 0,
    gold: 0,
    storm: 0,
    rain: 0,
    night: 0,
    rainbow: 0,
    lamps: 0,
    flash: 0,
  };
}

function ringArea(name: string, ring: ReturnType<typeof ringToScene>): WaterArea {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (const point of ring) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z);
    maxZ = Math.max(maxZ, point.z);
  }
  return { name, minX, maxX, minZ, maxZ };
}

function buildWaterAreas(regions: SiteRegions): WaterArea[] {
  const moat = moatSceneBounds();
  return [
    {
      name: "moat",
      minX: moat.min.x,
      maxX: moat.max.x,
      minZ: moat.min.z,
      maxZ: moat.max.z,
    },
    ringArea("north-reflection-pond", regions.northPond),
    ringArea("south-reflection-pond", regions.southPond),
  ];
}

export function createWarmWatRuntime(options: WarmWatRuntimeOptions): WarmWatRuntime {
  const regions = loadSiteRegions();
  const listeners = new Set<(event: WatEvent) => void>();
  const mood = emptyMood();
  const targetMood = emptyMood();
  let active = false;
  let modules: WatModule[] = [];

  const host: WatHost = {
    scene: options.scene,
    camera: options.camera,
    renderer: options.renderer,
    quality: options.quality,
    groundY: options.groundY,
    waterY: options.waterY,
    waterAreas: buildWaterAreas(regions),
    isWater: (x, z) =>
      inMoatWater(x, z, regions) ||
      pointInRing(x, z, regions.northPond) ||
      pointInRing(x, z, regions.southPond),
    groundAt: (x, z) => terrainHeightAt(x, z, host.groundY, host.waterY, regions),
    mood,
    targetMood,
    emit: (event) => {
      for (const listener of [...listeners]) listener(event);
    },
    on: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    sound: (name) => {
      if (!options.sound.enabled) return;
      void name;
    },
  };

  const startModules = () => {
    if (modules.length > 0) return;
    modules = WARMWAT_MODULES.map((create) => create(host));
  };

  const stopModules = () => {
    for (const module of modules) module.dispose();
    modules = [];
  };

  return {
    host,
    setActive: (next) => {
      active = next;
      if (active) startModules();
      else stopModules();
    },
    isActive: () => active,
    setHeights: (groundY, waterY) => {
      host.groundY = groundY;
      host.waterY = waterY;
    },
    setQuality: (tier) => {
      host.quality = tier as WatQuality;
    },
    update: (time, dt) => {
      if (!active) return;
      for (const module of modules) module.update(time, dt);
    },
    dispose: () => {
      stopModules();
      listeners.clear();
    },
  };
}
