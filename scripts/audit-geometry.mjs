#!/usr/bin/env node
/**
 * Live-scene geometry audit.
 * Checks temple coordinates, terrain seating, instanced park temples,
 * and overlaps between the hero temple and surrounding massing.
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DIST,
  ROOT,
  ensureDir,
  launchBrowser,
  openApp,
  startStaticServer,
  waitForSceneReady,
} from "./qa-helpers.mjs";

const ANCHOR = { latDeg: 13.4125, lonDeg: 103.867, heightM: 0 };
const WGS84_A = 6378137;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);

const COORD_TOLERANCE_M = 1.5;
const INSTANCE_TOLERANCE_M = 1.5;
const FLOAT_TOLERANCE_M = 6;
const SINK_TOLERANCE_M = 4;
const HERO_FLOAT_TOLERANCE_M = 8;
const HERO_SINK_TOLERANCE_M = 5;

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function geodeticToEcef({ latDeg, lonDeg, heightM = 0 }) {
  const lat = degToRad(latDeg);
  const lon = degToRad(lonDeg);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  return {
    x: (n + heightM) * cosLat * Math.cos(lon),
    y: (n + heightM) * cosLat * Math.sin(lon),
    z: (n * (1 - WGS84_E2) + heightM) * sinLat,
  };
}

function wgs84ToScene(latDeg, lonDeg) {
  const point = geodeticToEcef({ latDeg, lonDeg, heightM: 0 });
  const origin = geodeticToEcef(ANCHOR);
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  const dz = point.z - origin.z;
  const lat = degToRad(ANCHOR.latDeg);
  const lon = degToRad(ANCHOR.lonDeg);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const sinLon = Math.sin(lon);
  const cosLon = Math.cos(lon);
  const eastM = -sinLon * dx + cosLon * dy;
  const northM = -sinLat * cosLon * dx - sinLat * sinLon * dy + cosLat * dz;
  return { x: -eastM, y: 0, z: northM };
}

function hypot2(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function boxesOverlap(a, b, pad = 0) {
  return !(
    a.max[0] < b.min[0] - pad ||
    a.min[0] > b.max[0] + pad ||
    a.max[1] < b.min[1] - pad ||
    a.min[1] > b.max[1] + pad ||
    a.max[2] < b.min[2] - pad ||
    a.min[2] > b.max[2] + pad
  );
}

function overlapVolume(a, b) {
  const dx = Math.max(0, Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]));
  const dy = Math.max(0, Math.min(a.max[1], b.max[1]) - Math.max(a.min[1], b.min[1]));
  const dz = Math.max(0, Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]));
  return dx * dy * dz;
}

async function collectScene(page) {
  return page.evaluate(() => {
    const qa = window.__ANGKOR_QA__;
    const state = window.__ANGKOR__.getState();
    window.__ANGKOR__.pause();
    const temples = qa.getTempleInstances();
    const instanced = qa.getInstancedTemples();
    const hero = qa.getHeroBounds();
    const massing = qa.getMassingBounds();
    const parkBounds = qa.getParkTempleBounds();
    const terrain = temples.map((temple) => ({
      id: temple.id,
      ...qa.sampleTerrain(temple.instancePosition[0], temple.instancePosition[2]),
    }));
    const heroSamples = [];
    const cx = (hero.min[0] + hero.max[0]) / 2;
    const cz = (hero.min[2] + hero.max[2]) / 2;
    for (const [x, z] of [
      [cx, cz],
      [hero.min[0], hero.min[2]],
      [hero.min[0], hero.max[2]],
      [hero.max[0], hero.min[2]],
      [hero.max[0], hero.max[2]],
    ]) {
      heroSamples.push(qa.sampleTerrain(x, z));
    }
    return {
      state,
      catalogueCount: qa.catalogueCount,
      catalogue: qa.getCatalogue(),
      temples,
      instanced,
      hero,
      massing,
      parkBounds,
      terrain,
      heroSamples,
      groundY: qa.getGroundY(),
      massingVisible: qa.massingVisible(),
      heroVisible: qa.heroVisible(),
    };
  });
}

function auditScene(scene, { displacedId = null } = {}) {
  const errors = [];
  const warnings = [];
  const evidence = [];

  if (scene.catalogueCount !== 104 || scene.catalogue.length !== 104) {
    errors.push(
      `Expected 104 catalogue temples, found catalogueCount=${scene.catalogueCount} length=${scene.catalogue.length}`,
    );
  }
  if (scene.temples.length !== 104) {
    errors.push(`Expected 104 park temple instances, found ${scene.temples.length}`);
  }
  if (scene.state.templeCount !== 104) {
    errors.push(`Debug templeCount is ${scene.state.templeCount}, expected 104`);
  }

  const catalogueById = new Map(scene.catalogue.map((temple) => [temple.id, temple]));
  for (const temple of scene.temples) {
    const recorded = catalogueById.get(temple.id);
    if (!recorded) {
      errors.push(`Scene instance ${temple.id} is not in the catalogue`);
      continue;
    }
    if (recorded.latDeg !== temple.latDeg || recorded.lonDeg !== temple.lonDeg) {
      errors.push(
        `${temple.id} scene lat/lon ${temple.latDeg},${temple.lonDeg} != catalogue ${recorded.latDeg},${recorded.lonDeg}`,
      );
    }
    const expected = wgs84ToScene(temple.latDeg, temple.lonDeg);
    const catalogueDelta = hypot2(
      temple.cataloguePosition[0],
      temple.cataloguePosition[2],
      expected.x,
      expected.z,
    );
    const instanceDelta = hypot2(
      temple.instancePosition[0],
      temple.instancePosition[2],
      expected.x,
      expected.z,
    );
    if (catalogueDelta > COORD_TOLERANCE_M) {
      errors.push(
        `${temple.id} catalogue projection is ${catalogueDelta.toFixed(2)} m from independent WGS84 transform`,
      );
    }
    if (instanceDelta > INSTANCE_TOLERANCE_M) {
      errors.push(
        `${temple.id} instance is ${instanceDelta.toFixed(2)} m from expected scene position (${expected.x.toFixed(2)}, ${expected.z.toFixed(2)})`,
      );
      evidence.push({
        kind: "coordinate",
        id: temple.id,
        expected,
        actual: temple.instancePosition,
        deltaM: instanceDelta,
      });
    }
  }

  const instancedById = new Map();
  for (const sample of scene.instanced) {
    if (!sample.templeId) {
      warnings.push(`Instanced mesh ${sample.meshName}[${sample.index}] has no temple id`);
      continue;
    }
    if (sample.meshName.endsWith("-stone")) instancedById.set(sample.templeId, sample);
  }

  const skipMesh = new Set(["angkor-wat", "angkor-thom"]);
  for (const temple of scene.temples) {
    if (skipMesh.has(temple.id) || temple.archetype === "city-walls" || temple.archetype === "angkor-wat") {
      continue;
    }
    const sample = instancedById.get(temple.id);
    if (!sample) {
      errors.push(`No InstancedMesh stone sample for ${temple.id} (${temple.archetype})`);
      continue;
    }
    const delta = hypot2(
      sample.position[0],
      sample.position[2],
      temple.instancePosition[0],
      temple.instancePosition[2],
    );
    if (delta > INSTANCE_TOLERANCE_M) {
      errors.push(
        `${temple.id} InstancedMesh ${sample.meshName}[${sample.index}] is ${delta.toFixed(2)} m from the park instance`,
      );
    }
  }

  const terrainById = new Map(scene.terrain.map((sample) => [sample.id, sample]));
  for (const temple of scene.temples) {
    const terrain = terrainById.get(temple.id);
    const sample = instancedById.get(temple.id);
    if (!sample) continue;
    const baseY = sample.position[1];
    if (!terrain || terrain.y === null) {
      const message = `${temple.id} had no terrain hit at (${temple.instancePosition[0].toFixed(1)}, ${temple.instancePosition[2].toFixed(1)})`;
      errors.push(message);
      evidence.push({
        kind: "missing-terrain",
        id: temple.id,
        x: temple.instancePosition[0],
        z: temple.instancePosition[2],
      });
      continue;
    }
    const gap = baseY - terrain.y;
    const floating = gap > FLOAT_TOLERANCE_M;
    const sinking = gap < -SINK_TOLERANCE_M;
    if (displacedId && temple.id === displacedId) {
      if (!floating && !sinking) {
        errors.push(
          `Self-test displacement of ${temple.id} was not detected (baseY=${baseY.toFixed(2)}, terrainY=${terrain.y.toFixed(2)}, gap=${gap.toFixed(2)})`,
        );
      } else {
        evidence.push({
          kind: "self-test-detected",
          id: temple.id,
          baseY,
          terrainY: terrain.y,
          gap,
        });
      }
      continue;
    }
    if (floating || sinking) {
      const message = `${temple.id} ${floating ? "floats above" : "sinks into"} terrain by ${Math.abs(gap).toFixed(2)} m (baseY=${baseY.toFixed(2)}, terrainY=${terrain.y.toFixed(2)}, hit=${terrain.hitName})`;
      errors.push(message);
      evidence.push({
        kind: floating ? "floating" : "sinking",
        id: temple.id,
        baseY,
        terrainY: terrain.y,
        gap,
        hitName: terrain.hitName,
      });
    }
  }

  const heroTerrainHits = scene.heroSamples.filter((sample) => sample.y !== null);
  if (heroTerrainHits.length === 0) {
    errors.push("Hero temple terrain samples missed the ground");
  } else {
    const terrainY =
      heroTerrainHits.map((sample) => sample.y).sort((a, b) => a - b)[
        Math.floor(heroTerrainHits.length / 2)
      ];
    const heroBase = scene.hero.min[1];
    const gap = heroBase - terrainY;
    if (gap > HERO_FLOAT_TOLERANCE_M || gap < -HERO_SINK_TOLERANCE_M) {
      const message = `Hero temple ${gap > 0 ? "floats above" : "sinks into"} terrain by ${Math.abs(gap).toFixed(2)} m (baseY=${heroBase.toFixed(2)}, terrainY=${terrainY.toFixed(2)})`;
      errors.push(message);
      evidence.push({ kind: "hero-terrain", gap, heroBase, terrainY, samples: scene.heroSamples });
    }
  }

  if (scene.heroVisible && scene.massingVisible) {
    const volume = overlapVolume(scene.hero, scene.massing);
    if (volume > 50) {
      const message = `Hero temple overlaps surrounding massing (AABB volume ${volume.toFixed(1)} m³)`;
      warnings.push(message);
      evidence.push({
        kind: "hero-massing-overlap",
        volume,
        hero: scene.hero,
        massing: scene.massing,
      });
    }
  }

  for (const park of scene.parkBounds) {
    if (park.name === "angkor-wat" || park.name === "angkor-thom") continue;
    if (!boxesOverlap(scene.hero, park, -2)) continue;
    const volume = overlapVolume(scene.hero, park);
    if (volume > 80) {
      const message = `Hero temple overlaps park massing ${park.name} (AABB volume ${volume.toFixed(1)} m³)`;
      errors.push(message);
      evidence.push({ kind: "hero-park-overlap", id: park.name, volume, park, hero: scene.hero });
    }
  }

  return { errors, warnings, evidence };
}

async function main() {
  const selfTest = process.argv.includes("--self-test");
  if (!existsSync(join(DIST, "index.html"))) {
    throw new Error("dist/ is missing. Run npm run build first.");
  }

  const { server, baseUrl } = await startStaticServer(DIST);
  const browser = await launchBrowser();
  const outDir = ensureDir(join(ROOT, "qa-output"));
  try {
    const page = await openApp(browser, baseUrl, "/");
    await waitForSceneReady(page, { requireSnap: true, snapTimeout: 360000 });
    const snapped = await page.evaluate(() => window.__ANGKOR__.getState().reconstructionSnapped);
    if (!snapped) throw new Error("Geometry audit requires terrain snap so hill temples are seated.");
    const baseline = await collectScene(page);
    const baselineResult = auditScene(baseline);

    let selfTestResult = null;
    if (selfTest) {
      const target = baseline.temples.find((temple) => temple.id === "bayon") ?? baseline.temples[1];
      await page.evaluate((id) => {
        window.__ANGKOR_QA__.displaceTempleForSelfTest(id, 40);
      }, target.id);
      const displaced = await collectScene(page);
      selfTestResult = auditScene(displaced, { displacedId: target.id });
      await page.evaluate(() => window.__ANGKOR_QA__.restoreSelfTestDisplacement());
      const detected = selfTestResult.evidence.some((item) => item.kind === "self-test-detected");
      if (!detected) {
        selfTestResult.errors.push("Self-test failed: displaced Bayon was not flagged");
      }
    }

    const report = {
      generatedAt: new Date().toISOString(),
      templeCount: baseline.temples.length,
      instancedSamples: baseline.instanced.length,
      groundY: baseline.groundY,
      hero: baseline.hero,
      massing: baseline.massing,
      baseline: baselineResult,
      selfTest: selfTestResult,
    };
    const reportPath = join(outDir, selfTest ? "geometry-audit-self-test.json" : "geometry-audit.json");
    writeFileSync(reportPath, JSON.stringify(report, null, 2));

    console.log(`Geometry audit wrote ${reportPath}`);
    console.log(`Temples: ${baseline.temples.length}; instanced samples: ${baseline.instanced.length}`);
    for (const warning of baselineResult.warnings) console.warn(`WARN  ${warning}`);
    for (const error of baselineResult.errors) console.error(`ERROR ${error}`);

    if (selfTest) {
      console.log("Self-test warnings/errors after +40 m displacement:");
      for (const warning of selfTestResult.warnings) console.warn(`WARN  ${warning}`);
      for (const error of selfTestResult.errors) console.error(`ERROR ${error}`);
      const detected = selfTestResult.evidence.some((item) => item.kind === "self-test-detected");
      if (!detected) {
        console.error("Self-test did not detect the displaced temple");
        process.exitCode = 1;
        return;
      }
      console.log("Self-test detected the deliberately displaced temple.");
      return;
    }

    if (baselineResult.errors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
