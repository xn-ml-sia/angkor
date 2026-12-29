import {
  Color,
  DirectionalLight,
  Fog,
  FogExp2,
  type Scene,
} from "three";
import type { WatEvent, WatHost, WatModule, WatMood } from "../host";

export interface MoodPalette {
  skyTop: number;
  skyHorizon: number;
  sun: number;
  fog: number;
  water: number;
  shadowTint: number;
}

type Rgb = readonly [number, number, number];

interface Look {
  skyTop: Rgb;
  skyHorizon: Rgb;
  sun: Rgb;
  fog: Rgb;
  water: Rgb;
  shadowTint: Rgb;
}

const MOOD_KEYS = [
  "dawn",
  "gold",
  "storm",
  "rain",
  "night",
  "rainbow",
  "lamps",
  "flash",
] as const;

const BLEND_RATE = 1.8;
const FLASH_DECAY = 7.5;

/** Painted looks inspired by Warm Island mood.js, kept close to Angkor's existing hours. */
const LOOKS = {
  day: {
    skyTop: hexRgb(0x6aa0c8),
    skyHorizon: hexRgb(0xf0d8b0),
    sun: hexRgb(0xfff1d0),
    fog: hexRgb(0xc9d4cc),
    water: hexRgb(0x3f6d72),
    shadowTint: hexRgb(0x856ba3),
  },
  dawn: {
    skyTop: hexRgb(0x4d6d92),
    skyHorizon: hexRgb(0xf0b48a),
    sun: hexRgb(0xffc9a0),
    fog: hexRgb(0xd7b39a),
    water: hexRgb(0x4d6a78),
    shadowTint: hexRgb(0x856b9e),
  },
  gold: {
    skyTop: hexRgb(0x3d4a9e),
    skyHorizon: hexRgb(0xffbd52),
    sun: hexRgb(0xff993d),
    fog: hexRgb(0xf5a87a),
    water: hexRgb(0x8c8591),
    shadowTint: hexRgb(0x805c8f),
  },
  storm: {
    skyTop: hexRgb(0x1c2640),
    skyHorizon: hexRgb(0x808f8a),
    sun: hexRgb(0x1a1a1a),
    fog: hexRgb(0x576673),
    water: hexRgb(0x2b5961),
    shadowTint: hexRgb(0x575c7a),
  },
  night: {
    skyTop: hexRgb(0x060b2b),
    skyHorizon: hexRgb(0x3d4580),
    sun: hexRgb(0x4d4d5c),
    fog: hexRgb(0x26294d),
    water: hexRgb(0x122b47),
    shadowTint: hexRgb(0x333361),
  },
} as const satisfies Record<string, Look>;

const scratch = new Color();

