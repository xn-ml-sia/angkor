import { AngkorApp } from "./app/AngkorApp";

export function startAngkor(): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#viewport");
  const hudRoot = document.querySelector<HTMLElement>("#hud-root");

  if (!canvas || !hudRoot) {
    throw new Error("Viewport canvas or HUD root is missing from index.html");
  }

  const app = new AngkorApp(canvas, hudRoot);
  void app.start();
}
