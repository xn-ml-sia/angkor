import type { WarmQuality } from "../contract";

export interface LifeBudget {
  peoplePerIsland: number;
  maxPeople: number;
  boats: number;
  birds: number;
  lotusPerIsland: number;
  maxLotus: number;
  rain: number;
  lanterns: number;
  nagaSegments: number;
  lightningBolts: number;
}

export function lifeBudget(quality: WarmQuality): LifeBudget {
  if (quality === "lite") {
    return {
      peoplePerIsland: 1,
      maxPeople: 4,
      boats: 1,
      birds: 5,
      lotusPerIsland: 4,
      maxLotus: 12,
      rain: 160,
      lanterns: 12,
      nagaSegments: 10,
      lightningBolts: 1,
    };
  }
  if (quality === "balanced") {
    return {
      peoplePerIsland: 2,
      maxPeople: 8,
      boats: 2,
      birds: 9,
      lotusPerIsland: 6,
      maxLotus: 22,
      rain: 420,
      lanterns: 22,
      nagaSegments: 13,
      lightningBolts: 2,
    };
  }
  return {
    peoplePerIsland: 3,
    maxPeople: 12,
    boats: 3,
    birds: 14,
    lotusPerIsland: 8,
    maxLotus: 32,
    rain: 780,
    lanterns: 36,
    nagaSegments: 16,
    lightningBolts: 3,
  };
}
