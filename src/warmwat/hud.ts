export interface WarmWatHudHandles {
  setVisible: (visible: boolean) => void;
  setPostcardVisible: (visible: boolean) => void;
}

export function mountWarmWatHud(
  host: HTMLElement,
  callbacks: {
    onWrite: () => void;
    onRebuild: () => void;
    onNaga: () => void;
    onPostcard: () => void;
  },
): WarmWatHudHandles {
  const panel = document.createElement("div");
  panel.className = "hud-warmwat";
  panel.dataset.warmwatHud = "true";
  panel.style.pointerEvents = "auto";
  panel.innerHTML = `
    <p class="hud-layer-label">Warm Wat</p>
    <div class="hud-layers" role="group" aria-label="Warm Wat">
      <button type="button" data-warmwat-write>Write</button>
      <button type="button" data-warmwat-rebuild>Rebuild</button>
      <button type="button" data-warmwat-naga>Naga</button>
      <button type="button" data-warmwat-postcard hidden>Postcard</button>
    </div>
  `;

  const weather = host.querySelector("[data-weather-hud]");
  const timeOfDay = host.querySelector('[aria-label="Time of Day"]');
  if (weather) weather.after(panel);
  else if (timeOfDay) timeOfDay.after(panel);
  else host.appendChild(panel);

  const postcard = panel.querySelector<HTMLButtonElement>("[data-warmwat-postcard]");

  panel.querySelector("[data-warmwat-write]")?.addEventListener("click", () => {
    callbacks.onWrite();
  });
  panel.querySelector("[data-warmwat-rebuild]")?.addEventListener("click", () => {
    callbacks.onRebuild();
  });
  panel.querySelector("[data-warmwat-naga]")?.addEventListener("click", () => {
    callbacks.onNaga();
  });
  postcard?.addEventListener("click", () => {
    callbacks.onPostcard();
  });

  return {
    setVisible: (visible) => {
      panel.hidden = !visible;
      panel.style.display = visible ? "" : "none";
    },
    setPostcardVisible: (visible) => {
      if (!postcard) return;
      postcard.hidden = !visible;
    },
  };
}
