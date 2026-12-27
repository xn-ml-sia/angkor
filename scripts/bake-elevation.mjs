#!/usr/bin/env node
/**
 * Offline elevation calibration from the Planet / Geofox 0.7 m DSM.
 *
 * Samples open lawn outside the OSM outer gallery plus the live water snap
 * points, then writes a compact self-hosted record to src/data/angkorElevation.json.
 * Ground samples exclude temple terraces, galleries, and tree canopy.
 * The default low-poly scene and film read that record and do not fetch the
 * DSM or 3D Tiles at runtime.
 *
 * Requires GDAL (`gdalinfo` / Python osgeo) and network access to the public
 * COG. Raw downloads stay in gitignored .data-cache/. Do not invent heights.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DSM_URL =
  "https://storage.googleapis.com/open-cogs/planet-stac/angkor-wat/3d-geofox.ai/angkor-wat-dsm.tif";
const OUT = join(ROOT, "src/data/angkorElevation.json");

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

function round4(value) {
  return Number(value.toFixed(4));
}

async function loadSamplePoints() {
  const server = await createServer({
    root: ROOT,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "error",
  });
  try {
    const coords = await server.ssrLoadModule("/src/geo/coordinates.ts");
    const water = await server.ssrLoadModule("/src/reconstruction/reflectionWater.ts");
    const openGround = await server.ssrLoadModule("/src/geo/openGround.ts");
    const causeway = coords.landmarkScenePosition("westernCauseway");
    const westGate = coords.landmarkScenePosition("westGate");
    const courtyard = causeway.clone().lerp(westGate, 0.42);
    const waterLayer = water.createReflectionWater();
    const ground = openGround.openGroundSamples();
    if (ground.length < 3) {
      throw new Error("Open-ground sample set is incomplete");
    }
    return {
      ground,
      water: [
        { id: "northPond", x: waterLayer.pondCenters[0].x, z: waterLayer.pondCenters[0].z },
        { id: "southPond", x: waterLayer.pondCenters[1].x, z: waterLayer.pondCenters[1].z },
        { id: "causewayN", x: causeway.x, z: causeway.z + 36 },
        { id: "causewayS", x: causeway.x, z: causeway.z - 36 },
        { id: "causewayNE", x: causeway.x + 48, z: causeway.z + 28 },
        { id: "causewaySW", x: causeway.x - 48, z: causeway.z - 28 },
      ],
      courtyard: { id: "courtyard", x: courtyard.x, z: courtyard.z },
    };
  } finally {
    await server.close();
  }
}

function sampleDsm(points) {
  const py = `
import json, math, sys
from osgeo import gdal, osr

gdal.UseExceptions()
WGS84_A = 6378137.0
WGS84_F = 1 / 298.257223563
WGS84_E2 = WGS84_F * (2 - WGS84_F)
ORIGIN = (13.4125, 103.867, 0.0)
DSM = "/vsicurl/${DSM_URL}"

def deg2rad(d):
    return d * math.pi / 180.0

def geodetic_to_ecef(lat, lon, h=0.0):
    latr, lonr = deg2rad(lat), deg2rad(lon)
    sl, cl = math.sin(latr), math.cos(latr)
    n = WGS84_A / math.sqrt(1 - WGS84_E2 * sl * sl)
    return ((n + h) * cl * math.cos(lonr), (n + h) * cl * math.sin(lonr), (n * (1 - WGS84_E2) + h) * sl)

def enu_to_ecef(east, north, up):
    lat, lon, h = ORIGIN
    ox, oy, oz = geodetic_to_ecef(lat, lon, h)
    latr, lonr = deg2rad(lat), deg2rad(lon)
    sl, cl = math.sin(latr), math.cos(latr)
    so, co = math.sin(lonr), math.cos(lonr)
    dx = -so * east - sl * co * north + cl * co * up
    dy = co * east - sl * so * north + cl * so * up
    dz = cl * north + sl * up
    return ox + dx, oy + dy, oz + dz

def ecef_to_geodetic(x, y, z):
    lon = math.atan2(y, x)
    p = math.hypot(x, y)
    lat = math.atan2(z, p * (1 - WGS84_E2))
    for _ in range(8):
        sl = math.sin(lat)
        n = WGS84_A / math.sqrt(1 - WGS84_E2 * sl * sl)
        h = p / math.cos(lat) - n
        lat = math.atan2(z, p * (1 - WGS84_E2 * n / (n + h)))
    sl = math.sin(lat)
    n = WGS84_A / math.sqrt(1 - WGS84_E2 * sl * sl)
    h = p / math.cos(lat) - n
    return math.degrees(lat), math.degrees(lon), h

def scene_to_wgs84(x, z):
    return ecef_to_geodetic(*enu_to_ecef(-x, z, 0.0))

ds = gdal.Open(DSM)
gt = ds.GetGeoTransform()
band = ds.GetRasterBand(1)
src = osr.SpatialReference(); src.ImportFromEPSG(4326)
src.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
dst = osr.SpatialReference(); dst.ImportFromEPSG(32648)
dst.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
tx = osr.CoordinateTransformation(src, dst)

def sample(lat, lon):
    e, n, _ = tx.TransformPoint(lon, lat)
    px = (e - gt[0]) / gt[1]
    py = (n - gt[3]) / gt[5]
    ix, iy = int(math.floor(px)), int(math.floor(py))
    if ix < 0 or iy < 0 or ix >= ds.RasterXSize or iy >= ds.RasterYSize:
        raise SystemExit(f"DSM sample out of range at {lat},{lon}")
    return float(band.ReadAsArray(ix, iy, 1, 1)[0, 0]), e, n, ix, iy

def neighborhood(ix, iy, radius=5):
    x0 = max(0, ix - radius)
    y0 = max(0, iy - radius)
    x1 = min(ds.RasterXSize, ix + radius + 1)
    y1 = min(ds.RasterYSize, iy + radius + 1)
    arr = band.ReadAsArray(x0, y0, x1 - x0, y1 - y0)
    vals = sorted(float(v) for v in arr.flatten() if math.isfinite(float(v)))
    if not vals:
        raise SystemExit("DSM neighborhood is empty")
    def pct(p):
        i = min(len(vals) - 1, max(0, int(round((len(vals) - 1) * p))))
        return vals[i]
    return {
        "min": vals[0],
        "p20": pct(0.2),
        "median": pct(0.5),
        "max": vals[-1],
        "range": vals[-1] - vals[0],
    }

points = json.load(sys.stdin)
rows = []
for group in ("ground", "water"):
    for point in points[group]:
        lat, lon, _ = scene_to_wgs84(point["x"], point["z"])
        dsm, easting, northing, ix, iy = sample(lat, lon)
        row = {
            "group": group,
            "id": point["id"],
            "x": point["x"],
            "z": point["z"],
            "latDeg": lat,
            "lonDeg": lon,
            "eastingM": easting,
            "northingM": northing,
            "dsmM": dsm,
        }
        if group == "ground":
            stats = neighborhood(ix, iy)
            # A DSM records canopy and masonry. Use the local 20th percentile
            # when the 7 m window is mixed, otherwise the centre pixel.
            row["bareGroundM"] = stats["p20"] if stats["range"] > 1.8 else dsm
            row["neighborhoodMinM"] = stats["min"]
            row["neighborhoodMaxM"] = stats["max"]
            row["neighborhoodRangeM"] = stats["range"]
        rows.append(row)
court = points["courtyard"]
lat, lon, _ = scene_to_wgs84(court["x"], court["z"])
dsm, easting, northing, _, _ = sample(lat, lon)
rows.append({
    "group": "courtyard",
    "id": "courtyard",
    "x": court["x"],
    "z": court["z"],
    "latDeg": lat,
    "lonDeg": lon,
    "eastingM": easting,
    "northingM": northing,
    "dsmM": dsm,
})
json.dump(rows, open(${JSON.stringify(join(ROOT, ".data-cache/dsm-samples.json"))}, "w"))
`;
  const result = spawnSync("python3", ["-c", py], {
    input: JSON.stringify(points),
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || "DSM sampling failed");
  }
  return JSON.parse(readFileSync(join(ROOT, ".data-cache/dsm-samples.json"), "utf8"));
}

async function main() {
  const points = await loadSamplePoints();
  mkdirSync(join(ROOT, ".data-cache"), { recursive: true });
  writeFileSync(
    join(ROOT, ".data-cache/elevation-sample-points.json"),
    `${JSON.stringify(points, null, 2)}\n`,
  );
  const samples = sampleDsm(points);
  const rawBare = samples
    .filter((row) => row.group === "ground")
    .map((row) => row.bareGroundM);
  const rawMedian = median(rawBare);
  if (rawMedian === null) throw new Error("DSM ground samples are empty");
  const groundSamples = rawBare.filter((value) => value <= rawMedian + 2.5);
  const sampledGround = median(groundSamples.length > 0 ? groundSamples : rawBare);
  if (sampledGround === null) throw new Error("DSM bare-ground samples are empty");
  const waterSamples = samples
    .filter((row) => row.group === "water" && row.dsmM <= sampledGround + 1.4)
    .map((row) => row.dsmM);
  const sampledWater = median(waterSamples);
  const courtyard = samples.find((row) => row.group === "courtyard");
  if (!courtyard) throw new Error("DSM courtyard sample is missing");

  const payload = {
    schemaVersion: 1,
    source: {
      name: "Planet Labs / Geofox Angkor Wat DSM",
      url: DSM_URL,
      format: "Cloud Optimized GeoTIFF",
      crs: "EPSG:32648",
      pixelSizeM: 0.7,
      verticalUnit: "metre",
    },
    frame: {
      unitMetres: 1,
      originWgs84: { latDeg: 13.4125, lonDeg: 103.867, heightM: 0 },
      sceneY: "DSM height used as scene Y; tile reorientation places the site near this vertical range",
    },
    method: {
      ground: "median of open-lawn DSM samples outside the OSM outer gallery, using the local 20th percentile when the 7 m window range exceeds 1.8 m, then +0.08 m",
      water: "median of water samples at or below sampledGround + 1.4 m, then +0.42 m",
      courtyardDsm: "DSM height at the living-courtyard origin; the stylized deck sits on groundY",
    },
    sampledGroundM: round4(sampledGround),
    sampledWaterM: sampledWater === null ? null : round4(sampledWater),
    groundY: round4(sampledGround + 0.08),
    waterY: round4((sampledWater ?? sampledGround - 0.35) + 0.42),
    courtyardDsmM: round4(courtyard.dsmM),
    samples: samples.map((row) => ({
      group: row.group,
      id: row.id,
      x: round4(row.x),
      z: round4(row.z),
      latDeg: Number(row.latDeg.toFixed(7)),
      lonDeg: Number(row.lonDeg.toFixed(7)),
      dsmM: round4(row.dsmM),
      ...(row.bareGroundM === undefined
        ? {}
        : {
            bareGroundM: round4(row.bareGroundM),
            neighborhoodRangeM: round4(row.neighborhoodRangeM),
          }),
    })),
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(
    `Baked DSM elevation groundY=${payload.groundY} waterY=${payload.waterY} courtyardDsm=${payload.courtyardDsmM} → src/data/angkorElevation.json`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
