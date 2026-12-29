import {
  DoubleSide,
  Group,
  Mesh,
  RingGeometry,
} from "three";
import { landmarkScenePosition, moatSceneBounds } from "../../geo/coordinates";
import type { WatHost, WatModule } from "../host";
import { cameraNearAngkor } from "../near";
import { createNagaCreature, NAGA_BASE_DEPTH_M, NAGA_HEIGHT_M } from "./creature";
import { clamp01, facetGeometry, ramp, stoneMaterial } from "./geom";

const RISE_S = 2.3;
const HOLD_S = 2.6;
const SINK_S = 2.3;
const SHOW_S = RISE_S + HOLD_S + SINK_S;

interface SplashRing {
  mesh: Mesh;
  age: number;
  life: number;
}

function inWaterArea(host: WatHost, x: number, z: number): boolean {
  return host.waterAreas.some(
    (area) => x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ,
  );
}

function waterHint(host: WatHost, x: number, z: number, preferHostWater: boolean): boolean {
  if (preferHostWater) return host.isWater(x, z);
  return host.isWater(x, z) || inWaterArea(host, x, z);
}

function pickMoatSpot(host: WatHost): { x: number; z: number; yaw: number } {
  const causeway = landmarkScenePosition("westernCauseway");
  const westGate = landmarkScenePosition("westGate");
  // Same western-moat water samples the reconstruction uses for the waterline.
  const seeds: Array<[number, number]> = [
    [causeway.x, causeway.z + 36],
    [causeway.x + 48, causeway.z + 28],
    [causeway.x - 48, causeway.z - 28],
    [causeway.x, causeway.z - 36],
  ];
  const candidates: Array<[number, number]> = [...seeds];
  for (const [sx, sz] of seeds) {
    for (const dx of [-10, 10, -20, 20]) {
      for (const dz of [-8, 8]) candidates.push([sx + dx, sz + dz]);
    }
  }
  for (const preferHostWater of [true, false]) {
    for (const [x, z] of candidates) {
      if (
        waterHint(host, x, z, preferHostWater) &&
        waterHint(host, x + 6, z, preferHostWater) &&
        waterHint(host, x - 6, z, preferHostWater)
      ) {
        return { x, z, yaw: Math.PI * 0.5 };
      }
    }
  }
  const moat = moatSceneBounds();
  const fallbackX = Math.min(moat.max.x - 40, Math.max(westGate.x + 28, causeway.x));
  return { x: fallbackX, z: causeway.z + 36, yaw: Math.PI * 0.5 };
}

function liftAt(age: number): number {
  if (age <= 0) return 0;
  if (age < RISE_S) return ramp(age, 0, RISE_S);
  if (age < RISE_S + HOLD_S) return 1;
  if (age < SHOW_S) return 1 - ramp(age, RISE_S + HOLD_S, SHOW_S);
  return 0;
}

export function createNaga(host: WatHost): WatModule {
  const root = new Group();
  root.name = "warmwat-naga";
  root.visible = false;
  host.scene.add(root);

  const creature = createNagaCreature(host.quality);
  root.add(creature.group);

  const splashMat = stoneMaterial(0xd7eef2, 0.35);
  splashMat.transparent = true;
  splashMat.opacity = 0.72;
  splashMat.side = DoubleSide;
  splashMat.depthWrite = false;
  const rings: SplashRing[] = [];
  const splashGroup = new Group();
  splashGroup.name = "naga-splash";
  root.add(splashGroup);

  let playing = false;
  let age = 0;
  let rose = false;
  let dove = false;
  let spot = pickMoatSpot(host);

  const place = (): void => {
    root.position.set(spot.x, host.waterY, spot.z);
    root.rotation.y = spot.yaw;
  };
  place();

  const burst = (strength: number): void => {
    const count = host.quality === "lite" ? 2 : 3;
    for (let i = 0; i < count; i += 1) {
      const inner = 2.2 + i * 1.4;
      const geometry = facetGeometry(new RingGeometry(inner, inner + 1.15, 10));
      const ring = new Mesh(geometry, splashMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.set(0, 0.08 + i * 0.03, 0);
      ring.scale.setScalar(0.35);
      splashGroup.add(ring);
      rings.push({ mesh: ring, age: -i * 0.12, life: 1.35 + strength * 0.25 });
    }
  };

  const start = (): void => {
    spot = pickMoatSpot(host);
    place();
    playing = true;
    age = 0;
    rose = false;
    dove = false;
    root.visible = true;
    creature.setLift(0, 0);
    host.sound("naga");
    burst(1);
    host.sound("splash");
  };

  const stop = (): void => {
    playing = false;
    age = 0;
    root.visible = false;
    creature.setLift(0, 0);
  };

  const unsubscribe = host.on((event) => {
    if (event === "naga") start();
    if (event === "clear") stop();
  });

  return {
    update: (time: number, dt: number): void => {
      const near = cameraNearAngkor(host);
      if (playing) {
        age += dt;
        if (near) {
          root.visible = true;
          const lift = liftAt(age);
          creature.setLift(lift, time);
          // Root sits on the waterline; the modelled base stays below local y = 0.
          creature.group.position.y = (lift - 1) * (NAGA_HEIGHT_M + NAGA_BASE_DEPTH_M);
          if (!rose && lift > 0.18) {
            rose = true;
            burst(1.15);
            host.sound("splash");
          }
          if (!dove && age >= RISE_S + HOLD_S) {
            dove = true;
            burst(0.9);
            host.sound("splash");
          }
        } else {
          root.visible = false;
        }
        if (age >= SHOW_S) stop();
      } else {
        root.visible = false;
      }

      if (!near) return;

      for (let i = rings.length - 1; i >= 0; i -= 1) {
        const ring = rings[i]!;
        ring.age += dt;
        const t = clamp01(ring.age / ring.life);
        ring.mesh.scale.setScalar(0.4 + t * 7.5);
        ring.mesh.visible = ring.age >= 0 && t < 1;
        if (t >= 1) {
          splashGroup.remove(ring.mesh);
          ring.mesh.geometry.dispose();
          rings.splice(i, 1);
        }
      }
    },
    dispose: () => {
      unsubscribe();
      stop();
      creature.dispose();
      for (const ring of rings) {
        splashGroup.remove(ring.mesh);
        ring.mesh.geometry.dispose();
      }
      rings.length = 0;
      splashMat.dispose();
      root.removeFromParent();
    },
  };
}
