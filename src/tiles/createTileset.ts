import type { Camera, WebGLRenderer } from "three";
import { TilesRenderer } from "3d-tiles-renderer/three";
import {
  DebugTilesPlugin,
  GLTFExtensionsPlugin,
  ReorientationPlugin,
  TilesFadePlugin,
} from "3d-tiles-renderer/three/plugins";
import { getAnchorRadians } from "../geo/coordinates";
import {
  PLANET_GEOFOX_TILESET,
  TILESET_ERROR_TARGET,
} from "./tilesetInspection";

export interface TilesetTelemetry {
  activeTiles: number;
  loadedTiles: number;
  downloadingTiles: number;
  loadProgress: number;
}

export interface AngkorTileset {
  tiles: TilesRenderer;
  debugPlugin: DebugTilesPlugin;
  getTelemetry: () => TilesetTelemetry;
  setDebugVisible: (visible: boolean) => void;
  update: (camera: Camera, renderer: WebGLRenderer) => void;
  dispose: () => void;
}

export function createAngkorTileset(): AngkorTileset {
  const tiles = new TilesRenderer(PLANET_GEOFOX_TILESET.url);
  const anchor = getAnchorRadians();

  tiles.registerPlugin(new GLTFExtensionsPlugin({ rtc: true }));
  tiles.registerPlugin(new TilesFadePlugin());
  tiles.registerPlugin(
    new ReorientationPlugin({
      lat: anchor.lat,
      lon: anchor.lon,
      height: anchor.height,
      recenter: true,
    }),
  );

  const debugPlugin = new DebugTilesPlugin({
    enabled: false,
    displayBoxBounds: true,
    displayParentBounds: false,
  });
  tiles.registerPlugin(debugPlugin);

  tiles.errorTarget = TILESET_ERROR_TARGET;
  tiles.errorFalloff = 0.25;
  tiles.loadSiblings = true;
  tiles.maxDepth = PLANET_GEOFOX_TILESET.maxDepth + 1;

  let loadedTiles = 0;
  let downloadingTiles = 0;

  const onDownloadStart = () => {
    downloadingTiles += 1;
  };
  const onModelLoad = () => {
    loadedTiles += 1;
    downloadingTiles = Math.max(0, downloadingTiles - 1);
  };
  const onModelDispose = () => {
    loadedTiles = Math.max(0, loadedTiles - 1);
  };
  const onLoadError = () => {
    downloadingTiles = Math.max(0, downloadingTiles - 1);
  };

  tiles.addEventListener("tile-download-start", onDownloadStart);
  tiles.addEventListener("load-model", onModelLoad);
  tiles.addEventListener("dispose-model", onModelDispose);
  tiles.addEventListener("load-error", onLoadError);

  return {
    tiles,
    debugPlugin,
    getTelemetry: () => ({
      activeTiles: tiles.activeTiles.size,
      loadedTiles,
      downloadingTiles,
      loadProgress: tiles.loadProgress,
    }),
    setDebugVisible: (visible: boolean) => {
      debugPlugin.enabled = visible;
      debugPlugin.displayBoxBounds = visible;
    },
    update: (camera, renderer) => {
      camera.updateMatrixWorld();
      tiles.setResolutionFromRenderer(camera, renderer);
      tiles.update();
    },
    dispose: () => {
      tiles.removeEventListener("tile-download-start", onDownloadStart);
      tiles.removeEventListener("load-model", onModelLoad);
      tiles.removeEventListener("dispose-model", onModelDispose);
      tiles.removeEventListener("load-error", onLoadError);
      tiles.dispose();
    },
  };
}
