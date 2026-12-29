import { Color, SRGBColorSpace, Vector3 } from "three";
import type { MoodDials } from "../contract";

export interface MoodPaint {
  shadeMul: Color;
  shadeAdd: Color;
  halfMul: Color;
  halfAdd: Color;
  litMul: Color;
  topMul: Color;
  skyZenith: Color;
  skyMid: Color;
  skyHorizon: Color;
  sunColor: Color;
  cloudLight: Color;
  cloudDark: Color;
  waterDeep: Color;
  waterMid: Color;
  waterShallow: Color;
  waterFoam: Color;
  fog: Color;
  fogSun: Color;
  sunDir: Vector3;
  sunIntensity: number;
  hemiSky: Color;
  hemiGround: Color;
  hemiIntensity: number;
  ambient: Color;
  ambientIntensity: number;
  fillColor: Color;
  fillIntensity: number;
  waveAmp: number;
  clouds: number;
  stars: number;
  moon: number;
  wet: number;
  fogDensity: number;
}

interface MoodKey {
  shadeMul: [number, number, number];
  shadeAdd: [number, number, number];
  halfMul: [number, number, number];
  halfAdd: [number, number, number];
  litMul: [number, number, number];
  topMul: [number, number, number];
  skyZenith: [number, number, number];
  skyMid: [number, number, number];
  skyHorizon: [number, number, number];
  sunColor: [number, number, number];
  cloudLight: [number, number, number];
  cloudDark: [number, number, number];
  waterDeep: [number, number, number];
  waterMid: [number, number, number];
  waterShallow: [number, number, number];
  waterFoam: [number, number, number];
  fog: [number, number, number];
  fogSun: [number, number, number];
  sunDir: [number, number, number];
  sunIntensity: number;
  hemiSky: [number, number, number];
  hemiGround: [number, number, number];
  hemiIntensity: number;
  ambient: [number, number, number];
  ambientIntensity: number;
  fillColor: [number, number, number];
  fillIntensity: number;
  waveAmp: number;
  clouds: number;
  stars: number;
  moon: number;
  wet: number;
  fogDensity: number;
}

const DAY: MoodKey = {
  shadeMul: [0.52, 0.42, 0.64],
  shadeAdd: [0.04, 0.02, 0.08],
  halfMul: [0.83, 0.72, 0.79],
  halfAdd: [0.02, 0.006, 0.035],
  litMul: [1.07, 1.03, 0.95],
  topMul: [1.11, 1.1, 1.0],
  skyZenith: [0.12, 0.42, 0.78],
  skyMid: [0.28, 0.68, 0.9],
  skyHorizon: [0.98, 0.88, 0.72],
  sunColor: [0.95, 0.78, 0.5],
  cloudLight: [1.0, 0.965, 0.9],
  cloudDark: [0.55, 0.65, 0.85],
  waterDeep: [0.02, 0.28, 0.46],
  waterMid: [0.04, 0.48, 0.58],
  waterShallow: [0.18, 0.72, 0.68],
  waterFoam: [0.99, 0.955, 0.89],
  fog: [0.8, 0.84, 0.8],
  fogSun: [1.0, 0.9, 0.72],
  sunDir: [-0.62, 0.7, 0.36],
  sunIntensity: 1.55,
  hemiSky: [0.55, 0.74, 0.92],
  hemiGround: [0.55, 0.4, 0.28],
  hemiIntensity: 0.72,
  ambient: [0.55, 0.62, 0.7],
  ambientIntensity: 0.22,
  fillColor: [0.55, 0.68, 0.82],
  fillIntensity: 0.28,
  waveAmp: 0.045,
  clouds: 1,
  stars: 0,
  moon: 0,
  wet: 0,
  fogDensity: 0.0035,
};

