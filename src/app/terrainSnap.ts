import type { Vector3 } from "three";
import { syncPresetElevations } from "../scene/cameraPresets";
import type { LivingCourtyard } from "../living/livingCourtyard";
import type { LotusRipples } from "../living/lotusRipples";
import type { SwiftFlock } from "../living/swifts";
import type { LowPolyWorld } from "../lowpoly/world";
import type { ParkWorld } from "../park/parkWorld";
import type { ReconstructionLayer } from "../reconstruction/reconstructionLayer";
import type { TilesetHost } from "../tiles/tilesetHost";

export interface TerrainSnapState {
  courtyardSnapped: boolean;
  reconstructionSnapped: boolean;
  lastSnapLoadedTiles: number;
  lastSnapActiveTiles: number;
}

export interface TerrainSnapTargets {
  tileset: TilesetHost;
  courtyard: LivingCourtyard;
  reconstruction: ReconstructionLayer;
  lowpoly: LowPolyWorld;
  park: ParkWorld | null;
  swifts: SwiftFlock;
  ripples: LotusRipples;
  sanctuary: Vector3;
}

export function applyTerrainSnap(
  state: TerrainSnapState,
  targets: TerrainSnapTargets,
): {
  courtyardFirst: boolean;
  courtyardApplied: boolean;
  reconstructionFirst: boolean;
  reconstructionApplied: boolean;
} {
  const telemetry = targets.tileset.getTelemetry();
  const result = {
    courtyardFirst: false,
    courtyardApplied: false,
    reconstructionFirst: false,
    reconstructionApplied: false,
  };
  if (!targets.tileset.loaded) return result;
  // Coarse parent tiles (about 2 active meshes) snap several metres low.
  // Wait until the temple neighbourhood has refined meshes before sampling.
  if (
    telemetry.activeTiles < 12 ||
    telemetry.loadedTiles <= 4 ||
    telemetry.activeTiles === state.lastSnapActiveTiles
  ) {
    return result;
  }

  const snapped = targets.courtyard.snapToTerrain(targets.tileset.tilesRoot);
  if (snapped) {
    result.courtyardFirst = !state.courtyardSnapped;
    result.courtyardApplied = true;
    state.courtyardSnapped = true;
    state.lastSnapLoadedTiles = telemetry.loadedTiles;
    state.lastSnapActiveTiles = telemetry.activeTiles;
  }

  const reconstructionSnapped = targets.reconstruction.snapToTerrain(targets.tileset.tilesRoot);
  if (reconstructionSnapped) {
    result.reconstructionFirst = !state.reconstructionSnapped;
    result.reconstructionApplied = true;
    state.reconstructionSnapped = true;
    state.lastSnapLoadedTiles = telemetry.loadedTiles;
    state.lastSnapActiveTiles = telemetry.activeTiles;
    syncPresetElevations(targets.reconstruction.groundY, targets.reconstruction.waterY);
    targets.lowpoly.setHeights(targets.reconstruction.groundY, targets.reconstruction.waterY);
    targets.park?.setHeights(targets.reconstruction.groundY, targets.reconstruction.waterY);
    targets.swifts.setCenter(targets.sanctuary, targets.reconstruction.groundY);
    targets.ripples.setWaterY(targets.reconstruction.waterY);
    targets.courtyard.setGroundY(targets.reconstruction.groundY);
  }

  return result;
}
