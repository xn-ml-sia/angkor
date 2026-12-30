import type { WatHost, WatModule } from "../host";
import { addedCharacterCount, newlyCompletedKeywords } from "./keywords";
import { mountTypingOverlay } from "./overlay";

export interface TypingModule extends WatModule {
  open(): void;
  close(): void;
  isOpen(): boolean;
  text(): string;
  onText(listener: (text: string) => void): void;
  onClose(listener: () => void): void;
}

const LIMIT = 160;

function cleanText(value: string): string {
  return value.replace(/[\r\n\t]+/g, " ").slice(0, LIMIT);
}

export function createTyping(host: WatHost): TypingModule {
  const overlay = mountTypingOverlay();
  const listeners = new Set<(text: string) => void>();
  const closeListeners = new Set<() => void>();
  let open = false;
  let text = "";

  const notify = () => {
    for (const listener of listeners) listener(text);
  };

  const applyText = (nextRaw: string) => {
    const next = cleanText(nextRaw);
    const added = addedCharacterCount(text, next);
    for (let i = 0; i < added; i += 1) host.sound("letter");
    for (const event of newlyCompletedKeywords(text, next)) host.emit(event);
    text = next;
    overlay.setText(text);
    notify();
  };

  const stopWalkKeys = (event: KeyboardEvent) => {
    event.stopPropagation();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    stopWalkKeys(event);
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      host.emit("evening");
    }
  };

  const onInput = () => {
    applyText(overlay.input.value);
  };

  const keepFocus = (event: Event) => {
    if (!open) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, select, [contenteditable='true']")) {
      if (target === overlay.input || overlay.root.contains(target)) return;
      return;
    }
    overlay.input.focus({ preventScroll: true });
  };

  const onCloseClick = () => {
    for (const listener of closeListeners) listener();
  };

  overlay.input.addEventListener("keydown", onKeyDown);
  overlay.input.addEventListener("keyup", stopWalkKeys);
  overlay.input.addEventListener("input", onInput);
  overlay.closeButton.addEventListener("click", onCloseClick);
  window.addEventListener("pointerup", keepFocus);

  return {
    update(): void {},
    dispose(): void {
      overlay.input.removeEventListener("keydown", onKeyDown);
      overlay.input.removeEventListener("keyup", stopWalkKeys);
      overlay.input.removeEventListener("input", onInput);
      overlay.closeButton.removeEventListener("click", onCloseClick);
      window.removeEventListener("pointerup", keepFocus);
      overlay.dispose();
      listeners.clear();
      closeListeners.clear();
      open = false;
    },
    open(): void {
      open = true;
      overlay.setOpen(true);
    },
    close(): void {
      open = false;
      overlay.setOpen(false);
    },
    isOpen(): boolean {
      return open;
    },
    text(): string {
      return text;
    },
    onText(listener: (text: string) => void): void {
      listeners.add(listener);
    },
    onClose(listener: () => void): void {
      closeListeners.add(listener);
    },
  };
}
