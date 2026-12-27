import { QUALITY_PREFERENCES, type QualityPreference } from "./quality";

export interface QualityHudHandles {
  setPreference: (preference: QualityPreference) => void;
}

export function mountQualityHud(
  host: HTMLElement,
  initial: QualityPreference,
  onChange: (preference: QualityPreference) => void,
): QualityHudHandles {
  const panel = document.createElement("div");
  panel.className = "hud-quality";
  panel.innerHTML = `
    <p class="hud-layer-label">Quality</p>
    <div class="hud-layers" role="group" aria-label="Quality">
      ${QUALITY_PREFERENCES.map(
        (item) =>
          `<button type="button" data-quality="${item.id}">${item.label}</button>`,
      ).join("")}
    </div>
  `;
  const telemetry = host.querySelector(".hud-telemetry");
  if (telemetry) telemetry.appendChild(panel);
  else host.appendChild(panel);

  const setPreference = (preference: QualityPreference) => {
    panel.querySelectorAll<HTMLButtonElement>("[data-quality]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.quality === preference);
    });
  };

  panel.querySelectorAll<HTMLButtonElement>("[data-quality]").forEach((button) => {
    button.addEventListener("click", () => {
      const preference = button.dataset.quality as QualityPreference;
      setPreference(preference);
      onChange(preference);
    });
  });

  setPreference(initial);

  return { setPreference };
}
