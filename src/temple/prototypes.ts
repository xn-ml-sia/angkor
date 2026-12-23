import { Vector3 } from "three";
import {
  boxGeometry,
  flameAntefixGeometry,
  latheGeometry,
  lotusCollarProfile,
  mergeParts,
  translatePart,
  type GeometryPart,
} from "../kit/geometry";
import {
  createBalusterWindowPrototype,
  disposeBalusterWindowPrototype,
  type BalusterWindowPrototype,
} from "../kit/balusterWindow";

export interface CornerPavilionPrototype {
  ashlar: ReturnType<typeof mergeParts>;
  carved: ReturnType<typeof mergeParts>;
  roof: ReturnType<typeof mergeParts>;
  dark: ReturnType<typeof mergeParts>;
  relief: ReturnType<typeof mergeParts>;
  window: BalusterWindowPrototype;
  windowOffsetM: number;
}

export interface LibraryPrototype {
  ashlar: ReturnType<typeof mergeParts>;
  carved: ReturnType<typeof mergeParts>;
  roof: ReturnType<typeof mergeParts>;
  dark: ReturnType<typeof mergeParts>;
  flagstone: ReturnType<typeof mergeParts>;
  relief: ReturnType<typeof mergeParts>;
  window: BalusterWindowPrototype;
  windowPoses: Array<{ x: number; z: number; yaw: number }>;
}

function addSteppedRoof(
  roof: GeometryPart[],
  carved: GeometryPart[],
  width: number,
  depth: number,
  y: number,
  tiers: number,
): number {
  let top = y;
  for (let i = 0; i < tiers; i += 1) {
    const shrink = i * 0.42;
    roof.push(
      translatePart(
        boxGeometry(Math.max(1.2, depth - shrink), 0.28, Math.max(1.2, width - shrink)),
        0,
        top + 0.14,
        0,
      ),
    );
    carved.push(
      translatePart(
        boxGeometry(
          Math.max(1.0, depth - shrink - 0.18),
          0.1,
          Math.max(1.0, width - shrink - 0.18),
        ),
        0,
        top + 0.32,
        0,
      ),
    );
    top += 0.38;
  }
  return top;
}

export function createCornerPavilionPrototype(): CornerPavilionPrototype {
  const half = 3.55;
  const window = createBalusterWindowPrototype({
    balusterCount: 5,
    radialSegments: 10,
  });
  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(half * 2.35, 0.42, half * 2.35), 0, 0.21, 0),
    translatePart(boxGeometry(half * 2.12, 0.28, half * 2.12), 0, 0.56, 0),
    translatePart(boxGeometry(0.55, 3.35, half * 2), -half + 0.2, 2.35, 0),
    translatePart(boxGeometry(0.55, 3.35, half * 2), half - 0.2, 2.35, 0),
    translatePart(boxGeometry(half * 2, 3.35, 0.55), 0, 2.35, -half + 0.2),
    translatePart(boxGeometry(half * 2, 3.35, 0.55), 0, 2.35, half - 0.2),
  ];
  const carved: GeometryPart[] = [
    {
      geometry: latheGeometry(lotusCollarProfile(0.42, 0.22), 12),
      position: new Vector3(0, 4.55, 0),
    },
  ];
  const roof: GeometryPart[] = [];
  const top = addSteppedRoof(roof, carved, half * 2.2, half * 2.2, 4.05, 4);
  roof.push({
    geometry: flameAntefixGeometry(0.62, 0.2),
    position: new Vector3(0, top + 0.08, 0),
  });
  const dark: GeometryPart[] = [
    translatePart(boxGeometry(half * 1.4, 0.12, half * 1.4), 0, 0.78, 0),
  ];
  const relief: GeometryPart[] = [
    translatePart(boxGeometry(0.12, 0.28, half * 1.6), half - 0.08, 3.55, 0),
    translatePart(boxGeometry(0.12, 0.28, half * 1.6), -half + 0.08, 3.55, 0),
  ];

  return {
    ashlar: mergeParts(ashlar),
    carved: mergeParts(carved),
    roof: mergeParts(roof),
    dark: mergeParts(dark),
    relief: mergeParts(relief),
    window,
    windowOffsetM: half - 0.08,
  };
}

