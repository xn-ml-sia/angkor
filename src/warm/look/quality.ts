import type { WarmQuality } from "../contract";

export interface LookQuality {
  pixelRatio: number;
  waterSegments: number;
  reflectionScale: number;
  reflectionEvery: number;
  landMapSize: number;
  shadowMapSize: number;
  bloomLevels: number;
  rainCount: number;
  strokeSize: number;
  anisotropy: number;
  shadows: boolean;
}

export const LOOK_QUALITY: Record<WarmQuality, LookQuality> = {
  high: {
    pixelRatio: 2,
    waterSegments: 280,
    reflectionScale: 0.7,
    reflectionEvery: 1,
    landMapSize: 512,
    shadowMapSize: 2048,
    bloomLevels: 5,
    rainCount: 900,
    strokeSize: 512,
    anisotropy: 8,
    shadows: true,
  },
  balanced: {
    pixelRatio: 1.5,
    waterSegments: 180,
    reflectionScale: 0.48,
    reflectionEvery: 2,
    landMapSize: 256,
    shadowMapSize: 1024,
    bloomLevels: 4,
    rainCount: 480,
    strokeSize: 256,
    anisotropy: 4,
    shadows: true,
  },
  lite: {
    pixelRatio: 1,
    waterSegments: 110,
    reflectionScale: 0.3,
    reflectionEvery: 3,
    landMapSize: 128,
    shadowMapSize: 512,
    bloomLevels: 3,
    rainCount: 180,
    strokeSize: 256,
    anisotropy: 2,
    shadows: false,
  },
};
