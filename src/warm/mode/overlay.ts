export interface WarmOverlayHandles {
  input: HTMLTextAreaElement;
  setMuted: (muted: boolean) => void;
  setDemo: (demo: boolean) => void;
  setTyping: (typing: boolean) => void;
  dispose: () => void;
}

export interface WarmOverlayCallbacks {
  onBack: () => void;
  onPostcard: () => void;
  onMute: () => void;
}

export function mountWarmOverlay(
  root: HTMLElement,
  callbacks: WarmOverlayCallbacks,
): WarmOverlayHandles {
  const wrap = document.createElement("div");
  wrap.className = "warm-mode";
  wrap.innerHTML = `
    <div class="warm-chrome">
      <button type="button" class="warm-back" data-warm-back>Back to Atlas</button>
      <p class="warm-kicker">Write, and a temple island rises</p>
      <div class="warm-actions">
        <button type="button" data-warm-card>Postcard</button>
        <button type="button" data-warm-mute aria-pressed="false">Sound On</button>
      </div>
    </div>
    <p class="warm-hint">Type on the keyboard. Enter starts evening. Try naga, rain, storm, lanterns.</p>
    <textarea
      class="warm-input"
      data-warm-input
      rows="1"
      aria-label="Write, and a temple island grows"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      enterkeyhint="done"
    ></textarea>
  `;
  root.append(wrap);

  const input = wrap.querySelector<HTMLTextAreaElement>("[data-warm-input]");
  const muteButton = wrap.querySelector<HTMLButtonElement>("[data-warm-mute]");
  if (!input || !muteButton) {
    throw new Error("Warm mode overlay failed to mount");
  }

  wrap.querySelector("[data-warm-back]")?.addEventListener("click", () => callbacks.onBack());
  wrap.querySelector("[data-warm-card]")?.addEventListener("click", () => callbacks.onPostcard());
  muteButton.addEventListener("click", () => callbacks.onMute());

  const focusInput = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest("button")) return;
    if (wrap.classList.contains("is-demo")) return;
    input.focus({ preventScroll: true });
  };
  window.addEventListener("pointerup", focusInput);

  return {
    input,
    setMuted(muted) {
      muteButton.setAttribute("aria-pressed", muted ? "true" : "false");
      muteButton.textContent = muted ? "Sound Off" : "Sound On";
    },
    setDemo(demo) {
      wrap.classList.toggle("is-demo", demo);
      input.readOnly = demo;
      input.tabIndex = demo ? -1 : 0;
    },
    setTyping(typing) {
      wrap.classList.toggle("is-typing", typing);
    },
    dispose() {
      window.removeEventListener("pointerup", focusInput);
      wrap.remove();
    },
  };
}
