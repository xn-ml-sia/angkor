import { Group } from "three";
import { ANGKOR_TEMPLE_COUNT } from "../data/angkorTemples";
import { createParkCanopy, type ParkCanopy } from "./canopy";
import { createParkLandscape, type ParkLandscape } from "./landscape";
import { createParkTemples, type ParkTempleInstance, type ParkTemples } from "./temples";

export interface ParkWorld {
  group: Group;
  landscape: ParkLandscape;
  temples: ParkTemples;
  canopy: ParkCanopy;
  templeCount: number;
  setHeights: (groundY: number, waterY: number) => void;
  setVisible: (visible: boolean) => void;
  setLod: (altitudeM: number) => void;
  findTemple: (id: string) => ParkTempleInstance | undefined;
  dispose: () => void;
}

export function createParkWorld(): ParkWorld {
  const group = new Group();
  group.name = "angkor-park";
  const landscape = createParkLandscape();
  const temples = createParkTemples();
  const canopy = createParkCanopy();
  group.add(landscape.group, temples.group, canopy.group);

  return {
    group,
    landscape,
    temples,
    canopy,
    templeCount: ANGKOR_TEMPLE_COUNT,
    setHeights: (groundY, waterY) => {
      landscape.setHeights(groundY, waterY);
      temples.setGroundY(groundY, landscape.hillHeightAt);
      canopy.setGroundY(groundY, landscape.hillHeightAt);
    },
    setVisible: (visible) => {
      group.visible = visible;
    },
    setLod: (altitudeM) => {
      temples.setLod(altitudeM);
      landscape.setLod(altitudeM);
      canopy.setLod(altitudeM);
    },
    findTemple: (id) => temples.instances.find((item) => item.temple.id === id),
    dispose: () => {
      landscape.dispose();
      temples.dispose();
      canopy.dispose();
    },
  };
}