const DAWN: MoodKey = {
  ...DAY,
  shadeMul: [0.52, 0.42, 0.62],
  shadeAdd: [0.09, 0.05, 0.1],
  halfMul: [0.84, 0.7, 0.76],
  halfAdd: [0.05, 0.02, 0.05],
  litMul: [1.1, 0.98, 0.86],
  topMul: [1.16, 1.04, 0.9],
  skyZenith: [0.3, 0.42, 0.74],
  skyMid: [0.95, 0.6, 0.64],
  skyHorizon: [1.0, 0.82, 0.54],
  sunColor: [1.0, 0.66, 0.36],
  cloudLight: [1.0, 0.86, 0.7],
  cloudDark: [0.7, 0.48, 0.7],
  waterDeep: [0.19, 0.36, 0.46],
  waterMid: [0.28, 0.46, 0.53],
  waterShallow: [0.42, 0.62, 0.62],
  waterFoam: [1.0, 0.93, 0.84],
  fog: [0.95, 0.78, 0.7],
  fogSun: [1.0, 0.84, 0.6],
  sunDir: [-0.3, 0.28, -0.88],
  sunIntensity: 1.15,
  hemiSky: [0.95, 0.62, 0.58],
  hemiGround: [0.42, 0.28, 0.26],
  hemiIntensity: 0.58,
  ambientIntensity: 0.2,
  fillColor: [0.7, 0.5, 0.62],
  waveAmp: 0.038,
  fogDensity: 0.012,
};

const GOLD: MoodKey = {
  ...DAY,
  shadeMul: [0.5, 0.36, 0.56],
  shadeAdd: [0.07, 0.025, 0.09],
  halfMul: [0.86, 0.66, 0.66],
  halfAdd: [0.05, 0.015, 0.03],
  litMul: [1.16, 0.98, 0.74],
  topMul: [1.24, 1.05, 0.76],
  skyZenith: [0.23, 0.27, 0.62],
  skyMid: [0.95, 0.45, 0.47],
  skyHorizon: [1.0, 0.74, 0.32],
  sunColor: [1.0, 0.6, 0.24],
  cloudLight: [1.0, 0.78, 0.48],
  cloudDark: [0.56, 0.32, 0.58],
  waterDeep: [0.15, 0.23, 0.41],
  waterMid: [0.3, 0.33, 0.5],
  waterShallow: [0.55, 0.52, 0.57],
  waterFoam: [1.0, 0.92, 0.78],
  fog: [0.96, 0.66, 0.48],
  fogSun: [1.0, 0.78, 0.42],
  sunDir: [-0.62, 0.28, -0.7],
  sunIntensity: 1.35,
  hemiSky: [0.95, 0.52, 0.38],
  hemiGround: [0.42, 0.24, 0.18],
  hemiIntensity: 0.55,
  fillColor: [0.72, 0.42, 0.38],
  waveAmp: 0.04,
  fogDensity: 0.009,
};

const STORM: MoodKey = {
  ...DAY,
  shadeMul: [0.34, 0.36, 0.48],
  shadeAdd: [0.03, 0.04, 0.07],
  halfMul: [0.48, 0.5, 0.6],
  halfAdd: [0.03, 0.045, 0.07],
  litMul: [0.66, 0.68, 0.74],
  topMul: [0.74, 0.76, 0.8],
  skyZenith: [0.11, 0.15, 0.25],
  skyMid: [0.22, 0.3, 0.4],
  skyHorizon: [0.5, 0.56, 0.54],
  sunColor: [0.18, 0.2, 0.22],
  cloudLight: [0.46, 0.5, 0.54],
  cloudDark: [0.22, 0.26, 0.33],
  waterDeep: [0.045, 0.125, 0.18],
  waterMid: [0.08, 0.2, 0.25],
  waterShallow: [0.17, 0.35, 0.38],
  waterFoam: [0.8, 0.86, 0.86],
  fog: [0.34, 0.4, 0.45],
  fogSun: [0.44, 0.49, 0.52],
  sunDir: [-0.35, 0.9, 0.25],
  sunIntensity: 0.42,
  hemiSky: [0.32, 0.38, 0.46],
  hemiGround: [0.18, 0.2, 0.22],
  hemiIntensity: 0.48,
  ambient: [0.28, 0.32, 0.38],
  ambientIntensity: 0.28,
  fillColor: [0.3, 0.36, 0.42],
  fillIntensity: 0.22,
  waveAmp: 0.055,
  clouds: 0.2,
  wet: 1,
  fogDensity: 0.012,
};

