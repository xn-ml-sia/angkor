import { FILM_ACTS, FILM_DURATION } from "./constants";

export interface FilmHudHandles {
  root: HTMLElement;
  setVisible: (visible: boolean) => void;
  setHeadless: (headless: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setTime: (timeSec: number) => void;
  setTitle: (opacity: number, fadeToBlack: number) => void;
}

export interface FilmHudCallbacks {
  onPlayToggle: () => void;
  onSeek: (timeSec: number) => void;
  onSoundToggle: (enabled: boolean) => void;
  onExit: () => void;
}

function formatTimecode(timeSec: number): string {
  const clamped = Math.max(0, Math.min(FILM_DURATION, timeSec));
  const totalSeconds = Math.floor(clamped);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  const hh = String(0).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function mountFilmHud(root: HTMLElement, callbacks: FilmHudCallbacks): FilmHudHandles {
  const wrap = document.createElement("div");
  wrap.className = "film-layer";
  wrap.innerHTML = `
    <div class="film-title-card" data-film-title>
      <p class="film-kicker">ANGKOR</p>
      <h2>THE KINGDOM OF STONE</h2>
    </div>
    <div class="film-fade" data-film-fade></div>
    <div class="film-transport" data-film-transport>
      <button type="button" data-film-play>Play</button>
      <div class="film-scrub">
        <input type="range" min="0" max="${FILM_DURATION}" step="0.0416667" value="0" data-film-scrub />
        <div class="film-ticks">
          ${FILM_ACTS.map(
            (act) =>
              `<span style="left:${(act.start / FILM_DURATION) * 100}%">${act.id}</span>`,
          ).join("")}
        </div>
      </div>
      <p class="film-timecode" data-film-timecode>00:00:00:00 · 24fps</p>
      <button type="button" data-film-sound>Sound Off</button>
      <button type="button" data-film-exit>Exit to Atlas</button>
    </div>
  `;
  root.append(wrap);

  const playButton = wrap.querySelector<HTMLButtonElement>("[data-film-play]");
  const soundButton = wrap.querySelector<HTMLButtonElement>("[data-film-sound]");
  const exitButton = wrap.querySelector<HTMLButtonElement>("[data-film-exit]");
  const scrub = wrap.querySelector<HTMLInputElement>("[data-film-scrub]");
  const timecode = wrap.querySelector<HTMLElement>("[data-film-timecode]");
  const title = wrap.querySelector<HTMLElement>("[data-film-title]");
  const fade = wrap.querySelector<HTMLElement>("[data-film-fade]");
  const transport = wrap.querySelector<HTMLElement>("[data-film-transport]");
  let soundEnabled = false;

  playButton?.addEventListener("click", () => callbacks.onPlayToggle());
  exitButton?.addEventListener("click", () => callbacks.onExit());
  soundButton?.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    callbacks.onSoundToggle(soundEnabled);
  });
  scrub?.addEventListener("input", () => {
    callbacks.onSeek(Number(scrub.value));
  });

  wrap.hidden = true;

  return {
    root: wrap,
    setVisible: (visible) => {
      wrap.hidden = !visible;
    },
    setHeadless: (headless) => {
      if (transport) transport.hidden = headless;
      wrap.classList.toggle("is-headless", headless);
    },
    setPlaying: (playing) => {
      if (playButton) playButton.textContent = playing ? "Pause" : "Play";
    },
    setSoundEnabled: (enabled) => {
      soundEnabled = enabled;
      if (soundButton) soundButton.textContent = enabled ? "Sound On" : "Sound Off";
    },
    setTime: (timeSec) => {
      if (scrub && document.activeElement !== scrub) scrub.value = String(timeSec);
      if (timecode) timecode.textContent = `${formatTimecode(timeSec)} · 24fps`;
    },
    setTitle: (opacity, fadeToBlack) => {
      if (title) {
        title.style.opacity = String(opacity);
        title.hidden = opacity <= 0.001 && fadeToBlack <= 0.001;
      }
      if (fade) fade.style.opacity = String(fadeToBlack);
    },
  };
}
