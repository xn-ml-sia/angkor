import {
  CAMERA_PRESET_LIST,
  type CameraPresetId,
} from "../scene/cameraPresets";
import type { ReconstructionLayerMode } from "../reconstruction/reconstructionLayer";
import type { LookMode } from "../pointcloud/runtime";
import {
  TIME_OF_DAY_LIST,
  type TimeOfDayId,
} from "../atmosphere/timeOfDay";
import type { TilesetTelemetry } from "../tiles/createTileset";
import { mountCredits } from "./credits";

export interface HudHandles {
  setActivePreset: (id: CameraPresetId) => void;
  setTelemetry: (telemetry: TilesetTelemetry, altitudeM: number) => void;
  setDebugEnabled: (enabled: boolean) => void;
  setStatus: (message: string) => void;
  setGustMode: (enabled: boolean) => void;
  setLayerMode: (mode: ReconstructionLayerMode) => void;
  setLook: (look: LookMode) => void;
  setLookEnabled: (enabled: boolean) => void;
  setTimeOfDay: (id: TimeOfDayId) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setFilmMode: (enabled: boolean) => void;
}

export interface HudCallbacks {
  onPreset: (id: CameraPresetId) => void;
  onDebugToggle: (enabled: boolean) => void;
  onGustToggle: (enabled: boolean) => void;
  onReverseWind: () => void;
  onLayerMode: (mode: ReconstructionLayerMode) => void;
  onLook: (look: LookMode) => void;
  onTimeOfDay: (id: TimeOfDayId) => void;
  onSoundToggle: (enabled: boolean) => void;
  onFilmMode: () => void;
}

const LAYER_MODES: Array<{ id: ReconstructionLayerMode; label: string }> = [
  { id: "lowpoly", label: "Low-Poly" },
  { id: "hybrid", label: "Hybrid" },
  { id: "tiles", label: "3D Tiles" },
];

const LOOK_MODES: Array<{ id: LookMode; label: string }> = [
  { id: "lowpoly", label: "Low-Poly" },
  { id: "points", label: "Points" },
];

