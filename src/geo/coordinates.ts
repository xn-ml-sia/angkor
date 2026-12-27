import { Vector3 } from "three";
import { lookupBakedScene } from "./bakedPoints";
import { ANGKOR_WAT_ANCHOR, LANDMARKS, MOAT_PERIMETER } from "./landmarks";
import {
  degToRad,
  geodeticToEnu,
  type EnuCoordinate,
  type GeodeticCoordinate,
} from "./wgs84";

/**
 * Local metric frame used by the live reconstruction.
 *
 * 1 scene unit = 1 metre. Origin is Angkor Wat at 13.4125° N, 103.8670° E.
 *
 * After NASA 3DTilesRendererJS ReorientationPlugin placement at the site
 * anchor, the Three.js scene is:
 *   +X west, +Y up, +Z north.
 *
 * The Planet / Geofox tileset itself stores a local ENU box
 * (X east, Y north, Z up) and a root.transform into WGS84 ECEF.
 *
 * Published WGS84 points are baked offline into `src/data/angkorGeo.json`.
 * Runtime placement prefers that compact table and only falls back to the
 * live projection for coordinates that were not part of the bake.
 */
export const SCENE_UNIT_METRES = 1;
export const SCENE_AXES = {
  x: "west",
  y: "up",
  z: "north",
} as const;

export function getAnchorRadians(): { lat: number; lon: number; height: number } {
  return {
    lat: degToRad(ANGKOR_WAT_ANCHOR.latDeg),
    lon: degToRad(ANGKOR_WAT_ANCHOR.lonDeg),
    height: ANGKOR_WAT_ANCHOR.heightM ?? 0,
  };
}

export function wgs84ToEnu(coord: GeodeticCoordinate): EnuCoordinate {
  return geodeticToEnu(coord, ANGKOR_WAT_ANCHOR);
}

export function enuToScene(enu: EnuCoordinate, target = new Vector3()): Vector3 {
  return target.set(-enu.eastM, enu.upM, enu.northM);
}

export function wgs84ToScene(
  coord: GeodeticCoordinate,
  target = new Vector3(),
): Vector3 {
  const baked = lookupBakedScene(coord);
  if (baked) {
    return target.set(baked[0], baked[1], baked[2]);
  }
  return enuToScene(wgs84ToEnu(coord), target);
}

export function landmarkScenePosition(
  landmark: keyof typeof LANDMARKS,
  target = new Vector3(),
): Vector3 {
  return wgs84ToScene(LANDMARKS[landmark].coordinate, target);
}

export function moatSceneBounds(): {
  min: Vector3;
  max: Vector3;
  center: Vector3;
} {
  const corners = [
    wgs84ToScene({ latDeg: MOAT_PERIMETER.south, lonDeg: MOAT_PERIMETER.west }),
    wgs84ToScene({ latDeg: MOAT_PERIMETER.south, lonDeg: MOAT_PERIMETER.east }),
    wgs84ToScene({ latDeg: MOAT_PERIMETER.north, lonDeg: MOAT_PERIMETER.west }),
    wgs84ToScene({ latDeg: MOAT_PERIMETER.north, lonDeg: MOAT_PERIMETER.east }),
  ];

  const min = new Vector3(
    Math.min(...corners.map((c) => c.x)),
    Math.min(...corners.map((c) => c.y)),
    Math.min(...corners.map((c) => c.z)),
  );
  const max = new Vector3(
    Math.max(...corners.map((c) => c.x)),
    Math.max(...corners.map((c) => c.y)),
    Math.max(...corners.map((c) => c.z)),
  );

  return {
    min,
    max,
    center: min.clone().add(max).multiplyScalar(0.5),
  };
}
