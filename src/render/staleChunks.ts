const RELOAD_KEY = "angkor-stale-chunk-reload";
const LOOP_WINDOW_MS = 20000;

export function installStaleChunkReload(): void {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    const now = Date.now();
    let last = 0;
    try {
      last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? "0") || 0;
    } catch {
      last = 0;
    }
    if (now - last < LOOP_WINDOW_MS) {
      console.warn("Stale chunk reload already attempted; leaving the current page in place.");
      return;
    }
    try {
      window.sessionStorage.setItem(RELOAD_KEY, String(now));
    } catch {
      // Reload anyway; a missing session store is rarer than a stale chunk.
    }
    window.location.reload();
  });
}
