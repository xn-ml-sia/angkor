export type TimeOfDayId = "dawn" | "golden" | "noon" | "dusk";

export interface TimeOfDayPreset {
  id: TimeOfDayId;
  label: string;
  sunColor: number;
  sunIntensity: number;
  sunElevation: number;
  sunAzimuth: number;
  skyZenith: number;
  skyHorizon: number;
  skyLow: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  hemisphereSky: number;
  hemisphereGround: number;
  hemisphereIntensity: number;
  ambientColor: number;
  ambientIntensity: number;
  fillColor: number;
  fillIntensity: number;
  waterColor: number;
}

export const TIME_OF_DAY: Record<TimeOfDayId, TimeOfDayPreset> = {
  dawn: {
    id: "dawn",
    label: "Dawn",
    sunColor: 0xffc9a0,
    sunIntensity: 1.55,
    sunElevation: 0.16,
    sunAzimuth: Math.PI * 1.08,
    skyZenith: 0x4d6d92,
    skyHorizon: 0xf0b48a,
    skyLow: 0x6a5a78,
    fogColor: 0xd7b39a,
    fogNear: 380,
    fogFar: 4200,
    hemisphereSky: 0x9bb4d4,
    hemisphereGround: 0x6a5340,
    hemisphereIntensity: 0.62,
    ambientColor: 0x8ea0b8,
    ambientIntensity: 0.2,
    fillColor: 0x7f93b5,
    fillIntensity: 0.34,
    waterColor: 0x4d6a78,
  },
  golden: {
    id: "golden",
    label: "Golden",
    sunColor: 0xffb15a,
    sunIntensity: 2.35,
    sunElevation: 0.2,
    sunAzimuth: Math.PI * 0.08,
    skyZenith: 0x3d78a8,
    skyHorizon: 0xf0c07a,
    skyLow: 0xd9844c,
    fogColor: 0xe0b07a,
    fogNear: 900,
    fogFar: 7200,
    hemisphereSky: 0x7ea0b8,
    hemisphereGround: 0x7a5438,
    hemisphereIntensity: 0.58,
    ambientColor: 0x6d7f92,
    ambientIntensity: 0.16,
    fillColor: 0x6f8eaa,
    fillIntensity: 0.28,
    waterColor: 0x3f6d72,
  },
  noon: {
    id: "noon",
    label: "Noon",
    sunColor: 0xfff4dc,
    sunIntensity: 2.05,
    sunElevation: 1.12,
    sunAzimuth: Math.PI * 0.18,
    skyZenith: 0x6aa0c8,
    skyHorizon: 0xd5e4ea,
    skyLow: 0xb7c8c4,
    fogColor: 0xc5d4d2,
    fogNear: 700,
    fogFar: 5200,
    hemisphereSky: 0xe7f0ea,
    hemisphereGround: 0x6d5a43,
    hemisphereIntensity: 0.74,
    ambientColor: 0xf2eadc,
    ambientIntensity: 0.22,
    fillColor: 0xd5e4ef,
    fillIntensity: 0.38,
    waterColor: 0x4d6a66,
  },
  dusk: {
    id: "dusk",
    label: "Dusk",
    sunColor: 0xff7a4a,
    sunIntensity: 1.7,
    sunElevation: 0.12,
    sunAzimuth: Math.PI * 0.02,
    skyZenith: 0x243656,
    skyHorizon: 0xe07858,
    skyLow: 0x4a2f4a,
    fogColor: 0xb56a62,
    fogNear: 340,
    fogFar: 3800,
    hemisphereSky: 0x6a5a88,
    hemisphereGround: 0x4a342c,
    hemisphereIntensity: 0.5,
    ambientColor: 0x6a5878,
    ambientIntensity: 0.18,
    fillColor: 0x4d5f88,
    fillIntensity: 0.3,
    waterColor: 0x3d5460,
  },
};

export const TIME_OF_DAY_LIST = Object.values(TIME_OF_DAY);
