import type { Object3D } from "three";
import type { WatHost, WatModule } from "../host";

export interface RevealModule extends WatModule {
  setProgress(p: number): void;
  restore(): void;
}

type StageId = "terrace" | "gallery" | "tower";

interface StageSpec {
  id: StageId;
  start: number;
  end: number;
  sinkM: number;
  names: readonly string[];
}

interface BoundObject {
  object: Object3D;
  stage: StageId;
  restX: number;
  restY: number;
  restZ: number;
  restQx: number;
  restQy: number;
  restQz: number;
  restQw: number;
  restSx: number;
  restSy: number;
  restSz: number;
  restVisible: boolean;
}

const STAGES: readonly StageSpec[] = [
  {
    id: "terrace",
    start: 0,
    end: 0.38,
    sinkM: 18,
    names: [
      "sandstone-paving",
      "inner-causeway",
      "bakan-course-0",
      "bakan-course-1",
      "bakan-course-2",
      "bakan-course-3",
      "bakan-course-4",
      "bakan-terrace",
      "bakan-stairs",
      "preah-poan-basins",
      "outer-laterite-walls",
    ],
  },
  {
    id: "gallery",
    start: 0.28,
    end: 0.72,
    sinkM: 28,
    names: [
      "instanced-complex-galleries",
      "instanced-corner-pavilions",
      "instanced-gopura-portals",
      "instanced-libraries",
      "instanced-naga-balustrade",
      "instanced-naga-terminals",
      "instanced-lion-plinths",
      "outer-west-gopura",
      "baluster-gallery-benchmark",
    ],
  },
  {
    id: "tower",
    start: 0.62,
    end: 1,
    sinkM: 72,
    names: ["quincunx-towers"],
  },
];

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / Math.max(edge1 - edge0, 1e-6));
  return t * t * (3 - 2 * t);
}

function stageAmount(progress: number, stage: StageSpec): number {
  return smoothstep(stage.start, stage.end, progress);
}

function findNamed(root: Object3D, name: string): Object3D | null {
  let found: Object3D | null = null;
  root.traverse((object) => {
    if (!found && object.name === name) found = object;
  });
  return found;
}

export function createReveal(host: WatHost): RevealModule {
  const bound: BoundObject[] = [];
  const heard = new Set<StageId>();
  let progress = 1;
  let restored = true;

  const snapshot = (object: Object3D, stage: StageId): BoundObject => ({
    object,
    stage,
    restX: object.position.x,
    restY: object.position.y,
    restZ: object.position.z,
    restQx: object.quaternion.x,
    restQy: object.quaternion.y,
    restQz: object.quaternion.z,
    restQw: object.quaternion.w,
    restSx: object.scale.x,
    restSy: object.scale.y,
    restSz: object.scale.z,
    restVisible: object.visible,
  });

  const bind = (): void => {
    if (bound.length > 0) return;
    for (const stage of STAGES) {
      for (const name of stage.names) {
        const object = findNamed(host.scene, name);
        if (!object) continue;
        bound.push(snapshot(object, stage.id));
      }
    }
  };

  const applyRest = (entry: BoundObject): void => {
    const { object } = entry;
    object.position.set(entry.restX, entry.restY, entry.restZ);
    object.quaternion.set(entry.restQx, entry.restQy, entry.restQz, entry.restQw);
    object.scale.set(entry.restSx, entry.restSy, entry.restSz);
    object.visible = entry.restVisible;
  };

  const applyProgress = (): void => {
    bind();
    if (bound.length === 0) return;
    if (progress < 0.02) heard.clear();
    restored = progress >= 0.999;
    for (const stage of STAGES) {
      const amount = stageAmount(progress, stage);
      if (amount > 0.02 && !heard.has(stage.id)) {
        heard.add(stage.id);
        host.sound("rise");
      }
      for (const entry of bound) {
        if (entry.stage !== stage.id) continue;
        applyRest(entry);
        if (amount >= 0.999) continue;
        entry.object.position.y = entry.restY - stage.sinkM * (1 - amount);
        entry.object.visible = entry.restVisible && amount > 0.01;
      }
    }
  };

  const restore = (): void => {
    bind();
    for (const entry of bound) applyRest(entry);
    heard.clear();
    progress = 1;
    restored = true;
  };

  return {
    setProgress: (p) => {
      progress = clamp01(p);
      applyProgress();
    },
    restore,
    update: () => {
      if (!restored) applyProgress();
    },
    dispose: () => {
      restore();
    },
  };
}
