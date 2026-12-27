import { Group, Vector3 } from "three";
import type { WindField } from "../living/windField";
import { createLowPolyFoliage } from "./foliage";
import { createLowPolyLotus } from "./lotus";
import { BAKED_ELEVATION } from "../geo/elevation";
import { createLowPolyTerrain } from "./terrain";

export interface LowPolyWorld {
  group: Group;
  lotusPositions: Vector3[];
  foliageReady: boolean;
  attachFoliage: () => void;
  setHeights: (groundY: number, waterY: number) => void;
  setVisible: (visible: boolean) => void;
  update: (wind: WindField) => void;
  dispose: () => void;
}

export function createLowPolyWorld(options?: { deferFoliage?: boolean }): LowPolyWorld {
  const group = new Group();
  group.name = "lowpoly-world";
  const terrain = createLowPolyTerrain();
  const lotus = createLowPolyLotus();
  group.add(terrain.mesh, lotus.group);

  let foliage: ReturnType<typeof createLowPolyFoliage> | null = null;
  let groundY = BAKED_ELEVATION.groundY;
  let waterY = BAKED_ELEVATION.waterY;

  const attachFoliage = () => {
    if (foliage) return;
    foliage = createLowPolyFoliage();
    foliage.setGroundY(groundY, waterY);
    group.add(foliage.group);
  };

  if (!options?.deferFoliage) attachFoliage();

  return {
    group,
    lotusPositions: lotus.positions,
    get foliageReady() {
      return foliage !== null;
    },
    attachFoliage,
    setHeights: (nextGround, nextWater) => {
      groundY = nextGround;
      waterY = nextWater;
      terrain.setHeights(groundY, waterY);
      foliage?.setGroundY(groundY, waterY);
      lotus.setWaterY(waterY);
    },
    setVisible: (visible) => {
      group.visible = visible;
    },
    update: (wind) => {
      foliage?.update(wind);
    },
    dispose: () => {
      terrain.dispose();
      foliage?.dispose();
      lotus.dispose();
    },
  };
}
