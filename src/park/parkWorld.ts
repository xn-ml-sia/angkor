import { Group } from "three";
import { ANGKOR_TEMPLE_COUNT } from "../data/angkorTemples";
import { BAKED_ELEVATION } from "../geo/elevation";
import { createParkCanopy, type ParkCanopy } from "./canopy";
import { createParkLandscape, type ParkLandscape } from "./landscape";
import { createParkTemples, type ParkTempleInstance, type ParkTemples } from "./temples";

export interface ParkWorld {
  group: Group;
  landscape: ParkLandscape;
  temples: ParkTemples;
  canopy: ParkCanopy | null;
  templeCount: number;
  canopyReady: boolean;
  attachCanopy: () => void;
  setHeights: (groundY: number, waterY: number) => void;
  setVisible: (visible: boolean) => void;
  setLod: (altitudeM: number) => void;
  findTemple: (id: string) => ParkTempleInstance | undefined;
  dispose: () => void;
}

export function createParkWorld(options?: { deferCanopy?: boolean }): ParkWorld {
  const group = new Group();
  group.name = "angkor-park";
  const landscape = createParkLandscape();
  const temples = createParkTemples();
  group.add(landscape.group, temples.group);

  let canopy: ParkCanopy | null = null;
  let groundY = BAKED_ELEVATION.groundY;
  let waterY = BAKED_ELEVATION.waterY;
  let altitudeM = 380;

  const attachCanopy = () => {
    if (canopy) return;
    canopy = createParkCanopy();
    canopy.setGroundY(groundY, landscape.hillHeightAt);
    canopy.setLod(altitudeM);
    group.add(canopy.group);
  };

  if (!options?.deferCanopy) attachCanopy();

  return {
    group,
    landscape,
    temples,
    get canopy() {
      return canopy;
    },
    templeCount: ANGKOR_TEMPLE_COUNT,
    get canopyReady() {
      return canopy !== null;
    },
    attachCanopy,
    setHeights: (nextGround, nextWater) => {
      groundY = nextGround;
      waterY = nextWater;
      landscape.setHeights(groundY, waterY);
      temples.setGroundY(groundY, landscape.hillHeightAt);
      canopy?.setGroundY(groundY, landscape.hillHeightAt);
    },
    setVisible: (visible) => {
      group.visible = visible;
    },
    setLod: (nextAltitude) => {
      altitudeM = nextAltitude;
      temples.setLod(altitudeM);
      landscape.setLod(altitudeM);
      canopy?.setLod(altitudeM);
    },
    findTemple: (id) => temples.instances.find((item) => item.temple.id === id),
    dispose: () => {
      landscape.dispose();
      temples.dispose();
      canopy?.dispose();
    },
  };
}
