const STYLE_ID = "warmwat-typing-style";

const CSS = `
.warmwat-typing {
  position: fixed;
  left: 50%;
  bottom: max(18px, env(safe-area-inset-bottom, 0px));
  transform: translateX(-50%);
  z-index: 20;
  width: min(88vw, 760px);
  display: none;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}
.warmwat-typing.is-open {
  display: flex;
}
.warmwat-typing-hint {
  margin: 0;
  color: rgba(255, 244, 226, 0.72);
  font: italic 15px/1.3 "Cormorant Garamond", Palatino, Georgia, serif;
  text-shadow: 0 1px 8px rgba(18, 16, 14, 0.55);
  pointer-events: none;
}
.warmwat-typing-line {
  width: 100%;
  min-height: 52px;
  margin: 0;
  padding: 8px 12px 10px;
  border: 0;
  border-bottom: 1px solid rgba(255, 236, 210, 0.42);
  background: transparent;
  color: #fff6ea;
  caret-color: #f0d3a0;
  outline: none;
  resize: none;
  overflow: hidden;
  text-align: center;
  font: italic 28px/1.25 "Cormorant Garamond", Palatino, Georgia, serif;
  text-shadow: 0 2px 12px rgba(18, 16, 14, 0.45);
  pointer-events: auto;
  -webkit-tap-highlight-color: transparent;
}
.warmwat-typing-line::placeholder {
  color: rgba(255, 244, 226, 0.38);
}
.warmwat-typing-close {
  display: none;
  pointer-events: auto;
  appearance: none;
  border: 1px solid rgba(255, 236, 210, 0.42);
  background: rgba(18, 16, 14, 0.55);
  color: #fff6ea;
  border-radius: 999px;
  padding: 8px 16px;
  font: 14px/1.2 "Source Sans 3", "Segoe UI", sans-serif;
}
@media (max-width: 600px) {
  .warmwat-typing-line {
    font-size: 22px;
    min-height: 46px;
  }
  .warmwat-typing-close {
    display: inline-flex;
  }
}
`;

export interface TypingOverlay {
  root: HTMLElement;
  input: HTMLTextAreaElement;
  closeButton: HTMLButtonElement;
  setOpen: (open: boolean) => void;
  setText: (text: string) => void;
  dispose: () => void;
}

export function mountTypingOverlay(): TypingOverlay {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.append(style);
  }

  const root = document.createElement("div");
  root.className = "warmwat-typing";
  root.innerHTML = `
    <p class="warmwat-typing-hint">Write a word. Enter starts evening.</p>
    <textarea
      class="warmwat-typing-line"
      rows="1"
      maxlength="160"
      aria-label="Write over Angkor Wat"
      placeholder="naga, rain, storm, lanterns…"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      enterkeyhint="done"
    ></textarea>
    <button type="button" class="warmwat-typing-close" data-warmwat-typing-close>Close</button>
  `;
  document.body.append(root);

  const input = root.querySelector<HTMLTextAreaElement>("textarea");
  const closeButton = root.querySelector<HTMLButtonElement>("[data-warmwat-typing-close]");
  if (!input || !closeButton) {
    throw new Error("Warm Wat typing overlay failed to mount");
  }

  return {
    root,
    input,
    closeButton,
    setOpen(open) {
      root.classList.toggle("is-open", open);
      input.tabIndex = open ? 0 : -1;
      if (open) input.focus({ preventScroll: true });
      else input.blur();
    },
    setText(text) {
      if (input.value !== text) input.value = text;
    },
    dispose() {
      root.remove();
      document.getElementById(STYLE_ID)?.remove();
    },
  };
}