export function disposeCornerPavilionPrototype(
  prototype: CornerPavilionPrototype,
): void {
  prototype.ashlar.dispose();
  prototype.carved.dispose();
  prototype.roof.dispose();
  prototype.dark.dispose();
  prototype.relief.dispose();
  disposeBalusterWindowPrototype(prototype.window);
}

export function createLibraryPrototype(
  widthM: number,
  depthM: number,
): LibraryPrototype {
  const window = createBalusterWindowPrototype({
    balusterCount: 7,
    radialSegments: 10,
  });
  const halfW = widthM * 0.5;
  const halfD = depthM * 0.5;
  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(depthM + 3.4, 0.38, widthM + 3.4), 0, 0.19, 0),
    translatePart(boxGeometry(depthM + 2.4, 0.32, widthM + 2.4), 0, 0.54, 0),
    translatePart(boxGeometry(depthM + 1.5, 0.28, widthM + 1.5), 0, 0.84, 0),
    translatePart(boxGeometry(depthM, 4.6, widthM), 0, 3.28, 0),
    translatePart(boxGeometry(3.4, 3.5, 5.4), halfD + 1.3, 2.55, 0),
    translatePart(boxGeometry(2.6, 0.32, 6.1), halfD + 1.5, 4.42, 0),
  ];
  const carved: GeometryPart[] = [
    translatePart(boxGeometry(0.28, 3.2, 0.28), halfD + 2.4, 2.4, -2.15),
    translatePart(boxGeometry(0.28, 3.2, 0.28), halfD + 2.4, 2.4, 2.15),
    {
      geometry: latheGeometry(lotusCollarProfile(0.55, 0.28), 14),
      position: new Vector3(0, 7.55, 0),
    },
  ];
  const roof: GeometryPart[] = [];
  const top = addSteppedRoof(roof, carved, widthM + 0.8, depthM + 0.8, 5.62, 5);
  roof.push({
    geometry: flameAntefixGeometry(0.78, 0.24),
    position: new Vector3(0, top + 0.1, 0),
  });
  const dark: GeometryPart[] = [
    translatePart(boxGeometry(0.2, 2.7, 2.4), halfD + 0.08, 2.15, 0),
  ];
  const flagstone: GeometryPart[] = [
    translatePart(boxGeometry(depthM + 4.2, 0.12, widthM + 4.2), 0, 0.06, 0),
  ];
  const relief: GeometryPart[] = [
    translatePart(boxGeometry(0.14, 0.42, widthM * 0.72), halfD + 0.08, 4.85, 0),
  ];

  const windowPoses = [
    { x: halfD + 0.12, z: -halfW * 0.42, yaw: 0 },
    { x: halfD + 0.12, z: halfW * 0.42, yaw: 0 },
    { x: -halfD - 0.12, z: -halfW * 0.42, yaw: Math.PI },
    { x: -halfD - 0.12, z: halfW * 0.42, yaw: Math.PI },
    { x: -halfD * 0.35, z: halfW + 0.12, yaw: -Math.PI * 0.5 },
    { x: halfD * 0.35, z: halfW + 0.12, yaw: -Math.PI * 0.5 },
    { x: -halfD * 0.35, z: -halfW - 0.12, yaw: Math.PI * 0.5 },
    { x: halfD * 0.35, z: -halfW - 0.12, yaw: Math.PI * 0.5 },
  ];

  return {
    ashlar: mergeParts(ashlar),
    carved: mergeParts(carved),
    roof: mergeParts(roof),
    dark: mergeParts(dark),
    flagstone: mergeParts(flagstone),
    relief: mergeParts(relief),
    window,
    windowPoses,
  };
}

export function disposeLibraryPrototype(prototype: LibraryPrototype): void {
  prototype.ashlar.dispose();
  prototype.carved.dispose();
  prototype.roof.dispose();
  prototype.dark.dispose();
  prototype.flagstone.dispose();
  prototype.relief.dispose();
  disposeBalusterWindowPrototype(prototype.window);
}
