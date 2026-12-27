import { Vector3, type PerspectiveCamera, type Scene, type WebGLRenderer } from "three";
import { FILM_DURATION, FILM_FPS } from "../film/constants";
import type { FilmDirector } from "../film/director";
import type { ReconstructionLayer } from "../reconstruction/reconstructionLayer";

export interface FilmApiHost {
  film: FilmDirector | null;
  filmApiReady: boolean;
  reconstructionSnapped: boolean;
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  canvas: HTMLCanvasElement;
  reconstruction: ReconstructionLayer;
  beforeRender?: () => void;
}

export function exposeFilmApi(host: FilmApiHost): void {
  const api = {
    seek: (timeSec: number) => {
      host.film?.seek(timeSec);
      host.beforeRender?.();
      host.renderer.render(host.scene, host.camera);
    },
    capture: (timeSec?: number, mime = "image/png") => {
      if (typeof timeSec === "number") host.film?.seek(timeSec);
      host.beforeRender?.();
      host.renderer.render(host.scene, host.camera);
      const source = host.canvas;
      const out = document.createElement("canvas");
      out.width = source.width;
      out.height = source.height;
      const ctx = out.getContext("2d");
      if (!ctx) return source.toDataURL(mime, 0.86);
      const title = document.querySelector<HTMLElement>("[data-film-title]");
      const fade = document.querySelector<HTMLElement>("[data-film-fade]");
      const titleOpacity = title ? Number(title.style.opacity || "0") : 0;
      const fadeOpacity = fade ? Number(fade.style.opacity || "0") : 0;
      if (titleOpacity <= 0.01 && fadeOpacity <= 0.01) {
        return source.toDataURL(mime, 0.86);
      }
      ctx.drawImage(source, 0, 0);
      if (titleOpacity > 0.01) {
        ctx.save();
        ctx.globalAlpha = titleOpacity;
        ctx.fillStyle = "#f7f1e6";
        ctx.textAlign = "center";
        ctx.font = `600 ${Math.round(out.width * 0.062)}px Cinzel, Georgia, serif`;
        ctx.fillText("A N G K O R", out.width * 0.5, out.height * 0.46);
        ctx.fillStyle = "#f0d3a0";
        ctx.font = `500 ${Math.round(out.width * 0.016)}px Cinzel, Georgia, serif`;
        ctx.fillText("THE KINGDOM OF STONE", out.width * 0.5, out.height * 0.52);
        ctx.restore();
      }
      if (fadeOpacity > 0.01) {
        ctx.fillStyle = `rgba(0,0,0,${fadeOpacity})`;
        ctx.fillRect(0, 0, out.width, out.height);
      }
      return out.toDataURL(mime, 0.86);
    },
    duration: FILM_DURATION,
    fps: FILM_FPS,
    get ready() {
      return host.filmApiReady;
    },
    debug: () => {
      const direction = host.camera.getWorldDirection(new Vector3());
      const tower = host.scene.getObjectByName("central-prasat");
      const towerWorld = tower ? tower.getWorldPosition(new Vector3()).toArray() : null;
      return {
        timeSec: host.film?.timeSec ?? null,
        camera: host.camera.position.toArray(),
        quaternion: host.camera.quaternion.toArray(),
        direction: direction.toArray(),
        fov: host.camera.fov,
        towerWorld,
        templeVisible: host.reconstruction.group.visible,
        snapped: host.reconstructionSnapped,
      };
    },
  };
  (window as Window & { __ANGKOR_FILM__?: typeof api }).__ANGKOR_FILM__ = api;
}
