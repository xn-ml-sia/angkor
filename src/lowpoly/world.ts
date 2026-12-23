import { Group, Vector3 } from "three";
import type { WindField } from "../living/windField";
import { createLowPolyFoliage } from "./foliage";
import { createLowPolyLotus } from "./lotus";
import { createLowPolyTerrain } from "./terrain";

export interface LowPolyWorld {
  group: Group;
  lotusPositions: Vector3[];
  setHeights: (groundY: number, waterY: number) => void;
  setVisible: (visible: boolean) => void;
  update: (wind: WindField) => void;
  dispose: () => void;
}

export function createLowPolyWorld(): LowPolyWorld {
  const group = new Group();
  group.name = "lowpoly-world";
  const terrain = createLowPolyTerrain();
  const foliage = createLowPolyFoliage();
  const lotus = createLowPolyLotus();
  group.add(terrain.mesh, foliage.group, lotus.group);

  return {
    group,
    lotusPositions: lotus.positions,
    setHeights: (groundY, waterY) => {
      terrain.setHeights(groundY, waterY);
      foliage.setGroundY(groundY, waterY);
      lotus.setWaterY(waterY);
    },
    setVisible: (visible) => {
      group.visible = visible;
    },
    update: (wind) => {
      foliage.update(wind);
    },
    dispose: () => {
      terrain.dispose();
      foliage.dispose();
      lotus.dispose();
    },
  };
}
