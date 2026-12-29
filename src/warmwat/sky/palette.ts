import { Color } from "three";
import type { WatMood } from "../host";

export interface SkyPalette {
  zenith: Color;
  horizon: Color;
  cloudLit: Color;
  cloudShade: Color;
  star: Color;
  cover: number;
  cloudAmount: number;
  starAmount: number;
  rainbowAmount: number;
  flash: number;
}

const DAY_ZENITH = new Color(0x3f6f96);
const DAY_HORIZON = new Color(0xf0b15e);
const DAY_CLOUD_LIT = new Color(0xf4efe4);
const DAY_CLOUD_SHADE = new Color(0xc5d0dc);

const DAWN_ZENITH = new Color(0x4d6d92);
const DAWN_HORIZON = new Color(0xf0b48a);
const DAWN_CLOUD_LIT = new Color(0xffd2b0);
const DAWN_CLOUD_SHADE = new Color(0xb07a88);

const GOLD_ZENITH = new Color(0x3d78a8);
const GOLD_HORIZON = new Color(0xf0c07a);
const GOLD_CLOUD_LIT = new Color(0xffd39a);
const GOLD_CLOUD_SHADE = new Color(0xc47a58);

const STORM_ZENITH = new Color(0x1c2433);
const STORM_HORIZON = new Color(0x6a7380);
const STORM_CLOUD_LIT = new Color(0x8b939c);
const STORM_CLOUD_SHADE = new Color(0x3a4250);

const NIGHT_ZENITH = new Color(0x07122c);
const NIGHT_HORIZON = new Color(0x24365c);
const NIGHT_CLOUD_LIT = new Color(0x8ea0d4);
const NIGHT_CLOUD_SHADE = new Color(0x3a4578);

const STAR = new Color(0xf4f0dc);

function mixMood(target: Color, from: Color, to: Color, amount: number): void {
  target.copy(from).lerp(to, clamp01(amount));
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function moodCover(mood: WatMood): number {
  return clamp01(
    Math.max(
      mood.night,
      mood.storm * 0.92,
      mood.rain * 0.55,
      mood.dawn * 0.42,
      mood.gold * 0.28,
      mood.flash * 0.35,
    ),
  );
}

export function paintPalette(mood: WatMood, out: SkyPalette): SkyPalette {
  mixMood(out.zenith, DAY_ZENITH, DAWN_ZENITH, mood.dawn);
  mixMood(out.horizon, DAY_HORIZON, DAWN_HORIZON, mood.dawn);
  mixMood(out.cloudLit, DAY_CLOUD_LIT, DAWN_CLOUD_LIT, mood.dawn);
  mixMood(out.cloudShade, DAY_CLOUD_SHADE, DAWN_CLOUD_SHADE, mood.dawn);

  out.zenith.lerp(GOLD_ZENITH, mood.gold);
  out.horizon.lerp(GOLD_HORIZON, mood.gold);
  out.cloudLit.lerp(GOLD_CLOUD_LIT, mood.gold);
  out.cloudShade.lerp(GOLD_CLOUD_SHADE, mood.gold);

  const storm = mood.storm * (1 - 0.4 * mood.night);
  out.zenith.lerp(STORM_ZENITH, storm);
  out.horizon.lerp(STORM_HORIZON, storm);
  out.cloudLit.lerp(STORM_CLOUD_LIT, storm);
  out.cloudShade.lerp(STORM_CLOUD_SHADE, storm);

  const night = mood.night * (1 - 0.22 * mood.storm);
  out.zenith.lerp(NIGHT_ZENITH, night);
  out.horizon.lerp(NIGHT_HORIZON, night);
  out.cloudLit.lerp(NIGHT_CLOUD_LIT, night);
  out.cloudShade.lerp(NIGHT_CLOUD_SHADE, night);

  out.star.copy(STAR);
  out.cover = moodCover(mood);
  out.cloudAmount = clamp01(0.18 + mood.storm * 0.82 + mood.rain * 0.45 + mood.night * 0.55 + mood.dawn * 0.2);
  out.starAmount = clamp01(mood.night * (1 - mood.storm * 0.75) * (1 - mood.rain * 0.35));
  out.rainbowAmount = clamp01(mood.rainbow * (1 - mood.night) * (1 - mood.storm * 0.85));
  out.flash = clamp01(mood.flash);
  return out;
}

export function createPalette(): SkyPalette {
  return {
    zenith: DAY_ZENITH.clone(),
    horizon: DAY_HORIZON.clone(),
    cloudLit: DAY_CLOUD_LIT.clone(),
    cloudShade: DAY_CLOUD_SHADE.clone(),
    star: STAR.clone(),
    cover: 0,
    cloudAmount: 0.18,
    starAmount: 0,
    rainbowAmount: 0,
    flash: 0,
  };
}
