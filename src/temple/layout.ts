import { Vector3 } from "three";
import {
  BAKAN_GALLERY,
  MIDDLE_GALLERY,
  OUTER_GALLERY,
  PREAH_POAN,
} from "../geo/footprints";
import { GALLERY_BAY } from "../kit/galleryBay";
import {
  galleryBayPoses,
  stampAlongPolyline,
  type StampPose,
} from "../kit/instancedKit";
import { galleryBenchmarkOrigin } from "../reconstruction/galleryBenchmark";
import { polygonCentroid, ringToScene } from "../reconstruction/footprintGeometry";
import type { OsmPolygon } from "../geo/footprints";

export const GALLERY_INSET_M =
  GALLERY_BAY.innerWallThicknessM + GALLERY_BAY.corridorWidthM * 0.5;

export interface EnclosureFrame {
  name: string;
  floorY: number;
  westX: number;
  eastX: number;
  northZ: number;
  southZ: number;
  centerX: number;
  centerZ: number;
}

export interface SkipBand {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function aabb(points: Vector3[]): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  const xs = points.map((point) => point.x);
  const zs = points.map((point) => point.z);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

export function enclosureFrameFromHole(
  polygon: OsmPolygon,
  floorY: number,
  name: string,
): EnclosureFrame {
  const holeRing = polygon.holes?.[0];
  if (!holeRing) {
    throw new Error(`${polygon.name} is missing a courtyard hole`);
  }
  const hole = aabb(ringToScene(holeRing));
  const outer = aabb(ringToScene(polygon.outer));
  const westX = hole.maxX + GALLERY_INSET_M;
  const eastX = hole.minX - GALLERY_INSET_M;
  const northZ = hole.maxZ + GALLERY_INSET_M;
  const southZ = hole.minZ - GALLERY_INSET_M;
  return {
    name,
    floorY,
    westX,
    eastX,
    northZ,
    southZ,
    centerX: (outer.minX + outer.maxX) * 0.5,
    centerZ: (outer.minZ + outer.maxZ) * 0.5,
  };
}

export function enclosureFrameFromOuter(
  polygon: OsmPolygon,
  floorY: number,
  name: string,
  insetM = 4.4,
): EnclosureFrame {
  const outer = aabb(ringToScene(polygon.outer));
  return {
    name,
    floorY,
    westX: outer.maxX - insetM,
    eastX: outer.minX + insetM,
    northZ: outer.maxZ - insetM,
    southZ: outer.minZ + insetM,
    centerX: (outer.minX + outer.maxX) * 0.5,
    centerZ: (outer.minZ + outer.maxZ) * 0.5,
  };
}

export function thirdEnclosureFrame(): EnclosureFrame {
  const frame = enclosureFrameFromHole(OUTER_GALLERY, 2.2, "3rd-enclosure");
  const benchmark = galleryBenchmarkOrigin();
  frame.westX = benchmark.x;
  return frame;
}

export function secondEnclosureFrame(): EnclosureFrame {
  return enclosureFrameFromHole(MIDDLE_GALLERY, 6.4, "2nd-enclosure");
}

export function bakanEnclosureFrame(): EnclosureFrame {
  return enclosureFrameFromOuter(BAKAN_GALLERY, 23, "bakan-enclosure", 5.1);
}

function inSkip(pose: StampPose, skips: SkipBand[]): boolean {
  return skips.some(
    (skip) =>
      pose.position.x >= skip.minX &&
      pose.position.x <= skip.maxX &&
      pose.position.z >= skip.minZ &&
      pose.position.z <= skip.maxZ,
  );
}

function sidePoses(
  start: Vector3,
  end: Vector3,
  floorY: number,
  skips: SkipBand[],
): StampPose[] {
  return stampAlongPolyline([start, end], GALLERY_BAY.pitchM, floorY).filter(
    (pose) => !inSkip(pose, skips),
  );
}

export function enclosureGalleryPoses(
  frame: EnclosureFrame,
  extraSkips: SkipBand[] = [],
): StampPose[] {
  const corner = 8.4;
  const gate = 7.2;
  const skips: SkipBand[] = [
    {
      minX: frame.westX - 6,
      maxX: frame.westX + 6,
      minZ: frame.northZ - corner,
      maxZ: frame.northZ + 6,
    },
    {
      minX: frame.westX - 6,
      maxX: frame.westX + 6,
      minZ: frame.southZ - 6,
      maxZ: frame.southZ + corner,
    },
    {
      minX: frame.eastX - 6,
      maxX: frame.eastX + 6,
      minZ: frame.northZ - corner,
      maxZ: frame.northZ + 6,
    },
    {
      minX: frame.eastX - 6,
      maxX: frame.eastX + 6,
      minZ: frame.southZ - 6,
      maxZ: frame.southZ + corner,
    },
    {
      minX: frame.westX - 6,
      maxX: frame.westX + 6,
      minZ: frame.centerZ - gate,
      maxZ: frame.centerZ + gate,
    },
    {
      minX: frame.eastX - 6,
      maxX: frame.eastX + 6,
      minZ: frame.centerZ - gate,
      maxZ: frame.centerZ + gate,
    },
    {
      minX: frame.centerX - gate,
      maxX: frame.centerX + gate,
      minZ: frame.northZ - 6,
      maxZ: frame.northZ + 6,
    },
    {
      minX: frame.centerX - gate,
      maxX: frame.centerX + gate,
      minZ: frame.southZ - 6,
      maxZ: frame.southZ + 6,
    },
    ...extraSkips,
  ];

  const west = sidePoses(
    new Vector3(frame.westX, 0, frame.southZ + corner),
    new Vector3(frame.westX, 0, frame.northZ - corner),
    frame.floorY,
    skips,
  );
  const east = sidePoses(
    new Vector3(frame.eastX, 0, frame.northZ - corner),
    new Vector3(frame.eastX, 0, frame.southZ + corner),
    frame.floorY,
    skips,
  );
  const north = sidePoses(
    new Vector3(frame.westX - corner, 0, frame.northZ),
    new Vector3(frame.eastX + corner, 0, frame.northZ),
    frame.floorY,
    skips,
  );
  const south = sidePoses(
    new Vector3(frame.eastX + corner, 0, frame.southZ),
    new Vector3(frame.westX - corner, 0, frame.southZ),
    frame.floorY,
    skips,
  );
  return [...west, ...east, ...north, ...south];
}

export function enclosureCornerPoses(frame: EnclosureFrame): StampPose[] {
  return [
    { position: new Vector3(frame.westX, frame.floorY, frame.northZ), yaw: 0 },
    { position: new Vector3(frame.westX, frame.floorY, frame.southZ), yaw: 0 },
    { position: new Vector3(frame.eastX, frame.floorY, frame.northZ), yaw: Math.PI },
    {
      position: new Vector3(frame.eastX, frame.floorY, frame.southZ),
      yaw: Math.PI,
    },
  ];
}

export function enclosureGopuraPoses(frame: EnclosureFrame): StampPose[] {
  return [
    {
      position: new Vector3(frame.westX + 0.4, frame.floorY, frame.centerZ),
      yaw: 0,
    },
    {
      position: new Vector3(frame.eastX - 0.4, frame.floorY, frame.centerZ),
      yaw: Math.PI,
    },
    {
      position: new Vector3(frame.centerX, frame.floorY, frame.northZ + 0.4),
      yaw: -Math.PI * 0.5,
    },
    {
      position: new Vector3(frame.centerX, frame.floorY, frame.southZ - 0.4),
      yaw: Math.PI * 0.5,
    },
  ];
}

export function benchmarkSkipBand(): SkipBand {
  const origin = galleryBenchmarkOrigin();
  return {
    minX: origin.x - 8,
    maxX: origin.x + 8,
    minZ: origin.z - 8.2,
    maxZ: origin.z + 8.2,
  };
}

export function cruciformGalleryPoses(floorY: number): StampPose[] {
  const points = ringToScene(PREAH_POAN.outer);
  const center = polygonCentroid(points);
  const box = aabb(points);
  const poses: StampPose[] = [];

  const westWing = galleryBayPoses(
    new Vector3((box.maxX + center.x) * 0.5, floorY, center.z),
    4,
    0,
  );
  const eastWing = galleryBayPoses(
    new Vector3((box.minX + center.x) * 0.5, floorY, center.z),
    4,
    Math.PI,
  );
  const northWing = galleryBayPoses(
    new Vector3(center.x, floorY, (box.maxZ + center.z) * 0.5),
    6,
    -Math.PI * 0.5,
  );
  const southWing = galleryBayPoses(
    new Vector3(center.x, floorY, (box.minZ + center.z) * 0.5),
    6,
    Math.PI * 0.5,
  );
  poses.push(...westWing, ...eastWing, ...northWing, ...southWing);
  return poses;
}

export function cruciformBasinCenters(): Vector3[] {
  const points = ringToScene(PREAH_POAN.outer);
  const center = polygonCentroid(points);
  const box = aabb(points);
  const xW = (box.maxX + center.x) * 0.5;
  const xE = (box.minX + center.x) * 0.5;
  const zN = (box.maxZ + center.z) * 0.5;
  const zS = (box.minZ + center.z) * 0.5;
  return [
    new Vector3(xW, 0, zN),
    new Vector3(xW, 0, zS),
    new Vector3(xE, 0, zN),
    new Vector3(xE, 0, zS),
  ];
}
