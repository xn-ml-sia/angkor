import { Vector3 } from "three";
import { landmarkScenePosition } from "../../geo/coordinates";
import {
  bakanEnclosureFrame,
  enclosureGopuraPoses,
  secondEnclosureFrame,
  thirdEnclosureFrame,
} from "../../temple/layout";
import type { WatHost, WatQuality } from "../host";

export interface LampPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface WaterSeat {
  x: number;
  z: number;
}

const CAUSEWAY = landmarkScenePosition("westernCauseway");
const WEST_GATE = landmarkScenePosition("westGate");

function hash01(i: number, salt: number): number {
  const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function lampSpacing(quality: WatQuality): number {
  if (quality === "lite") return 18;
  if (quality === "balanced") return 12;
  return 8;
}

export function skyLanternBudget(quality: WatQuality): number {
  if (quality === "lite") return 22;
  if (quality === "balanced") return 40;
  return 64;
}

export function waterLanternBudget(quality: WatQuality): number {
  if (quality === "lite") return 12;
  if (quality === "balanced") return 24;
  return 40;
}

export function pointLightBudget(quality: WatQuality): number {
  if (quality === "lite") return 0;
  if (quality === "balanced") return 4;
  return 8;
}

function causewayLampPoses(host: WatHost, spacing: number): LampPose[] {
  const poses: LampPose[] = [];
  const startX = WEST_GATE.x + 18;
  const endX = CAUSEWAY.x + 112;
  const rail = 5.65;
  for (let x = startX; x <= endX; x += spacing) {
    for (const side of [-1, 1] as const) {
      const z = CAUSEWAY.z + side * rail;
      const y = host.groundAt(x, z);
      poses.push({
        x,
        y,
        z,
        yaw: side > 0 ? Math.PI : 0,
      });
    }
  }
  return poses;
}

function entranceLampPoses(host: WatHost): LampPose[] {
  const poses: LampPose[] = [];
  const frames = [
    thirdEnclosureFrame(),
    secondEnclosureFrame(),
    bakanEnclosureFrame(),
  ];
  const portals = [
    ...frames.flatMap((frame) => enclosureGopuraPoses(frame)),
    {
      position: new Vector3(WEST_GATE.x + 8.4, 1.85, WEST_GATE.z),
      yaw: 0,
    },
  ];

  for (const portal of portals) {
    const floorY = host.groundY + portal.position.y;
    const alongX = Math.abs(Math.cos(portal.yaw)) > 0.5;
    const spread = 4.4;
    const offsets = alongX
      ? [
          { x: 0, z: -spread },
          { x: 0, z: spread },
        ]
      : [
          { x: -spread, z: 0 },
          { x: spread, z: 0 },
        ];
    for (const offset of offsets) {
      const x = portal.position.x + offset.x;
      const z = portal.position.z + offset.z;
      poses.push({
        x,
        y: Math.max(floorY, host.groundAt(x, z)),
        z,
        yaw: portal.yaw,
      });
    }
  }
  return poses;
}

export function collectLampPoses(host: WatHost): LampPose[] {
  return [
    ...causewayLampPoses(host, lampSpacing(host.quality)),
    ...entranceLampPoses(host),
  ];
}

export function collectWaterSeats(host: WatHost, count: number): WaterSeat[] {
  const seats: WaterSeat[] = [];
  const areas = host.waterAreas;
  if (areas.length === 0 || count <= 0) return seats;

  const ponds = areas.filter((area) => area.name.toLowerCase().includes("pond"));
  const rest = areas.filter((area) => !area.name.toLowerCase().includes("pond"));
  const ordered = [...ponds, ...rest, ...areas];
  const pondTarget = Math.min(count, Math.ceil(count * 0.45));

  let attempts = 0;
  const maxAttempts = count * 28;
  while (seats.length < count && attempts < maxAttempts) {
    const preferPond = seats.length < pondTarget && ponds.length > 0;
    const pool = preferPond ? ponds : ordered;
    const area = pool[attempts % pool.length];
    attempts += 1;
    if (!area) continue;
    const x = area.minX + hash01(attempts, 2) * (area.maxX - area.minX);
    const z = area.minZ + hash01(attempts, 5) * (area.maxZ - area.minZ);
    if (!host.isWater(x, z)) continue;
    seats.push({ x, z });
  }
  return seats;
}

export function skySpawnPoint(
  host: WatHost,
  index: number,
): { x: number; y: number; z: number } {
  const sanctuary = landmarkScenePosition("centralSanctuary");
  const ring = 18 + hash01(index, 9) * 70;
  const angle = hash01(index, 4) * Math.PI * 2;
  const x = sanctuary.x + Math.cos(angle) * ring * (0.55 + hash01(index, 11));
  const z = sanctuary.z + Math.sin(angle) * ring;
  const ground = host.groundAt(x, z);
  return {
    x,
    y: Math.max(ground, host.groundY) + 1.6 + hash01(index, 6) * 2.4,
    z,
  };
}