export function mountHud(root: HTMLElement, callbacks: HudCallbacks): HudHandles {
  root.innerHTML = `
    <div class="hud">
      <header class="hud-title">
        <p class="eyebrow">Phase 1 · Step 7 · Angkor Park &amp; Continuous Zoom</p>
        <h1>Angkor Wat — A Living Virtual Reconstruction</h1>
      </header>

      <nav class="hud-presets" aria-label="Camera presets">
        ${CAMERA_PRESET_LIST.map(
          (preset) =>
            `<button type="button" data-preset="${preset.id}">${preset.label}</button>`,
        ).join("")}
      </nav>

      <aside class="hud-telemetry" aria-live="polite">
        <p class="hud-status" data-status>Loading Angkor Wat…</p>
        <dl>
          <div><dt>Active tiles</dt><dd data-active>0</dd></div>
          <div><dt>Loaded tiles</dt><dd data-loaded>0</dd></div>
          <div><dt>Downloading</dt><dd data-downloading>0</dd></div>
          <div><dt>Camera altitude</dt><dd data-altitude>—</dd></div>
        </dl>
        <p class="hud-layer-label">Reconstruction Layer</p>
        <div class="hud-layers" role="group" aria-label="Reconstruction Layer">
          ${LAYER_MODES.map(
            (mode) =>
              `<button type="button" data-layer="${mode.id}">${mode.label}</button>`,
          ).join("")}
        </div>
        <p class="hud-layer-label">Look</p>
        <div class="hud-layers" role="group" aria-label="Look">
          ${LOOK_MODES.map(
            (look) =>
              `<button type="button" data-look="${look.id}">${look.label}</button>`,
          ).join("")}
        </div>
        <p class="hud-layer-label">Time of Day</p>
        <div class="hud-layers" role="group" aria-label="Time of Day">
          ${TIME_OF_DAY_LIST.map(
            (preset) =>
              `<button type="button" data-tod="${preset.id}">${preset.label}</button>`,
          ).join("")}
        </div>
        <label class="debug-toggle">
          <input type="checkbox" data-debug />
          Tile bounds / debug
        </label>
        <label class="debug-toggle">
          <input type="checkbox" data-gust />
          Gust / Tug
        </label>
        <p class="hud-hint">WASD / arrows walk or fly. Shift moves faster. Shift + drag sends a gust.</p>
        <button type="button" class="credits-open" data-sound>Sound Off</button>
        <button type="button" class="credits-open" data-reverse-wind>Reverse wind</button>
        <button type="button" class="credits-open film-launch" data-film>Title Sequence (90s)</button>
        <button type="button" class="credits-open" data-credits-open>Credits &amp; Data Sources</button>
      </aside>
    </div>
  `;

  const credits = mountCredits(root);
  const statusEl = root.querySelector<HTMLElement>("[data-status]");
  const activeEl = root.querySelector<HTMLElement>("[data-active]");
  const loadedEl = root.querySelector<HTMLElement>("[data-loaded]");
  const downloadingEl = root.querySelector<HTMLElement>("[data-downloading]");
  const altitudeEl = root.querySelector<HTMLElement>("[data-altitude]");
  const debugInput = root.querySelector<HTMLInputElement>("[data-debug]");
  const gustInput = root.querySelector<HTMLInputElement>("[data-gust]");
  const soundButton = root.querySelector<HTMLButtonElement>("[data-sound]");
  let soundEnabled = false;

  root.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.preset as CameraPresetId;
      callbacks.onPreset(id);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-layer]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.layer as ReconstructionLayerMode;
      callbacks.onLayerMode(mode);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-look]").forEach((button) => {
    button.addEventListener("click", () => {
      const look = button.dataset.look as LookMode;
      callbacks.onLook(look);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-tod]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.tod as TimeOfDayId;
      callbacks.onTimeOfDay(id);
    });
  });

  debugInput?.addEventListener("change", () => {
    callbacks.onDebugToggle(Boolean(debugInput.checked));
  });

  gustInput?.addEventListener("change", () => {
    callbacks.onGustToggle(Boolean(gustInput.checked));
  });

  soundButton?.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    callbacks.onSoundToggle(soundEnabled);
  });

  root
    .querySelector("[data-credits-open]")
    ?.addEventListener("click", () => credits.open());
  root
    .querySelector("[data-reverse-wind]")
    ?.addEventListener("click", () => callbacks.onReverseWind());
  root.querySelector("[data-film]")?.addEventListener("click", () => callbacks.onFilmMode());

  return {
    setActivePreset: (id) => {
      root.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((button) => {
        button.classList.toggle("is-active", button.dataset.preset === id);
      });
    },
    setTelemetry: (telemetry, altitudeM) => {
      if (activeEl) activeEl.textContent = String(telemetry.activeTiles);
      if (loadedEl) loadedEl.textContent = String(telemetry.loadedTiles);
      if (downloadingEl) downloadingEl.textContent = String(telemetry.downloadingTiles);
      if (altitudeEl) altitudeEl.textContent = `${altitudeM.toFixed(1)} m`;
    },
    setDebugEnabled: (enabled) => {
      if (debugInput) debugInput.checked = enabled;
    },
    setStatus: (message) => {
      if (statusEl) statusEl.textContent = message;
    },
    setGustMode: (enabled) => {
      if (gustInput) gustInput.checked = enabled;
    },
    setLayerMode: (mode) => {
      root.querySelectorAll<HTMLButtonElement>("[data-layer]").forEach((button) => {
        button.classList.toggle("is-active", button.dataset.layer === mode);
      });
    },
    setLook: (look) => {
      root.querySelectorAll<HTMLButtonElement>("[data-look]").forEach((button) => {
        button.classList.toggle("is-active", button.dataset.look === look);
      });
    },
    setLookEnabled: (enabled) => {
      const points = root.querySelector<HTMLButtonElement>("[data-look='points']");
      if (points) points.disabled = !enabled;
    },
    setTimeOfDay: (id) => {
      root.querySelectorAll<HTMLButtonElement>("[data-tod]").forEach((button) => {
        button.classList.toggle("is-active", button.dataset.tod === id);
      });
    },
    setSoundEnabled: (enabled) => {
      soundEnabled = enabled;
      if (soundButton) soundButton.textContent = enabled ? "Sound On" : "Sound Off";
    },
    setFilmMode: (enabled) => {
      root.classList.toggle("is-film-mode", enabled);
      document.body.classList.toggle("film-mode", enabled);
    },
  };
}
