export interface ContextLossHandles {
  lost: boolean;
  dispose: () => void;
}

export function installWebglContextHandlers(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  callbacks: {
    onLost: () => void;
    onRestored: () => void;
  },
): ContextLossHandles {
  const overlay = document.createElement("div");
  overlay.className = "context-loss-overlay";
  overlay.hidden = true;
  overlay.setAttribute("role", "status");
  overlay.innerHTML = `
    <div class="context-loss-card">
      <p class="eyebrow">Graphics paused</p>
      <h2>The 3D view lost its GPU context</h2>
      <p>This can happen when the tab is in the background or the device is low on memory. The scene will restore automatically.</p>
    </div>
  `;
  host.appendChild(overlay);

  const state: ContextLossHandles = {
    lost: false,
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      overlay.remove();
    },
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    state.lost = true;
    overlay.hidden = false;
    callbacks.onLost();
  };

  const onRestored = () => {
    state.lost = false;
    overlay.hidden = true;
    callbacks.onRestored();
  };

  canvas.addEventListener("webglcontextlost", onLost, false);
  canvas.addEventListener("webglcontextrestored", onRestored, false);
  return state;
}
