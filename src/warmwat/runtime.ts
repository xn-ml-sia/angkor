import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { moatSceneBounds } from "../geo/coordinates";
import { CAUSEWAY_DECK_HEIGHT_M } from "../geo/elevation";
import { ringToScene } from "../reconstruction/footprintGeometry";
import {
  inMoatWater,
  loadSiteRegions,
  onCauseway,
  pointInRing,
  type SiteRegions,
} from "../lowpoly/regions";
import { terrainHeightAt } from "../lowpoly/terrain";
import type { QualityTier } from "../render/quality";
import type { SpatialSoundscape } from "../audio/spatialSound";
import type { ExtrasModule } from "./extras";
import type { WatEvent, WatHost, WatModule, WatMood, WatQuality, WaterArea } from "./host";
import { WARMWAT_MODULES } from "./modules";
import type { RevealModule } from "./reveal";
import type { TypingModule } from "./typing";
import type { WaterModule } from "./water";

export interface WarmWatRuntime {
  host: WatHost;
  setActive: (active: boolean) => void;
  isActive: () => boolean;
  setHeights: (groundY: number, waterY: number) => void;
  setQuality: (tier: QualityTier) => void;
  setSoundEnabled: (on: boolean) => void;
  update: (time: number, dt: number) => void;
  typing: () => TypingModule | null;
  reveal: () => RevealModule | null;
  water: () => WaterModule | null;
  extras: () => ExtrasModule | null;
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

function isTyping(module: WatModule): module is TypingModule {
  return typeof (module as TypingModule).open === "function";
}

function isReveal(module: WatModule): module is RevealModule {
  return typeof (module as RevealModule).setProgress === "function";
}

function isWaterModule(module: WatModule): module is WaterModule {
  return typeof (module as WaterModule).ripple === "function";
}

function isExtras(module: WatModule): module is ExtrasModule {
  return typeof (module as ExtrasModule).play === "function";
}

export function createWarmWatRuntime(options: WarmWatRuntimeOptions): WarmWatRuntime {
  const regions = loadSiteRegions();
  const listeners = new Set<(event: WatEvent) => void>();
  const mood = emptyMood();
  const targetMood = emptyMood();
  let active = false;
  let modules: WatModule[] = [];
  let typingModule: TypingModule | null = null;
  let revealModule: RevealModule | null = null;
  let waterModule: WaterModule | null = null;
  let extrasModule: ExtrasModule | null = null;
  let soundEnabled = options.sound.enabled;

  const causewayDry = (x: number, z: number) =>
    onCauseway(x, z, regions) || pointInRing(x, z, regions.causeway);

  const host: WatHost = {
    scene: options.scene,
    camera: options.camera,
    renderer: options.renderer,
    quality: options.quality,
    groundY: options.groundY,
    waterY: options.waterY,
    waterAreas: buildWaterAreas(regions),
    isWater: (x, z) => {
      if (causewayDry(x, z)) return false;
      return (
        inMoatWater(x, z, regions) ||
        pointInRing(x, z, regions.northPond) ||
        pointInRing(x, z, regions.southPond)
      );
    },
    groundAt: (x, z) => {
      if (causewayDry(x, z)) return host.groundY + CAUSEWAY_DECK_HEIGHT_M;
      return terrainHeightAt(x, z, host.groundY, host.waterY, regions);
    },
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
      extrasModule?.play(name);
    },
  };

  const startModules = () => {
    if (modules.length > 0) return;
    modules = WARMWAT_MODULES.map((create) => create(host));
    typingModule = modules.find(isTyping) ?? null;
    revealModule = modules.find(isReveal) ?? null;
    waterModule = modules.find(isWaterModule) ?? null;
    extrasModule = modules.find(isExtras) ?? null;
    extrasModule?.setSoundEnabled(soundEnabled);
    revealModule?.restore();
  };

  const stopModules = () => {
    typingModule?.close();
    revealModule?.restore();
    for (const module of modules) module.dispose();
    modules = [];
    typingModule = null;
    revealModule = null;
    waterModule = null;
    extrasModule = null;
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
    setSoundEnabled: (on) => {
      soundEnabled = on;
      extrasModule?.setSoundEnabled(on);
    },
    update: (time, dt) => {
      if (!active) return;
      for (const module of modules) module.update(time, dt);
    },
    typing: () => typingModule,
    reveal: () => revealModule,
    water: () => waterModule,
    extras: () => extrasModule,
    dispose: () => {
      stopModules();
      listeners.clear();
    },
  };
}
