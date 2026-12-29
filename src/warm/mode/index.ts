import { createWarmKit, createWarmLife, createWarmLook } from "./wiring";
import { readWarmQuality } from "./quality";
import { createWarmSession } from "./session";
import { createWarmSound } from "./sound";

export function startWarmMode(): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#viewport");
  const hudRoot = document.querySelector<HTMLElement>("#hud-root");
  if (!canvas || !hudRoot) {
    throw new Error("Viewport canvas or HUD root is missing from index.html");
  }

  const params = new URLSearchParams(window.location.search);
  const demo = params.get("demo") === "1";
  const quality = readWarmQuality();
  const sound = createWarmSound();
  const look = createWarmLook(canvas, quality);
  const kit = createWarmKit(look);
  const life = createWarmLife(look, sound.play);
  const session = createWarmSession({
    hudRoot,
    look,
    kit,
    life,
    sound: sound.play,
    wakeSound: sound.wake,
    setMuted: sound.setMuted,
    muted: sound.muted,
    quality,
    demo,
  });
  session.start();
}
