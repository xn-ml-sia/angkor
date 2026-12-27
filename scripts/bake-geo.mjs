#!/usr/bin/env node
/**
 * Offline bake of sourced WGS84 datasets into compact scene-metre assets.
 *
 * Source of truth remains the curated TypeScript catalogues. This script
 * projects every published coordinate into the Angkor Wat frame
 * (1 unit = 1 metre, origin 13.4125° N, 103.8670° E) and writes:
 *   - src/data/angkorGeo.json  (runtime lookup; no geodetic math in the browser)
 *   - public/data/angkor-geo.json (same payload, self-hosted static copy)
 *
 * Raw downloads, if a later ingest fetches them, belong in gitignored .data-cache/.
 * Do not invent coordinates here.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WGS84_A = 6378137;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function geodeticToEcef(coord) {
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

function wgs84ToScene(coord, origin) {
  const point = geodeticToEcef(coord);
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
  const eastM = -sinLon * dx + cosLon * dy;
  const northM = -sinLat * cosLon * dx - sinLat * sinLon * dy + cosLat * dz;
  const upM = cosLat * cosLon * dx + cosLat * sinLon * dy + sinLat * dz;
  return [-eastM, upM, northM];
}

function pointKey(latDeg, lonDeg, heightM = 0) {
  return heightM ? `${latDeg},${lonDeg},${heightM}` : `${latDeg},${lonDeg}`;
}

function addPoint(points, origin, latDeg, lonDeg, heightM = 0) {
  const key = pointKey(latDeg, lonDeg, heightM);
  if (points[key]) return;
  const scene = wgs84ToScene({ latDeg, lonDeg, heightM }, origin);
  points[key] = scene.map((value) => Number(value.toFixed(4)));
}

function addRing(points, origin, ring) {
  for (const pair of ring ?? []) {
    addPoint(points, origin, pair[0], pair[1]);
  }
}

function addPolygon(points, origin, polygon) {
  if (!polygon) return;
  addRing(points, origin, polygon.outer);
  for (const hole of polygon.holes ?? []) addRing(points, origin, hole);
  if (polygon.points) addRing(points, origin, polygon.points);
}

async function loadSources() {
  const server = await createServer({
    root: ROOT,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "error",
  });
  try {
    const landmarks = await server.ssrLoadModule("/src/geo/landmarks.ts");
    const footprints = await server.ssrLoadModule("/src/geo/footprints.ts");
    const temples = await server.ssrLoadModule("/src/data/angkorTemples.ts");
    const park = await server.ssrLoadModule("/src/data/parkFeatures.ts");
    return { landmarks, footprints, temples, park };
  } finally {
    await server.close();
  }
}

function collect(sources) {
  const origin = sources.landmarks.ANGKOR_WAT_ANCHOR;
  const points = {};
  addPoint(points, origin, origin.latDeg, origin.lonDeg, origin.heightM ?? 0);

  for (const landmark of Object.values(sources.landmarks.LANDMARKS)) {
    addPoint(
      points,
      origin,
      landmark.coordinate.latDeg,
      landmark.coordinate.lonDeg,
      landmark.coordinate.heightM ?? 0,
    );
  }

  const moat = sources.landmarks.MOAT_PERIMETER;
  const site = sources.landmarks.OSM_SITE_BBOX;
  for (const box of [moat, site, sources.park.ANGKOR_THOM_WALLS, sources.temples.ANGKOR_PARK_BBOX]) {
    addPoint(points, origin, box.south, box.west);
    addPoint(points, origin, box.south, box.east);
    addPoint(points, origin, box.north, box.west);
    addPoint(points, origin, box.north, box.east);
  }

  for (const value of Object.values(sources.footprints)) {
    if (!value || typeof value !== "object") continue;
    if (Array.isArray(value)) {
      for (const item of value) addPolygon(points, origin, item);
      continue;
    }
    if (value.outer || value.points) {
      addPolygon(points, origin, value);
      continue;
    }
    if (typeof value.latDeg === "number" && typeof value.lonDeg === "number") {
      addPoint(points, origin, value.latDeg, value.lonDeg, value.heightM ?? 0);
      continue;
    }
    for (const nested of Object.values(value)) {
      if (nested && typeof nested.latDeg === "number") {
        addPoint(points, origin, nested.latDeg, nested.lonDeg, nested.heightM ?? 0);
      }
    }
  }

  const temples = [];
  for (const temple of sources.temples.ANGKOR_TEMPLES) {
    addPoint(points, origin, temple.latDeg, temple.lonDeg);
    const scene = points[pointKey(temple.latDeg, temple.lonDeg)];
    temples.push({
      id: temple.id,
      latDeg: temple.latDeg,
      lonDeg: temple.lonDeg,
      x: scene[0],
      y: scene[1],
      z: scene[2],
    });
  }

  for (const ring of [
    sources.park.WEST_BARAY_RING,
    sources.park.EAST_BARAY_RING,
    sources.park.JAYATATAKA_RING,
    sources.park.SRAH_SRANG_RING,
    sources.park.SIEM_REAP_RIVER,
  ]) {
    addRing(points, origin, ring);
  }
  for (const hill of sources.park.PARK_HILLS) {
    addPoint(points, origin, hill.latDeg, hill.lonDeg);
  }

  return { origin, points, temples };
}

function verify(payload) {
  const origin = payload.points[pointKey(13.4125, 103.867, 0)] ?? payload.points["13.4125,103.867"];
  if (!origin) throw new Error("Bake is missing the Angkor Wat origin");
  const originError = Math.hypot(origin[0], origin[1], origin[2]);
  if (originError > 1e-3) {
    throw new Error(`Origin is not at scene zero (error ${originError} m)`);
  }
  if (payload.temples.length !== 104) {
    throw new Error(`Expected 104 temples, baked ${payload.temples.length}`);
  }
  const ids = new Set(payload.temples.map((temple) => temple.id));
  if (ids.size !== 104) throw new Error("Temple ids are not unique");
  const bayon = payload.temples.find((temple) => temple.id === "bayon");
  if (!bayon) throw new Error("Bayon is missing from the baked catalogue");
  const bayonRange = Math.hypot(bayon.x, bayon.z);
  if (bayonRange < 2500 || bayonRange > 4500) {
    throw new Error(`Bayon scene range ${bayonRange.toFixed(1)} m is outside the expected park neighbourhood`);
  }
}

async function main() {
  const sources = await loadSources();
  const { origin, points, temples } = collect(sources);
  const payload = {
    schemaVersion: 1,
    frame: {
      unitMetres: 1,
      originWgs84: {
        latDeg: origin.latDeg,
        lonDeg: origin.lonDeg,
        heightM: origin.heightM ?? 0,
      },
      axes: { x: "west", y: "up", z: "north" },
      projection: "WGS84 geodetic → ECEF → ENU → scene (+X west, +Y up, +Z north)",
    },
    sources: {
      temples: "src/data/angkorTemples.ts (OSM WGS84, retrieved 2026-12-23)",
      footprints: "src/geo/footprints.ts (OSM rings, retrieved 2026-12-22)",
      park: "src/data/parkFeatures.ts (OSM / published hill heights, retrieved 2026-12-23)",
      landmarks: "src/geo/landmarks.ts",
    },
    templeCount: temples.length,
    pointCount: Object.keys(points).length,
    temples,
    points,
  };
  verify(payload);

  const json = `${JSON.stringify(payload)}\n`;
  const srcOut = join(ROOT, "src/data/angkorGeo.json");
  const publicOut = join(ROOT, "public/data/angkor-geo.json");
  mkdirSync(dirname(srcOut), { recursive: true });
  mkdirSync(dirname(publicOut), { recursive: true });
  mkdirSync(join(ROOT, ".data-cache"), { recursive: true });
  writeFileSync(srcOut, json);
  writeFileSync(publicOut, json);
  console.log(
    `Baked ${payload.pointCount} scene points and ${payload.templeCount} temples → src/data/angkorGeo.json`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
