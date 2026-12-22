/** WGS84 ellipsoid constants used for ECEF / ENU conversion. */
export const WGS84_A = 6378137;
export const WGS84_F = 1 / 298.257223563;
export const WGS84_E2 = WGS84_F * (2 - WGS84_F);

export interface GeodeticCoordinate {
  latDeg: number;
  lonDeg: number;
  heightM?: number;
}

export interface EcefCoordinate {
  x: number;
  y: number;
  z: number;
}

export interface EnuCoordinate {
  eastM: number;
  northM: number;
  upM: number;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function geodeticToEcef(coord: GeodeticCoordinate): EcefCoordinate {
  const lat = degToRad(coord.latDeg);
  const lon = degToRad(coord.lonDeg);
  const height = coord.heightM ?? 0;
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);

  return {
    x: (n + height) * cosLat * Math.cos(lon),
    y: (n + height) * cosLat * Math.sin(lon),
    z: (n * (1 - WGS84_E2) + height) * sinLat,
  };
}

export function ecefToEnu(
  point: EcefCoordinate,
  origin: GeodeticCoordinate,
): EnuCoordinate {
  const originEcef = geodeticToEcef(origin);
  const dx = point.x - originEcef.x;
  const dy = point.y - originEcef.y;
  const dz = point.z - originEcef.z;

  const lat = degToRad(origin.latDeg);
  const lon = degToRad(origin.lonDeg);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const sinLon = Math.sin(lon);
  const cosLon = Math.cos(lon);

  return {
    eastM: -sinLon * dx + cosLon * dy,
    northM: -sinLat * cosLon * dx - sinLat * sinLon * dy + cosLat * dz,
    upM: cosLat * cosLon * dx + cosLat * sinLon * dy + sinLat * dz,
  };
}

export function geodeticToEnu(
  coord: GeodeticCoordinate,
  origin: GeodeticCoordinate,
): EnuCoordinate {
  return ecefToEnu(geodeticToEcef(coord), origin);
}
