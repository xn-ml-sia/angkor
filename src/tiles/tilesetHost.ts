import { Group, type Camera, type Object3D, type WebGLRenderer } from "three";
import {
  createAngkorTileset,
  type AngkorTileset,
  type TilesetTelemetry,
} from "./createTileset";

const EMPTY_TELEMETRY: TilesetTelemetry = {
  activeTiles: 0,
  loadedTiles: 0,
  downloadingTiles: 0,
  loadProgress: 0,
};

/**
 * Live Planet / Geofox tiles stay unloaded until Hybrid or 3D Tiles is selected.
 * The default low-poly experience never hits the third-party tileset.
 */
export class TilesetHost {
  readonly group = new Group();
  private inner: AngkorTileset | null = null;
  private debugVisible = false;

  constructor() {
    this.group.name = "angkor-tiles-host";
    this.group.visible = false;
  }

  get loaded(): boolean {
    return this.inner !== null;
  }

  get tilesRoot(): Object3D {
    return this.inner?.tiles.group ?? this.group;
  }

  ensure(camera: Camera, onError?: (message: string) => void): AngkorTileset {
    if (!this.inner) {
      this.inner = createAngkorTileset();
      this.inner.tiles.setCamera(camera);
      this.group.add(this.inner.tiles.group);
      this.inner.setDebugVisible(this.debugVisible);
      this.inner.tiles.addEventListener("load-error", (event) => {
        console.error("3D Tiles load error", event.url, event.error);
        onError?.("Tile load error — see console");
      });
    }
    return this.inner;
  }

  setDebugVisible(visible: boolean): void {
    this.debugVisible = visible;
    this.inner?.setDebugVisible(visible);
  }

  getTelemetry(): TilesetTelemetry {
    return this.inner?.getTelemetry() ?? EMPTY_TELEMETRY;
  }

  update(camera: Camera, renderer: WebGLRenderer): void {
    this.inner?.update(camera, renderer);
  }
}
