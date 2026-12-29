import { Vector3 } from "three";
import { landmarkScenePosition } from "../../geo/coordinates";
import { CAUSEWAY_DECK_HEIGHT_M } from "../../geo/elevation";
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
  kind: "rail" | "entrance";
}

export interface WaterSeat {
  x: number;
  z: number;
}

const CAUSEWAY = landmarkScenePosition("westernCauseway");
const WEST_GATE = landmarkScenePosition("westGate");
const SANCTUARY = landmarkScenePosition("centralSanctuary");

/** Outer western causeway span used by the temple complex rails. */
const CAUSEWAY_EAST_X = 586.2;
const CAUSEWAY_WEST_X = 810.5;
const CAUSEWAY_RAIL_Z = 5.65;
/** Naga rail top sits about 1.5 m above the 1.35 m deck. */
const CAUSEWAY_RAIL_TOP_M = CAUSEWAY_DECK_HEIGHT_M + 1.5;

function hash01(i: number, salt: number): number {
  const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function lampSpacing(quality: WatQuality): number {
  if (quality === "lite") return 12;
  if (quality === "balanced") return 8;
  return 6;
}

export function skyLanternBudget(quality: WatQuality): number {
  if (quality === "lite") return 28;
  if (quality === "balanced") return 48;
  return 72;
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
  const railY = host.groundY + CAUSEWAY_RAIL_TOP_M;
  for (let x = CAUSEWAY_EAST_X + 4; x <= CAUSEWAY_WEST_X - 4; x += spacing) {
    for (const side of [-1, 1] as const) {
      poses.push({
        x,
        y: railY,
        z:
          CAUSEWAY.z +
          side * (side > 0 ? CAUSEWAY_RAIL_Z + 1.6 : CAUSEWAY_RAIL_Z),
        yaw: 0,
        kind: "rail",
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
    const yaw = portal.yaw;
    const outwardX = Math.cos(yaw);
    const outwardZ = -Math.sin(yaw);
    const sideX = Math.sin(yaw);
    const sideZ = Math.cos(yaw);
    for (const side of [-1, 1] as const) {
      const x = portal.position.x + outwardX * 2.4 + sideX * side * 2.7;
      const z = portal.position.z + outwardZ * 2.4 + sideZ * side * 2.7;
      poses.push({
        x,
        y: floorY,
        z,
        yaw,
        kind: "entrance",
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
  const maxAttempts = count * 36;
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
  const courtyard = index % 6;
  let x = SANCTUARY.x;
  let z = SANCTUARY.z;
  if (courtyard === 0) {
    const angle = hash01(index, 4) * Math.PI * 2;
    const ring = 10 + hash01(index, 9) * 22;
    x = SANCTUARY.x + Math.cos(angle) * ring;
    z = SANCTUARY.z + Math.sin(angle) * ring;
  } else if (courtyard === 1) {
    x = 70 + hash01(index, 3) * 40;
    z = SANCTUARY.z + (hash01(index, 7) - 0.5) * 36;
  } else if (courtyard === 2 || courtyard === 3) {
    x = WEST_GATE.x - 22 + hash01(index, 5) * 36;
    z = WEST_GATE.z + (hash01(index, 8) - 0.5) * 18;
  } else if (courtyard === 4) {
    x = 600 + hash01(index, 6) * 40;
    z = CAUSEWAY.z + (hash01(index, 10) - 0.5) * 8;
  } else {
    x = 150 + hash01(index, 2) * 50;
    z = SANCTUARY.z + (hash01(index, 12) - 0.5) * 48;
  }

  const floor = Math.max(host.groundAt(x, z), host.groundY);
  return {
    x,
    y: floor + 3.2 + hash01(index, 6) * 2.4,
    z,
  };
}
