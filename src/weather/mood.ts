export type WeatherId = "clear" | "monsoon" | "night";

export interface WeatherMood {
  storm: number;
  rain: number;
  night: number;
  lamps: number;
  flash: number;
}

export interface WeatherMoodRow {
  skyZenith: readonly [number, number, number];
  skyHorizon: readonly [number, number, number];
  skyLow: readonly [number, number, number];
  fog: readonly [number, number, number];
  fogNearScale: number;
  fogFarScale: number;
  sunScale: number;
  hemiScale: number;
  ambientScale: number;
  fillScale: number;
  water: readonly [number, number, number];
  wind: number;
}

export const CLEAR_MOOD: WeatherMood = {
  storm: 0,
  rain: 0,
  night: 0,
  lamps: 0,
  flash: 0,
};

export const WEATHER_TARGETS: Record<WeatherId, WeatherMood> = {
  clear: { ...CLEAR_MOOD },
  monsoon: { storm: 1, rain: 1, night: 0, lamps: 0.12, flash: 0 },
  night: { storm: 0, rain: 0, night: 1, lamps: 1, flash: 0 },
};

export const WEATHER_LIST: Array<{ id: WeatherId; label: string }> = [
  { id: "clear", label: "Clear" },
  { id: "monsoon", label: "Monsoon" },
  { id: "night", label: "Night" },
];

/** Warm Island storm / night rows, remapped onto Angkor's linear colours. */
export const WEATHER_TABLE: Record<"storm" | "night", WeatherMoodRow> = {
  storm: {
    skyZenith: [0.05, 0.07, 0.12],
    skyHorizon: [0.26, 0.3, 0.33],
    skyLow: [0.1, 0.12, 0.16],
    fog: [0.16, 0.19, 0.23],
    fogNearScale: 0.34,
    fogFarScale: 0.4,
    sunScale: 0.2,
    hemiScale: 0.4,
    ambientScale: 0.46,
    fillScale: 0.42,
    water: [0.05, 0.12, 0.16],
    wind: 2.15,
  },
  night: {
    skyZenith: [0.012, 0.02, 0.07],
    skyHorizon: [0.07, 0.1, 0.22],
    skyLow: [0.03, 0.05, 0.12],
    fog: [0.05, 0.07, 0.14],
    fogNearScale: 0.48,
    fogFarScale: 0.55,
    sunScale: 0.045,
    hemiScale: 0.16,
    ambientScale: 0.18,
    fillScale: 0.2,
    water: [0.02, 0.045, 0.1],
    wind: 0.62,
  },
};

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function mixRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

export function hexToRgb(hex: number): [number, number, number] {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

export function rgbToHex(rgb: readonly [number, number, number]): number {
  const r = Math.round(clamp01(rgb[0]) * 255);
  const g = Math.round(clamp01(rgb[1]) * 255);
  const b = Math.round(clamp01(rgb[2]) * 255);
  return (r << 16) | (g << 8) | b;
}

export function copyMood(mood: WeatherMood): WeatherMood {
  return { ...mood };
}

export function moodIsClear(mood: WeatherMood): boolean {
  return (
    mood.storm < 0.002 &&
    mood.rain < 0.002 &&
    mood.night < 0.002 &&
    mood.lamps < 0.002 &&
    mood.flash < 0.002
  );
}

export function blendMood(current: WeatherMood, target: WeatherMood, dt: number, rate = 1.65): WeatherMood {
  const t = 1 - Math.exp(-rate * dt);
  const rainRate = target.rain < current.rain ? 5.4 : rate;
  const rainT = 1 - Math.exp(-rainRate * dt);
  return {
    storm: mix(current.storm, target.storm, t),
    rain: mix(current.rain, target.rain, rainT),
    night: mix(current.night, target.night, t),
    lamps: mix(current.lamps, target.lamps, t),
    flash: current.flash,
  };
}

export function weatherWeight(mood: WeatherMood): { storm: number; night: number } {
  return {
    storm: mood.storm * (1 - 0.45 * mood.night),
    night: mood.night * (1 - 0.25 * mood.storm),
  };
}