function hexRgb(hex: number): Rgb {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixRgb(a: Rgb, b: Rgb, t: number): [number, number, number] {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

function rgbToHex(rgb: Rgb): number {
  const r = Math.round(clamp01(rgb[0]) * 255);
  const g = Math.round(clamp01(rgb[1]) * 255);
  const b = Math.round(clamp01(rgb[2]) * 255);
  return (r << 16) | (g << 8) | b;
}

function emptyMood(): WatMood {
  return {
    dawn: 0,
    gold: 0,
    storm: 0,
    rain: 0,
    night: 0,
    rainbow: 0,
    lamps: 0,
    flash: 0,
  };
}

function copyMood(target: WatMood, source: WatMood): void {
  for (const key of MOOD_KEYS) {
    target[key] = clamp01(source[key]);
  }
}

function applyEvent(target: WatMood, event: WatEvent): void {
  switch (event) {
    case "clear":
      copyMood(target, emptyMood());
      break;
    case "storm":
      target.storm = 1;
      target.rain = 1;
      target.dawn = 0;
      target.gold = 0;
      target.rainbow = 0;
      target.flash = 1;
      break;
    case "rain":
      target.rain = 1;
      target.storm = Math.max(target.storm, 0.42);
      target.rainbow = 0;
      target.flash = 0;
      break;
    case "night":
      target.night = 1;
      target.lamps = 1;
      target.dawn = 0;
      target.gold = 0;
      target.storm = 0;
      target.rain = 0;
      target.rainbow = 0;
      target.flash = 0;
      break;
    case "dawn":
      target.dawn = 1;
      target.gold = 0;
      target.night = 0;
      target.storm = 0;
      target.rain = 0;
      target.rainbow = 0;
      target.lamps = 0;
      target.flash = 0;
      break;
    case "evening":
      target.gold = 1;
      target.dawn = 0;
      target.night = 0;
      target.storm = 0;
      target.rain = 0;
      target.flash = 0;
      break;
    case "lanterns":
      target.lamps = 1;
      break;
    case "rainbow":
      target.rainbow = 1;
      target.storm = 0;
      target.rain = Math.min(target.rain, 0.2);
      target.gold = Math.max(target.gold, 0.55);
      target.night = 0;
      target.flash = 0;
      break;
    case "naga":
      break;
  }
}

function blendLook(mood: WatMood): Look {
  const dawn = clamp01(mood.dawn);
  const gold = clamp01(mood.gold);
  const storm = clamp01(mood.storm);
  const rain = clamp01(mood.rain);
  const night = clamp01(mood.night);
  const rainbow = clamp01(mood.rainbow);
  const lamps = clamp01(mood.lamps);
  const flash = clamp01(mood.flash);

  const mixChannel = (key: keyof Look): [number, number, number] => {
    let rgb = mixRgb(LOOKS.day[key], LOOKS.dawn[key], dawn);
    rgb = mixRgb(rgb, LOOKS.gold[key], gold);
    rgb = mixRgb(rgb, LOOKS.storm[key], storm * (1 - 0.45 * night));
    rgb = mixRgb(rgb, LOOKS.storm[key], rain * 0.55 * (1 - storm));
    rgb = mixRgb(rgb, LOOKS.night[key], night * (1 - 0.25 * storm));
    return rgb;
  };

  const skyTop = mixChannel("skyTop");
  const skyHorizon = mixChannel("skyHorizon");
  const sun = mixChannel("sun");
  const fog = mixChannel("fog");
  const water = mixChannel("water");
  const shadowTint = mixChannel("shadowTint");

  if (rainbow > 0) {
    skyHorizon[0] = mix(skyHorizon[0], 1, rainbow * 0.18);
    skyHorizon[1] = mix(skyHorizon[1], 0.72, rainbow * 0.12);
    sun[0] = mix(sun[0], 1, rainbow * 0.2);
    fog[0] = mix(fog[0], 0.95, rainbow * 0.15);
  }
  if (lamps > 0) {
    skyHorizon[0] = mix(skyHorizon[0], 1, lamps * 0.08);
    skyHorizon[1] = mix(skyHorizon[1], 0.7, lamps * 0.06);
    fog[0] = mix(fog[0], 0.72, lamps * 0.1);
    water[0] = mix(water[0], 0.28, lamps * 0.08);
  }
  if (flash > 0) {
    const lift = flash * 0.85;
    skyTop[0] = mix(skyTop[0], 1, lift);
    skyTop[1] = mix(skyTop[1], 1, lift);
    skyTop[2] = mix(skyTop[2], 1, lift);
    skyHorizon[0] = mix(skyHorizon[0], 1, lift);
    skyHorizon[1] = mix(skyHorizon[1], 1, lift);
    skyHorizon[2] = mix(skyHorizon[2], 1, lift);
    sun[0] = mix(sun[0], 1, lift);
    sun[1] = mix(sun[1], 1, lift);
    sun[2] = mix(sun[2], 1, lift);
    fog[0] = mix(fog[0], 1, lift);
    fog[1] = mix(fog[1], 1, lift);
    fog[2] = mix(fog[2], 1, lift);
  }

  return { skyTop, skyHorizon, sun, fog, water, shadowTint };
}

export function moodPalette(mood: WatMood): MoodPalette {
  const look = blendLook(mood);
  return {
    skyTop: rgbToHex(look.skyTop),
    skyHorizon: rgbToHex(look.skyHorizon),
    sun: rgbToHex(look.sun),
    fog: rgbToHex(look.fog),
    water: rgbToHex(look.water),
    shadowTint: rgbToHex(look.shadowTint),
  };
}

function applyPalette(
  scene: Scene,
  palette: MoodPalette,
  mood: WatMood,
  shadowLights: DirectionalLight[],
): void {
  if (scene.background instanceof Color) {
    scene.background.set(palette.skyHorizon);
  } else {
    scene.background = new Color(palette.skyHorizon);
  }

  if (scene.fog instanceof Fog || scene.fog instanceof FogExp2) {
    scene.fog.color.set(palette.fog);
  }

  scratch.set(palette.sun);
  const intensity = mix(2.15, 0.55, clamp01(mood.night) * 0.85 + clamp01(mood.storm) * 0.55);
  for (const light of shadowLights) {
    light.color.copy(scratch);
    light.intensity = intensity;
  }
}

function ensureMood(mood: WatMood): void {
  for (const key of MOOD_KEYS) {
    mood[key] = Number.isFinite(mood[key]) ? clamp01(mood[key]) : 0;
  }
}

export function createMood(host: WatHost): WatModule {
  ensureMood(host.mood);
  ensureMood(host.targetMood);

  const shadowLights: DirectionalLight[] = [];
  host.scene.traverse((object) => {
    if (object instanceof DirectionalLight && object.castShadow) {
      shadowLights.push(object);
    }
  });

  const unsubscribe = host.on((event) => {
    applyEvent(host.targetMood, event);
    if (event === "storm") {
      host.mood.flash = 1;
      host.sound("thunder");
    } else if (event === "rain") {
      host.sound("rain");
    } else if (event === "evening") {
      host.sound("evening");
    } else if (event === "lanterns" || event === "night") {
      host.sound("lantern");
    }
  });

  return {
    update(_time: number, dt: number): void {
      const step = Math.max(0, dt);
      const blend = 1 - Math.exp(-step * BLEND_RATE);
      for (const key of MOOD_KEYS) {
        if (key === "flash") continue;
        host.mood[key] = mix(host.mood[key], host.targetMood[key], blend);
        host.mood[key] = clamp01(host.mood[key]);
        host.targetMood[key] = clamp01(host.targetMood[key]);
      }

      host.targetMood.flash = mix(host.targetMood.flash, 0, 1 - Math.exp(-step * FLASH_DECAY));
      host.mood.flash = mix(host.mood.flash, host.targetMood.flash, 1 - Math.exp(-step * FLASH_DECAY));
      if (host.mood.flash < 0.002) host.mood.flash = 0;
      if (host.targetMood.flash < 0.002) host.targetMood.flash = 0;

      applyPalette(host.scene, moodPalette(host.mood), host.mood, shadowLights);
    },
    dispose(): void {
      unsubscribe();
    },
  };
}
