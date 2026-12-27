import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DIST,
  ROOT,
  assert,
  launchBrowser,
  openApp,
  startStaticServer,
  waitForAnimationFrames,
  waitForSceneReady,
} from "../scripts/qa-helpers.mjs";

function almostEqual(a, b, eps = 1e-3) {
  return Math.abs(a - b) <= eps;
}

function vectorsClose(a, b, eps = 0.05) {
  return a.every((value, index) => almostEqual(value, b[index], eps));
}

async function state(page) {
  return page.evaluate(() => window.__ANGKOR__.getState());
}

async function testInitialLoad(page) {
  const current = await state(page);
  assert(current.layerMode === "lowpoly", `Expected default lowpoly, got ${current.layerMode}`);
  assert(current.timeOfDay === "golden", `Expected default golden hour, got ${current.timeOfDay}`);
  assert(current.templeCount === 104, `Expected 104 temples, got ${current.templeCount}`);
  assert(current.worldReady === true, "World did not finish staged loading");
  const title = await page.locator("h1").innerText();
  assert(title.includes("Angkor Wat"), `Missing title, got ${title}`);
  await page.locator("[data-layer='lowpoly']").waitFor({ state: "visible" });
  await page.locator("[data-temple-toggle]").waitFor({ state: "visible" });
  await page.locator("[data-credits-open]").waitFor({ state: "visible" });
}

async function testLayerSwitch(page) {
  for (const mode of ["hybrid", "tiles", "lowpoly"]) {
    await page.locator(`[data-layer='${mode}']`).click();
    await page.waitForFunction(
      (expected) => window.__ANGKOR__.getState().layerMode === expected,
      mode,
    );
    const current = await state(page);
    assert(current.layerMode === mode, `Layer mode did not switch to ${mode}`);
    if (mode === "tiles") {
      assert(current.parkVisible === false, "Park should hide in 3D Tiles mode");
    } else {
      assert(current.parkVisible === true, `Park should stay visible in ${mode}`);
    }
  }
}

async function testTimeOfDay(page) {
  for (const tod of ["dawn", "noon", "dusk", "golden"]) {
    await page.locator(`[data-tod='${tod}']`).click();
    await page.waitForFunction(
      (expected) => window.__ANGKOR__.getState().timeOfDay === expected,
      tod,
    );
  }
}

async function testTempleSearchFlyTo(page) {
  await page.locator("[data-temple-toggle]").click();
  await page.locator("[data-temple-search]").fill("Bayon");
  const bayon = page.locator(".temple-item[data-temple-id='bayon']");
  await bayon.waitFor({ state: "visible" });
  await waitForAnimationFrames(page, 2);
  await bayon.click({ timeout: 300000 });
  await page.waitForFunction(() => {
    const target = window.__ANGKOR__.getState().target;
    return Math.hypot(target[0], target[2]) > 200;
  }, null, { timeout: 300000 });
}

async function testContinuousZoom(page) {
  await page.locator("[data-preset='overview']").click();
  await page.waitForFunction(() => window.__ANGKOR__.getState().preset === "overview", null, {
    timeout: 300000,
  });
  await waitForAnimationFrames(page, 2);
  const before = await state(page);
  const canvas = page.locator("#viewport");
  const box = await canvas.boundingBox();
  assert(box, "Viewport canvas is missing");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -1200);
  await page.waitForFunction(
    (start) => {
      const camera = window.__ANGKOR__.getState().camera;
      return (
        Math.abs(camera[1] - start[1]) > 2 ||
        Math.hypot(camera[0] - start[0], camera[2] - start[2]) > 2
      );
    },
    before.camera,
    { timeout: 300000 },
  );
}

