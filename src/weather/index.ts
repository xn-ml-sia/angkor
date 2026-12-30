import { Color, Fog, type PerspectiveCamera, type Scene, Vector3 } from "three";
import type { SkyDome } from "../atmosphere/skyDome";
import type { TimeOfDayPreset } from "../atmosphere/timeOfDay";
import type { LotusRipples } from "../living/lotusRipples";
import type { WindField } from "../living/windField";
import type { ReflectionWater } from "../reconstruction/reflectionWater";
import type { QualityTier } from "../render/quality";
import type { SceneLights } from "../scene/lighting";
import { createLanternRig } from "./lanterns";
import { createLightningRig } from "./lightning";
import {
  blendMood,
  CLEAR_MOOD,
  copyMood,
  hexToRgb,
  mix,
  mixRgb,
  moodIsClear,
  rgbToHex,
  WEATHER_TABLE,
  WEATHER_TARGETS,
  weatherWeight,
  type WeatherId,
  type WeatherMood,
} from "./mood";
import { createRainField } from "./rain";
import { createStarField } from "./stars";

export type { WeatherId, WeatherMood } from "./mood";
export { mountWeatherHud, type WeatherHudHandles } from "./hud";

export interface WeatherHost {
  scene: Scene;
  camera: PerspectiveCamera;
  lights: SceneLights;
  sky: SkyDome;
  water: ReflectionWater;
  wind: WindField;
  ripples: LotusRipples;
}

export interface WeatherSystem {
  groupRain: ReturnType<typeof createRainField>["mesh"];
  setWeather: (id: WeatherId) => void;
  getWeather: () => WeatherId;
  getMood: () => WeatherMood;
  setQuality: (tier: QualityTier) => void;
  setHeights: (groundY: number, waterY: number) => void;
  setEnabled: (enabled: boolean) => void;
  setLanternsEnabled: (enabled: boolean) => void;
  noteAimedLights: () => void;
  strikeNow: () => void;
  update: (dt: number, time: number, preset: TimeOfDayPreset) => void;
  applyAtmosphere: (preset: TimeOfDayPreset) => void;
  dispose: () => void;
}

