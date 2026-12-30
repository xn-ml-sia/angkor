import { WEATHER_LIST, type WeatherId } from "./mood";

export interface WeatherHudHandles {
  setWeather: (id: WeatherId) => void;
  setVisible: (visible: boolean) => void;
}

export function mountWeatherHud(
  host: HTMLElement,
  onChange: (id: WeatherId) => void,
): WeatherHudHandles {
  const panel = document.createElement("div");
  panel.className = "hud-weather";
  panel.dataset.weatherHud = "true";
  panel.style.pointerEvents = "auto";
  panel.innerHTML = `
    <p class="hud-layer-label">Weather</p>
    <div class="hud-layers" role="group" aria-label="Weather">
      ${WEATHER_LIST.map(
        (item) =>
          `<button type="button" data-weather="${item.id}">${item.label}</button>`,
      ).join("")}
    </div>
  `;

  const telemetry = host.querySelector<HTMLElement>(".hud-telemetry");
  const timeOfDay = telemetry?.querySelector('[aria-label="Time of Day"]');
  if (timeOfDay) timeOfDay.after(panel);
  else if (telemetry) telemetry.appendChild(panel);
  else host.appendChild(panel);

  const fitTelemetry = () => {
    if (!telemetry) return;
    if (window.matchMedia("(max-width: 760px)").matches) {
      telemetry.style.maxHeight = "";
      telemetry.style.overflowY = "";
      return;
    }
    telemetry.style.maxHeight = "calc(100vh - 44px)";
    telemetry.style.overflowY = "auto";
  };
  fitTelemetry();
  window.addEventListener("resize", fitTelemetry);

  const setWeather = (id: WeatherId) => {
    panel.querySelectorAll<HTMLButtonElement>("[data-weather]").forEach((button) => {
      const active = button.dataset.weather === id;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  };

  panel.querySelectorAll<HTMLButtonElement>("[data-weather]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.weather as WeatherId;
      setWeather(id);
      onChange(id);
    });
  });

  setWeather("clear");

  return {
    setWeather,
    setVisible: (visible) => {
      panel.hidden = !visible;
      panel.style.display = visible ? "" : "none";
    },
  };
}