async function testWalkFly(page) {
  await page.locator("[data-preset='living-courtyard']").click();
  await page.waitForFunction(() => window.__ANGKOR__.getState().preset === "living-courtyard", null, {
    timeout: 300000,
  });
  await waitForAnimationFrames(page, 2);
  const before = await state(page);
  await page.locator("#viewport").click({ position: { x: 480, y: 400 } });
  await page.keyboard.down("KeyW");
  try {
    await page.waitForFunction(
      (start) => {
        const camera = window.__ANGKOR__.getState().camera;
        return Math.hypot(camera[0] - start[0], camera[1] - start[1], camera[2] - start[2]) > 0.4;
      },
      before.camera,
      { timeout: 300000 },
    );
  } finally {
    await page.keyboard.up("KeyW");
  }
}

async function testFilmMode(browser, baseUrl) {
  const page = await openApp(browser, baseUrl, "/?mode=film&headless=1&t=0");
  await page.waitForFunction(() => window.__ANGKOR_FILM__?.ready === true, null, { timeout: 300000 });
  const film = await page.evaluate(() => ({
    duration: window.__ANGKOR_FILM__.duration,
    fps: window.__ANGKOR_FILM__.fps,
    ready: window.__ANGKOR_FILM__.ready,
  }));
  assert(film.duration === 90, `Film duration ${film.duration} != 90`);
  assert(film.fps === 24, `Film fps ${film.fps} != 24`);

  const seekA = await page.evaluate(() => {
    window.__ANGKOR_FILM__.seek(12);
    return window.__ANGKOR_FILM__.debug();
  });
  await page.evaluate(() => window.__ANGKOR_FILM__.seek(40));
  const seekB = await page.evaluate(() => {
    window.__ANGKOR_FILM__.seek(12);
    return window.__ANGKOR_FILM__.debug();
  });
  assert(almostEqual(seekA.timeSec, 12, 1e-6), `Seek time ${seekA.timeSec} != 12`);
  assert(vectorsClose(seekA.camera, seekB.camera, 0.02), "Film seek is not deterministic");
  await page.close();

  const live = await openApp(browser, baseUrl, "/");
  await waitForSceneReady(live);
  await live.locator("[data-film]").click();
  await live.waitForFunction(() => document.body.classList.contains("film-mode"), null, {
    timeout: 300000,
  });
  await live.locator("[data-film-exit]").click();
  await live.waitForFunction(() => !document.body.classList.contains("film-mode"));
  await live.waitForFunction(() => window.__ANGKOR__.getState().worldReady === true, null, {
    timeout: 180000,
  });
  const restored = await state(live);
  assert(restored.layerMode === "lowpoly", "Exiting film mode should restore low-poly");
  assert(restored.templeCount === 104, "Temple catalogue missing after film exit");
  assert(restored.parkVisible === true, "Park world missing after film exit");
  const hudVisible = await live.locator("[data-layer='lowpoly']").isVisible();
  assert(hudVisible, "Exploration HUD missing after film exit");
  await live.close();
}

export async function runCoreFlows({ browser, baseUrl }) {
  const results = [];
  const page = await openApp(browser, baseUrl, "/");
  await waitForSceneReady(page);
  const cases = [
    ["initial load", () => testInitialLoad(page)],
    ["layer switching", () => testLayerSwitch(page)],
    ["time of day", () => testTimeOfDay(page)],
    ["temple search and fly-to", () => testTempleSearchFlyTo(page)],
    ["continuous zoom", () => testContinuousZoom(page)],
    ["walk/fly", () => testWalkFly(page)],
  ];
  try {
    for (const [name, run] of cases) {
      await run();
      results.push({ name, ok: true });
      console.log(`PASS  ${name}`);
    }
  } finally {
    await page.close();
  }
  await testFilmMode(browser, baseUrl);
  results.push({ name: "film mode entry, seek, exit", ok: true });
  console.log("PASS  film mode entry, seek, exit");
  return results;
}

async function main() {
  const { server, baseUrl } = await startStaticServer(DIST);
  const browser = await launchBrowser();
  try {
    const results = await runCoreFlows({ browser, baseUrl });
    mkdirSync(join(ROOT, "qa-output"), { recursive: true });
    writeFileSync(join(ROOT, "qa-output", "core-flows.json"), JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
