import { Group } from "three";
import { landmarkScenePosition } from "../../geo/coordinates";
import type { WatHost, WatModule, WatQuality } from "../host";
import { cameraNearAngkor } from "../near";
import { createBoatHull, type BoatHull } from "./hull";

interface Boat {
  hull: BoatHull;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  seed: number;
}

const TINTS = [0x8a4e2a, 0x9a5a30, 0x7a4324, 0xa36438, 0x6e3c22];
const STEER_TURNS = [0.35, -0.35, 0.7, -0.7, 1.15, -1.15, Math.PI];

function boatCount(quality: WatQuality): number {
  if (quality === "lite") return 3;
  if (quality === "balanced") return 4;
  return 5;
}

function hullInWater(
  host: WatHost,
  x: number,
  z: number,
  yaw: number,
  length: number,
  beam: number,
): boolean {
  const forwardX = Math.sin(yaw);
  const forwardZ = Math.cos(yaw);
  const sideX = Math.cos(yaw);
  const sideZ = -Math.sin(yaw);
  const samples: Array<[number, number]> = [
    [0, 0],
    [length * 0.46, 0],
    [-length * 0.46, 0],
    [0, beam * 0.48],
    [0, -beam * 0.48],
    [length * 0.32, beam * 0.36],
    [length * 0.32, -beam * 0.36],
    [-length * 0.32, beam * 0.36],
    [-length * 0.32, -beam * 0.36],
  ];
  return samples.every(([along, side]) =>
    host.isWater(x + forwardX * along + sideX * side, z + forwardZ * along + sideZ * side),
  );
}

function findWaterSpot(
  host: WatHost,
  x: number,
  z: number,
  yaw: number,
  length: number,
  beam: number,
): { x: number; z: number } | null {
  if (hullInWater(host, x, z, yaw, length, beam)) return { x, z };
  for (let radius = 4; radius <= 48; radius += 4) {
    for (let step = 0; step < 12; step += 1) {
      const angle = (step / 12) * Math.PI * 2;
      const nx = x + Math.cos(angle) * radius;
      const nz = z + Math.sin(angle) * radius;
      if (hullInWater(host, nx, nz, yaw, length, beam)) return { x: nx, z: nz };
    }
  }
  return null;
}

function spawnBoats(host: WatHost): Boat[] {
  const causeway = landmarkScenePosition("westernCauseway");
  const seeds: Array<[number, number, number]> = [
    [causeway.x + 18, causeway.z + 42, 0.08],
    [causeway.x - 8, causeway.z + 58, Math.PI + 0.12],
    [causeway.x + 26, causeway.z - 44, Math.PI - 0.1],
    [causeway.x + 6, causeway.z - 62, 0.18],
    [causeway.x + 38, causeway.z + 74, Math.PI * 0.5],
  ];
  const boats: Boat[] = [];
  const count = boatCount(host.quality);
  for (let i = 0; i < count; i += 1) {
    const seed = seeds[i] ?? seeds[0]!;
    const length = 8.4 + (i % 4) * 0.9;
    const hull = createBoatHull(length, TINTS[i % TINTS.length]!);
    const yaw = seed[2];
    const spot = findWaterSpot(host, seed[0], seed[1], yaw, hull.lengthM, hull.beamM);
    if (!spot) {
      hull.dispose();
      continue;
    }
    boats.push({
      hull,
      x: spot.x,
      z: spot.z,
      yaw,
      speed: 0.55 + (i % 3) * 0.12,
      seed: 0.17 * (i + 1),
    });
  }
  return boats;
}

export function createBoats(host: WatHost): WatModule {
  const root = new Group();
  root.name = "warmwat-boats";
  host.scene.add(root);

  const boats = spawnBoats(host);
  for (const boat of boats) root.add(boat.hull.group);

  const steer = (boat: Boat, dt: number): void => {
    const storm = host.mood.storm;
    const speed = boat.speed * (1 + storm * 0.35);
    const tryYaw = (yaw: number): boolean => {
      const nx = boat.x + Math.sin(yaw) * speed * dt;
      const nz = boat.z + Math.cos(yaw) * speed * dt;
      return hullInWater(host, nx, nz, yaw, boat.hull.lengthM, boat.hull.beamM);
    };

    if (tryYaw(boat.yaw)) {
      boat.x += Math.sin(boat.yaw) * speed * dt;
      boat.z += Math.cos(boat.yaw) * speed * dt;
      return;
    }

    for (const turn of STEER_TURNS) {
      const yaw = boat.yaw + turn;
      if (tryYaw(yaw)) {
        boat.yaw = yaw;
        boat.x += Math.sin(yaw) * speed * dt;
        boat.z += Math.cos(yaw) * speed * dt;
        return;
      }
    }
    boat.yaw += Math.PI;
  };

  return {
    update: (time: number, dt: number): void => {
      if (!cameraNearAngkor(host)) {
        root.visible = false;
        return;
      }
      root.visible = true;
      const storm = host.mood.storm;
      const bobAmp = 0.07 + storm * 0.16;
      const rockAmp = 0.035 + storm * 0.14;
      for (const boat of boats) {
        steer(boat, dt);
        if (!hullInWater(host, boat.x, boat.z, boat.yaw, boat.hull.lengthM, boat.hull.beamM)) {
          const recovered = findWaterSpot(
            host,
            boat.x,
            boat.z,
            boat.yaw,
            boat.hull.lengthM,
            boat.hull.beamM,
          );
          if (recovered) {
            boat.x = recovered.x;
            boat.z = recovered.z;
          }
        }
        const bob = Math.sin(time * (1.05 + storm * 0.8) + boat.seed * 9) * bobAmp;
        const pitch = Math.sin(time * (0.9 + storm * 1.1) + boat.seed * 5) * rockAmp;
        const roll = Math.cos(time * (1.15 + storm * 1.3) + boat.seed * 7) * rockAmp * 1.15;
        boat.hull.group.position.set(boat.x, host.waterY + 0.1 + bob, boat.z);
        boat.hull.group.rotation.set(pitch, boat.yaw, roll);
      }
    },
    dispose: () => {
      for (const boat of boats) boat.hull.dispose();
      boats.length = 0;
      root.removeFromParent();
    },
  };
}
