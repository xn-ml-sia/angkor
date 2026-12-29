export interface WarmWatHudHandles {
  setVisible: (visible: boolean) => void;
}

export function mountWarmWatHud(
  host: HTMLElement,
  onNaga: () => void,
): WarmWatHudHandles {
  const panel = document.createElement("div");
  panel.className = "hud-warmwat";
  panel.dataset.warmwatHud = "true";
  panel.style.pointerEvents = "auto";
  panel.innerHTML = `
    <p class="hud-layer-label">Warm Wat</p>
    <div class="hud-layers" role="group" aria-label="Warm Wat">
      <button type="button" data-warmwat-naga>Naga</button>
    </div>
  `;

  const weather = host.querySelector("[data-weather-hud]");
  const timeOfDay = host.querySelector('[aria-label="Time of Day"]');
  if (weather) weather.after(panel);
  else if (timeOfDay) timeOfDay.after(panel);
  else host.appendChild(panel);

  panel.querySelector("[data-warmwat-naga]")?.addEventListener("click", () => {
    onNaga();
  });

  return {
    setVisible: (visible) => {
      panel.hidden = !visible;
      panel.style.display = visible ? "" : "none";
    },
  };
}
