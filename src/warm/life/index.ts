import type {
  MoodDials,
  PieceSpot,
  WarmEvent,
  WarmIsland,
  WarmLife,
  WarmLook,
  WarmPiece,
  WarmSound,
} from "../contract";
import {
  addIslandLife,
  addPieceLife,
  clearAmbient,
  createAmbient,
  discsOf,
  disposeAmbient,
  openWater,
  spotsOf,
  updateAmbient,
} from "./ambient";
import {
  clearLanterns,
  createLanternField,
  disposeLanterns,
  releaseLanterns,
  updateLanterns,
} from "./lanterns";
import { MoodDriver } from "./mood";
import {
  createNagaShow,
  disposeNaga,
  hideNaga,
  startNaga,
  updateNaga,
} from "./naga";
import { lifeBudget } from "./quality";
import {
  clearWeather,
  createWeather,
  disposeWeather,
  flashAmount,
  updateWeather,
} from "./weather";

export function createWarmLife(look: WarmLook, sound: WarmSound): WarmLife {
  const budget = lifeBudget(look.quality);
  const mood = new MoodDriver();
  const ambient = createAmbient(look);
  const weather = createWeather(look, budget);
  const lanterns = createLanternField(look, budget.lanterns);
  const naga = createNagaShow(look, budget.nagaSegments);
  let nightLanterns = false;

  const trigger = (event: WarmEvent): void => {
    mood.trigger(event);
    if (event === "naga") {
      const water = openWater(ambient);
      startNaga(naga, water.x, water.z, water.yaw, discsOf(ambient));
      look.ripple(water.x, water.z, 0.7);
      sound("naga");
    } else if (event === "storm") {
      sound("rain");
    } else if (event === "rain") {
      sound("rain");
    } else if (event === "lanterns") {
      releaseLanterns(lanterns, look, discsOf(ambient), spotsOf(ambient), budget.lanterns);
      sound("lantern");
    } else if (event === "evening") {
      sound("evening");
    } else if (event === "night") {
      sound("bell");
      if (!nightLanterns) {
        nightLanterns = true;
        releaseLanterns(
          lanterns,
          look,
          discsOf(ambient),
          spotsOf(ambient),
          Math.round(budget.lanterns * 0.55),
        );
        sound("lantern");
      }
    } else if (event === "dawn") {
      nightLanterns = false;
    }
  };

  const clear = (): void => {
    clearAmbient(ambient);
    clearLanterns(lanterns);
    clearWeather(weather);
    hideNaga(naga);
    mood.reset();
    nightLanterns = false;
  };

  return {
    trigger,
    mood: (): MoodDials => mood.snapshot(),
    addIsland: (island: WarmIsland): void => {
      addIslandLife(ambient, look, budget, island);
      look.ripple(island.disc.x, island.disc.z, 0.45);
    },
    addPiece: (piece: WarmPiece, spot: PieceSpot): void => {
      addPieceLife(ambient, piece, spot);
    },
    clear,
    update: (time: number, dt: number): void => {
      mood.update(dt);
      const nagaStep = updateNaga(naga, dt);
      if (nagaStep.rise) {
        look.ripple(nagaStep.x, nagaStep.z, 1.15);
        sound("splash");
      }
      if (nagaStep.dive) {
        look.ripple(naga.originX, naga.originZ, 0.95);
        sound("splash");
      }
      updateWeather(weather, look, mood.current, time, dt, () => {
        mood.strike(1);
        sound("thunder");
      });
      const flash = flashAmount(weather);
      if (flash > mood.current.flash) mood.current.flash = flash;
      updateLanterns(lanterns, look, time, dt);
      updateAmbient(ambient, look, time, dt, mood.current);
    },
    dispose: (): void => {
      clear();
      disposeAmbient(ambient);
      disposeLanterns(lanterns);
      disposeWeather(weather);
      disposeNaga(naga);
    },
  };
}