const NIGHT: MoodKey = {
  ...DAY,
  shadeMul: [0.2, 0.2, 0.38],
  shadeAdd: [0.02, 0.025, 0.075],
  halfMul: [0.31, 0.28, 0.47],
  halfAdd: [0.02, 0.03, 0.075],
  litMul: [0.5, 0.42, 0.58],
  topMul: [0.6, 0.52, 0.68],
  skyZenith: [0.022, 0.045, 0.17],
  skyMid: [0.06, 0.13, 0.33],
  skyHorizon: [0.24, 0.27, 0.5],
  sunColor: [0.3, 0.3, 0.36],
  cloudLight: [0.3, 0.29, 0.44],
  cloudDark: [0.12, 0.13, 0.26],
  waterDeep: [0.018, 0.05, 0.125],
  waterMid: [0.035, 0.09, 0.19],
  waterShallow: [0.07, 0.17, 0.28],
  waterFoam: [0.56, 0.6, 0.7],
  fog: [0.15, 0.16, 0.3],
  fogSun: [0.26, 0.24, 0.38],
  sunDir: [0.36, 0.42, -0.83],
  sunIntensity: 0.28,
  hemiSky: [0.18, 0.22, 0.42],
  hemiGround: [0.12, 0.08, 0.1],
  hemiIntensity: 0.38,
  ambient: [0.16, 0.18, 0.32],
  ambientIntensity: 0.2,
  fillColor: [0.22, 0.24, 0.42],
  fillIntensity: 0.18,
  waveAmp: 0.032,
  clouds: 0.55,
  stars: 1,
  moon: 1,
  fogDensity: 0.01,
};

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mix3(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

function copyKey(target: MoodKey, source: MoodKey): void {
  target.shadeMul = [...source.shadeMul];
  target.shadeAdd = [...source.shadeAdd];
  target.halfMul = [...source.halfMul];
  target.halfAdd = [...source.halfAdd];
  target.litMul = [...source.litMul];
  target.topMul = [...source.topMul];
  target.skyZenith = [...source.skyZenith];
  target.skyMid = [...source.skyMid];
  target.skyHorizon = [...source.skyHorizon];
  target.sunColor = [...source.sunColor];
  target.cloudLight = [...source.cloudLight];
  target.cloudDark = [...source.cloudDark];
  target.waterDeep = [...source.waterDeep];
  target.waterMid = [...source.waterMid];
  target.waterShallow = [...source.waterShallow];
  target.waterFoam = [...source.waterFoam];
  target.fog = [...source.fog];
  target.fogSun = [...source.fogSun];
  target.sunDir = [...source.sunDir];
  target.sunIntensity = source.sunIntensity;
  target.hemiSky = [...source.hemiSky];
  target.hemiGround = [...source.hemiGround];
  target.hemiIntensity = source.hemiIntensity;
  target.ambient = [...source.ambient];
  target.ambientIntensity = source.ambientIntensity;
  target.fillColor = [...source.fillColor];
  target.fillIntensity = source.fillIntensity;
  target.waveAmp = source.waveAmp;
  target.clouds = source.clouds;
  target.stars = source.stars;
  target.moon = source.moon;
  target.wet = source.wet;
  target.fogDensity = source.fogDensity;
}

function blendKey(target: MoodKey, source: MoodKey, t: number): void {
  if (t <= 0) return;
  target.shadeMul = mix3(target.shadeMul, source.shadeMul, t);
  target.shadeAdd = mix3(target.shadeAdd, source.shadeAdd, t);
  target.halfMul = mix3(target.halfMul, source.halfMul, t);
  target.halfAdd = mix3(target.halfAdd, source.halfAdd, t);
  target.litMul = mix3(target.litMul, source.litMul, t);
  target.topMul = mix3(target.topMul, source.topMul, t);
  target.skyZenith = mix3(target.skyZenith, source.skyZenith, t);
  target.skyMid = mix3(target.skyMid, source.skyMid, t);
  target.skyHorizon = mix3(target.skyHorizon, source.skyHorizon, t);
  target.sunColor = mix3(target.sunColor, source.sunColor, t);
  target.cloudLight = mix3(target.cloudLight, source.cloudLight, t);
  target.cloudDark = mix3(target.cloudDark, source.cloudDark, t);
  target.waterDeep = mix3(target.waterDeep, source.waterDeep, t);
  target.waterMid = mix3(target.waterMid, source.waterMid, t);
  target.waterShallow = mix3(target.waterShallow, source.waterShallow, t);
  target.waterFoam = mix3(target.waterFoam, source.waterFoam, t);
  target.fog = mix3(target.fog, source.fog, t);
  target.fogSun = mix3(target.fogSun, source.fogSun, t);
  target.sunDir = mix3(target.sunDir, source.sunDir, t);
  target.sunIntensity = mix(target.sunIntensity, source.sunIntensity, t);
  target.hemiSky = mix3(target.hemiSky, source.hemiSky, t);
  target.hemiGround = mix3(target.hemiGround, source.hemiGround, t);
  target.hemiIntensity = mix(target.hemiIntensity, source.hemiIntensity, t);
  target.ambient = mix3(target.ambient, source.ambient, t);
  target.ambientIntensity = mix(target.ambientIntensity, source.ambientIntensity, t);
  target.fillColor = mix3(target.fillColor, source.fillColor, t);
  target.fillIntensity = mix(target.fillIntensity, source.fillIntensity, t);
  target.waveAmp = mix(target.waveAmp, source.waveAmp, t);
  target.clouds = mix(target.clouds, source.clouds, t);
  target.stars = mix(target.stars, source.stars, t);
  target.moon = mix(target.moon, source.moon, t);
  target.wet = mix(target.wet, source.wet, t);
  target.fogDensity = mix(target.fogDensity, source.fogDensity, t);
}

function setColor(target: Color, rgb: [number, number, number]): void {
  // Mood tables are authored as display colours, matching Warm Island.
  target.setRGB(rgb[0], rgb[1], rgb[2], SRGBColorSpace);
}

export function createMoodPaint(): MoodPaint {
  return {
    shadeMul: new Color(),
    shadeAdd: new Color(),
    halfMul: new Color(),
    halfAdd: new Color(),
    litMul: new Color(),
    topMul: new Color(),
    skyZenith: new Color(),
    skyMid: new Color(),
    skyHorizon: new Color(),
    sunColor: new Color(),
    cloudLight: new Color(),
    cloudDark: new Color(),
    waterDeep: new Color(),
    waterMid: new Color(),
    waterShallow: new Color(),
    waterFoam: new Color(),
    fog: new Color(),
    fogSun: new Color(),
    sunDir: new Vector3(),
    sunIntensity: 1,
    hemiSky: new Color(),
    hemiGround: new Color(),
    hemiIntensity: 1,
    ambient: new Color(),
    ambientIntensity: 0.2,
    fillColor: new Color(),
    fillIntensity: 0.3,
    waveAmp: 0.045,
    clouds: 1,
    stars: 0,
    moon: 0,
    wet: 0,
    fogDensity: 0.0035,
  };
}

const scratch: MoodKey = { ...DAY };

export function blendMood(dials: MoodDials, out: MoodPaint): void {
  const dawn = clamp01(dials.dawn);
  const gold = clamp01(dials.gold);
  const storm = clamp01(dials.storm);
  const night = clamp01(dials.night);
  const rain = clamp01(dials.rain);
  const lamps = clamp01(dials.lamps);
  const flash = clamp01(dials.flash);

  copyKey(scratch, DAY);
  blendKey(scratch, DAWN, dawn);
  blendKey(scratch, GOLD, gold);
  blendKey(scratch, STORM, storm * (1 - 0.45 * night));
  blendKey(scratch, NIGHT, night * (1 - 0.25 * storm));

  scratch.wet = Math.max(scratch.wet, rain);
  scratch.waveAmp += rain * 0.03 + storm * 0.02;
  scratch.fogDensity += rain * 0.008;
  scratch.sunIntensity += flash * 1.8;
  scratch.hemiIntensity += flash * 0.8;
  scratch.ambientIntensity += flash * 0.45;
  if (flash > 0) {
    scratch.skyHorizon = mix3(scratch.skyHorizon, [0.75, 0.82, 1], flash * 0.55);
    scratch.fog = mix3(scratch.fog, [0.7, 0.78, 0.95], flash * 0.4);
  }
  if (lamps > 0) {
    scratch.hemiGround = mix3(scratch.hemiGround, [0.55, 0.28, 0.12], lamps * 0.35);
  }

  const len = Math.hypot(scratch.sunDir[0], scratch.sunDir[1], scratch.sunDir[2]) || 1;
  scratch.sunDir = [scratch.sunDir[0] / len, scratch.sunDir[1] / len, scratch.sunDir[2] / len];

  setColor(out.shadeMul, scratch.shadeMul);
  setColor(out.shadeAdd, scratch.shadeAdd);
  setColor(out.halfMul, scratch.halfMul);
  setColor(out.halfAdd, scratch.halfAdd);
  setColor(out.litMul, scratch.litMul);
  setColor(out.topMul, scratch.topMul);
  setColor(out.skyZenith, scratch.skyZenith);
  setColor(out.skyMid, scratch.skyMid);
  setColor(out.skyHorizon, scratch.skyHorizon);
  setColor(out.sunColor, scratch.sunColor);
  setColor(out.cloudLight, scratch.cloudLight);
  setColor(out.cloudDark, scratch.cloudDark);
  setColor(out.waterDeep, scratch.waterDeep);
  setColor(out.waterMid, scratch.waterMid);
  setColor(out.waterShallow, scratch.waterShallow);
  setColor(out.waterFoam, scratch.waterFoam);
  setColor(out.fog, scratch.fog);
  setColor(out.fogSun, scratch.fogSun);
  out.sunDir.set(scratch.sunDir[0], scratch.sunDir[1], scratch.sunDir[2]);
  out.sunIntensity = scratch.sunIntensity;
  setColor(out.hemiSky, scratch.hemiSky);
  setColor(out.hemiGround, scratch.hemiGround);
  out.hemiIntensity = scratch.hemiIntensity;
  setColor(out.ambient, scratch.ambient);
  out.ambientIntensity = scratch.ambientIntensity;
  setColor(out.fillColor, scratch.fillColor);
  out.fillIntensity = scratch.fillIntensity;
  out.waveAmp = scratch.waveAmp;
  out.clouds = scratch.clouds;
  out.stars = scratch.stars * (1 - storm);
  out.moon = scratch.moon * (1 - storm);
  out.wet = scratch.wet;
  out.fogDensity = scratch.fogDensity;
}

export function cloneDials(dials: MoodDials): MoodDials {
  return {
    dawn: dials.dawn,
    gold: dials.gold,
    storm: dials.storm,
    night: dials.night,
    rain: dials.rain,
    rainbow: dials.rainbow,
    lamps: dials.lamps,
    flash: dials.flash,
  };
}
