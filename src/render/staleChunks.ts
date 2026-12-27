const RELOAD_KEY = "angkor-stale-chunk-reload";
const LOOP_WINDOW_MS = 20000;

function readLastReloadAt(): number {
  try {
    return Number(window.sessionStorage.getItem(RELOAD_KEY) ?? "0") || 0;
  } catch {
    return 0;
  }
}

function markReloadAttempt(now: number): void {
  try {
    window.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    // Reload anyway; a missing session store is rarer than a stale chunk.
  }
}

function reloadOnceForStaleChunk(): void {
  const now = Date.now();
  if (now - readLastReloadAt() < LOOP_WINDOW_MS) {
    console.warn("Stale chunk reload already attempted; leaving the current page in place.");
    return;
  }
  markReloadAttempt(now);
  window.location.reload();
}

function isHashedAssetUrl(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.origin === window.location.origin && /\/assets\/[^/]+\.(?:js|css)$/.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function installStaleChunkReload(): void {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    reloadOnceForStaleChunk();
  });

  window.addEventListener(
    "error",
    (event) => {
      const target = event.target;
      if (target instanceof HTMLScriptElement && isHashedAssetUrl(target.src)) {
        reloadOnceForStaleChunk();
        return;
      }
      if (target instanceof HTMLLinkElement && isHashedAssetUrl(target.href)) {
        reloadOnceForStaleChunk();
      }
    },
    true,
  );
}