export function createWeatherSystem(host: WeatherHost): WeatherSystem {
  const rain = createRainField();
  const stars = createStarField();
  const lightning = createLightningRig();
  const lanterns = createLanternRig();
  host.scene.add(rain.mesh, lightning.mesh, lanterns.group);
  host.camera.add(stars.points);

  let weather: WeatherId = "clear";
  let mood = copyMood(CLEAR_MOOD);
  let enabled = true;
  let lanternsEnabled = true;
  let groundY = 0;
  let backlightBase = host.lights.courtyardBacklight.intensity;
  const sanctuary = new Vector3();
  const rainForWeather = () => (weather === "monsoon" ? mood.rain : 0);

  const applySkyAndWater = (preset: TimeOfDayPreset) => {
    if (!enabled || moodIsClear(mood)) {
      host.sky.setWeatherMood(0, 0, 0, 0);
      host.water.setWeather(0, 0, 0);
      host.ripples.setRain(0);
      lanterns.setGlow(0, 0);
      lanterns.group.visible = false;
      stars.setNight(0, 0);
      rain.mesh.visible = false;
      lightning.mesh.visible = false;
      host.wind.setWeatherBoost(1);
      return;
    }

    const weight = weatherWeight(mood);
    const storm = WEATHER_TABLE.storm;
    const night = WEATHER_TABLE.night;
    const stormT = weight.storm;
    const nightT = weight.night;

    let zenith = hexToRgb(preset.skyZenith);
    let horizon = hexToRgb(preset.skyHorizon);
    let low = hexToRgb(preset.skyLow);
    let fogRgb = hexToRgb(preset.fogColor);
    let waterRgb = hexToRgb(preset.waterColor);
    zenith = mixRgb(zenith, storm.skyZenith, stormT);
    horizon = mixRgb(horizon, storm.skyHorizon, stormT);
    low = mixRgb(low, storm.skyLow, stormT);
    fogRgb = mixRgb(fogRgb, storm.fog, stormT);
    waterRgb = mixRgb(waterRgb, storm.water, stormT);
    zenith = mixRgb(zenith, night.skyZenith, nightT);
    horizon = mixRgb(horizon, night.skyHorizon, nightT);
    low = mixRgb(low, night.skyLow, nightT);
    fogRgb = mixRgb(fogRgb, night.fog, nightT);
    waterRgb = mixRgb(waterRgb, night.water, nightT);

    const flash = mood.flash;
    if (flash > 0.01) {
      horizon = mixRgb(horizon, [0.86, 0.9, 1], flash * 0.55);
      fogRgb = mixRgb(fogRgb, [0.72, 0.78, 0.9], flash * 0.4);
    }

    host.scene.background = new Color(rgbToHex(horizon));
    const fog = host.scene.fog;
    if (fog instanceof Fog) {
      fog.color.set(rgbToHex(fogRgb));
      const nearScale = mix(1, storm.fogNearScale, stormT) * mix(1, night.fogNearScale, nightT);
      const farScale = mix(1, storm.fogFarScale, stormT) * mix(1, night.fogFarScale, nightT);
      fog.near *= nearScale;
      fog.far *= farScale;
    }

    host.lights.sun.intensity =
      preset.sunIntensity * mix(1, storm.sunScale, stormT) * mix(1, night.sunScale, nightT) +
      flash * 2.4;
    host.lights.hemisphere.intensity =
      preset.hemisphereIntensity * mix(1, storm.hemiScale, stormT) * mix(1, night.hemiScale, nightT) +
      flash * 0.55;
    host.lights.ambient.intensity =
      preset.ambientIntensity * mix(1, storm.ambientScale, stormT) * mix(1, night.ambientScale, nightT) +
      flash * 0.7;
    host.lights.fill.intensity =
      preset.fillIntensity * mix(1, storm.fillScale, stormT) * mix(1, night.fillScale, nightT);
    host.lights.courtyardBacklight.intensity =
      backlightBase * mix(1, 0.52, stormT) * mix(1, 0.08, nightT) + flash * 0.8;
    host.lights.hemisphere.groundColor.set(preset.hemisphereGround);
    if (nightT > 0.01) {
      host.lights.sun.color.setRGB(
        mix(((preset.sunColor >> 16) & 255) / 255, 0.62, nightT),
        mix(((preset.sunColor >> 8) & 255) / 255, 0.72, nightT),
        mix((preset.sunColor & 255) / 255, 0.95, nightT),
      );
      host.lights.hemisphere.color.setRGB(0.18, 0.24, 0.46);
      host.lights.hemisphere.groundColor.setRGB(
        mix(((preset.hemisphereGround >> 16) & 255) / 255, 0.07, nightT),
        mix(((preset.hemisphereGround >> 8) & 255) / 255, 0.09, nightT),
        mix((preset.hemisphereGround & 255) / 255, 0.16, nightT),
      );
      host.lights.ambient.color.setRGB(0.12, 0.16, 0.3);
      host.lights.fill.color.setRGB(0.22, 0.3, 0.52);
      host.lights.courtyardBacklight.color.setRGB(0.45, 0.52, 0.78);
    } else if (stormT > 0.01) {
      host.lights.sun.color.set(preset.sunColor);
      host.lights.hemisphere.color.setRGB(0.34, 0.4, 0.48);
      host.lights.ambient.color.setRGB(0.3, 0.34, 0.4);
      host.lights.fill.color.set(preset.fillColor);
      host.lights.courtyardBacklight.color.set(0xffd7a1);
    } else {
      host.lights.sun.color.set(preset.sunColor);
      host.lights.courtyardBacklight.color.set(0xffd7a1);
    }

    host.sky.setTimeOfDay(
      {
        ...preset,
        skyZenith: rgbToHex(zenith),
        skyHorizon: rgbToHex(horizon),
        skyLow: rgbToHex(low),
      },
      host.lights.sun.position.clone().sub(host.lights.sun.target.position).normalize(),
    );
    const rainAmount = rainForWeather();
    host.sky.setWeatherMood(stormT, nightT, rainAmount, flash);
    host.water.setAtmosphere(rgbToHex(waterRgb), rgbToHex(horizon));
    host.water.setWeather(rainAmount, stormT, nightT);
    host.ripples.setRain(rainAmount);
    lanterns.setGlow(lanternsEnabled ? mood.lamps : 0, flash);
    if (!lanternsEnabled) lanterns.group.visible = false;
    stars.setNight(nightT, stormT);
    host.wind.setWeatherBoost(mix(1, mix(storm.wind, night.wind, nightT), Math.max(stormT, nightT)));
  };

  return {
    groupRain: rain.mesh,
    setWeather: (id) => {
      weather = id;
    },
    getWeather: () => weather,
    getMood: () => copyMood(mood),
    setQuality: (tier) => {
      rain.setQuality(tier);
      stars.setQuality(tier);
      lanterns.setQuality(tier);
    },
    setHeights: (nextGround, waterY) => {
      groundY = nextGround;
      lanterns.setHeights(nextGround);
      host.ripples.setWaterY(waterY);
    },
    setLanternsEnabled: (next) => {
      lanternsEnabled = next;
      if (!next) {
        lanterns.setGlow(0, 0);
        lanterns.group.visible = false;
      }
    },
    setEnabled: (next) => {
      enabled = next;
      if (!enabled) {
        mood = copyMood(CLEAR_MOOD);
        rain.mesh.visible = false;
        lightning.mesh.visible = false;
        lanterns.group.visible = false;
        stars.points.visible = false;
        host.sky.setWeatherMood(0, 0, 0, 0);
        host.water.setWeather(0, 0, 0);
        host.ripples.setRain(0);
        host.wind.setWeatherBoost(1);
        host.lights.courtyardBacklight.color.set(0xffd7a1);
      }
    },
    noteAimedLights: () => {
      backlightBase = host.lights.courtyardBacklight.intensity;
    },
    strikeNow: () => {
      sanctuary.copy(host.lights.sun.target.position);
      lightning.strikeNow(sanctuary);
      mood.flash = 1;
    },
    update: (dt, time, preset) => {
      if (!enabled) return;
      mood = blendMood(mood, WEATHER_TARGETS[weather], dt);
      sanctuary.copy(host.lights.sun.target.position);
      mood.flash = lightning.update(dt, weather === "monsoon" ? mood.storm : 0, sanctuary.setY(groundY));
      rain.update(dt, host.camera, host.wind, rainForWeather(), mood.flash);
      stars.follow();
      void time;
      void preset;
    },
    applyAtmosphere: (preset) => {
      applySkyAndWater(preset);
    },
    dispose: () => {
      rain.dispose();
      stars.dispose();
      lightning.dispose();
      lanterns.dispose();
    },
  };
}
