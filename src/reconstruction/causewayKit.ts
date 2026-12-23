import { Group, Vector3 } from "three";
import { landmarkScenePosition } from "../geo/coordinates";
import { CRUCIFORM_TERRACE } from "../geo/footprints";
import { createGopuraPortal } from "../kit/gopuraPortal";
import {
  stampAlongPolyline,
  stampLionPlinths,
  stampNagaBalustrade,
  stampNagaTerminals,
  type InstancedKitRun,
} from "../kit/instancedKit";
import type { KitMaterials } from "../kit/materials";
import { NAGA_SEGMENT_LENGTH_M } from "../kit/nagaBalustrade";
import { polygonCentroid, ringToScene } from "./footprintGeometry";

export interface CausewayKit {
  group: Group;
  drawCalls: number;
  setGroundY: (groundY: number) => void;
  dispose: () => void;
}

const CAUSEWAY_DECK_Y = 1.35;
const INNER_DECK_Y = 1.15;
const RAIL_HALF_WIDTH = 5.65;

export function createCausewayKit(materials: KitMaterials): CausewayKit {
  const group = new Group();
  group.name = "causeway-kit";

  const causeway = landmarkScenePosition("westernCauseway");
  const westGate = landmarkScenePosition("westGate");
  const terrace = polygonCentroid(ringToScene(CRUCIFORM_TERRACE.outer));

  const outerWest = causeway.x + 92;
  const outerEast = 586.4;
  const northOuter = [
    new Vector3(outerWest, 0, causeway.z + RAIL_HALF_WIDTH),
    new Vector3(outerEast, 0, causeway.z + RAIL_HALF_WIDTH),
  ];
  const southOuter = [
    new Vector3(outerWest, 0, causeway.z - RAIL_HALF_WIDTH),
    new Vector3(outerEast, 0, causeway.z - RAIL_HALF_WIDTH),
  ];

  const innerNorth = [
    new Vector3(westGate.x - 6, 0, terrace.z + 5.4),
    new Vector3(terrace.x + 10, 0, terrace.z + 5.4),
  ];
  const innerSouth = [
    new Vector3(westGate.x - 6, 0, terrace.z - 5.4),
    new Vector3(terrace.x + 10, 0, terrace.z - 5.4),
  ];

  const runs: InstancedKitRun[] = [];
  const outerPoses = [
    ...stampAlongPolyline(northOuter, NAGA_SEGMENT_LENGTH_M, CAUSEWAY_DECK_Y),
    ...stampAlongPolyline(southOuter, NAGA_SEGMENT_LENGTH_M, CAUSEWAY_DECK_Y),
  ];
  const innerPoses = [
    ...stampAlongPolyline(innerNorth, NAGA_SEGMENT_LENGTH_M, INNER_DECK_Y),
    ...stampAlongPolyline(innerSouth, NAGA_SEGMENT_LENGTH_M, INNER_DECK_Y),
  ];

  const outerRails = stampNagaBalustrade(materials, outerPoses);
  const innerRails = stampNagaBalustrade(materials, innerPoses);
  runs.push(outerRails, innerRails);
  group.add(outerRails.group, innerRails.group);

  const terminalPoses = [
    {
      position: new Vector3(outerWest, CAUSEWAY_DECK_Y, causeway.z + RAIL_HALF_WIDTH),
      yaw: Math.PI * 0.5,
    },
    {
      position: new Vector3(outerWest, CAUSEWAY_DECK_Y, causeway.z - RAIL_HALF_WIDTH),
      yaw: Math.PI * 0.5,
    },
    {
      position: new Vector3(outerEast, CAUSEWAY_DECK_Y, causeway.z + RAIL_HALF_WIDTH),
      yaw: -Math.PI * 0.5,
    },
    {
      position: new Vector3(outerEast, CAUSEWAY_DECK_Y, causeway.z - RAIL_HALF_WIDTH),
      yaw: -Math.PI * 0.5,
    },
    {
      position: new Vector3(terrace.x + 10, INNER_DECK_Y, terrace.z + 5.4),
      yaw: -Math.PI * 0.5,
    },
    {
      position: new Vector3(terrace.x + 10, INNER_DECK_Y, terrace.z - 5.4),
      yaw: -Math.PI * 0.5,
    },
  ];
  const terminals = stampNagaTerminals(materials, terminalPoses);
  runs.push(terminals);
  group.add(terminals.group);

  const lionPoses = [
    {
      position: new Vector3(590.4, CAUSEWAY_DECK_Y, causeway.z + 3.6),
      yaw: Math.PI * 0.5,
    },
    {
      position: new Vector3(590.4, CAUSEWAY_DECK_Y, causeway.z - 3.6),
      yaw: Math.PI * 0.5,
    },
    {
      position: new Vector3(terrace.x + 8.2, INNER_DECK_Y + 1.25, terrace.z + 4.2),
      yaw: Math.PI * 0.5,
    },
    {
      position: new Vector3(terrace.x + 8.2, INNER_DECK_Y + 1.25, terrace.z - 4.2),
      yaw: Math.PI * 0.5,
    },
  ];
  const lions = stampLionPlinths(materials, lionPoses);
  runs.push(lions);
  group.add(lions.group);

  const portal = createGopuraPortal(materials);
  portal.position.set(586.8, CAUSEWAY_DECK_Y, westGate.z);
  portal.rotation.y = 0;
  portal.scale.setScalar(1.08);
  group.add(portal);

  const applyHeights = (groundY: number) => {
    group.position.y = groundY;
  };
  applyHeights(24);

  return {
    group,
    drawCalls:
      runs.reduce((sum, run) => sum + run.drawCalls, 0) + portal.children.length,
    setGroundY: applyHeights,
    dispose: () => {
      for (const run of runs) run.dispose();
      portal.traverse((object) => {
        const mesh = object as { isMesh?: boolean; geometry?: { dispose: () => void } };
        if (mesh.isMesh) mesh.geometry?.dispose();
      });
    },
  };
}
