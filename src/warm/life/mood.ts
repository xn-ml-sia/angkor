import { DAY_MOOD, type MoodDials, type WarmEvent } from "../contract";
import { approach, clamp } from "./math";

export type TimeOfDay = "day" | "dawn" | "evening" | "night";

const TIME_RATE = 1.35;
const WEATHER_RATE = 1.8;
const FLASH_DECAY = 7.5;

function copyMood(source: MoodDials): MoodDials {
  return {
    dawn: source.dawn,
    gold: source.gold,
    storm: source.storm,
    night: source.night,
    rain: source.rain,
    rainbow: source.rainbow,
    lamps: source.lamps,
    flash: source.flash,
  };
}

export class MoodDriver {
  readonly current: MoodDials = copyMood(DAY_MOOD);
  private readonly target: MoodDials = copyMood(DAY_MOOD);
  time: TimeOfDay = "day";
  stormLeft = 0;
  rainLeft = 0;
  rainbowLeft = 0;
  lanternGlow = 0;

  snapshot(): MoodDials {
    return copyMood(this.current);
  }

  reset(): void {
    Object.assign(this.current, DAY_MOOD);
    Object.assign(this.target, DAY_MOOD);
    this.time = "day";
    this.stormLeft = 0;
    this.rainLeft = 0;
    this.rainbowLeft = 0;
    this.lanternGlow = 0;
  }

  trigger(event: WarmEvent): void {
    if (event === "dawn") {
      this.time = "dawn";
      this.rainbowLeft = 0;
    } else if (event === "evening") {
      this.time = "evening";
    } else if (event === "night") {
      this.time = "night";
      this.lanternGlow = Math.max(this.lanternGlow, 0.55);
    } else if (event === "storm") {
      this.stormLeft = Math.max(this.stormLeft, 14);
      this.rainLeft = Math.max(this.rainLeft, 16);
      this.rainbowLeft = 0;
    } else if (event === "rain") {
      this.rainLeft = Math.max(this.rainLeft, 12);
      this.rainbowLeft = 0;
    } else if (event === "rainbow") {
      this.rainbowLeft = Math.max(this.rainbowLeft, 8);
    } else if (event === "lanterns") {
      this.lanternGlow = 1;
      if (this.time === "day" || this.time === "dawn") this.time = "evening";
    }
    this.refreshTargets();
  }

  strike(amount: number): void {
    this.current.flash = Math.max(this.current.flash, clamp(amount));
  }

  update(dt: number): void {
    if (this.stormLeft > 0) this.stormLeft = Math.max(0, this.stormLeft - dt);
    if (this.rainLeft > 0) this.rainLeft = Math.max(0, this.rainLeft - dt);
    if (this.rainbowLeft > 0) this.rainbowLeft = Math.max(0, this.rainbowLeft - dt);
    if (this.lanternGlow > 0 && this.time !== "night" && this.time !== "evening") {
      this.lanternGlow = Math.max(0, this.lanternGlow - dt * 0.08);
    }
    this.refreshTargets();

    this.current.dawn = approach(this.current.dawn, this.target.dawn, dt, TIME_RATE);
    this.current.gold = approach(this.current.gold, this.target.gold, dt, TIME_RATE);
    this.current.night = approach(this.current.night, this.target.night, dt, TIME_RATE);
    this.current.storm = approach(this.current.storm, this.target.storm, dt, WEATHER_RATE);
    this.current.rain = approach(this.current.rain, this.target.rain, dt, WEATHER_RATE);
    this.current.rainbow = approach(this.current.rainbow, this.target.rainbow, dt, 1.6);
    this.current.lamps = approach(this.current.lamps, this.target.lamps, dt, 1.5);
    this.current.flash = approach(this.current.flash, 0, dt, FLASH_DECAY);
    if (this.current.flash < 0.01) this.current.flash = 0;
  }

  private refreshTargets(): void {
    this.target.dawn = this.time === "dawn" ? 1 : 0;
    this.target.gold = this.time === "evening" ? 1 : this.time === "night" ? 0.18 : 0;
    this.target.night = this.time === "night" ? 1 : 0;

    const storming = this.stormLeft > 0;
    const raining = this.rainLeft > 0 || storming;
    this.target.storm = storming ? 1 : raining ? 0.38 : 0;
    this.target.rain = raining ? 1 : 0;

    const canBow =
      this.rainbowLeft > 0 && this.target.night < 0.2 && this.target.storm < 0.45;
    this.target.rainbow = canBow ? 1 : 0;

    let lamps = 0;
    if (this.time === "night") lamps = 1;
    else if (this.time === "evening") lamps = 0.62;
    lamps = Math.max(lamps, this.lanternGlow * 0.85);
    if (storming) lamps = Math.max(lamps, 0.35);
    this.target.lamps = lamps;
    this.target.flash = 0;
  }
}
