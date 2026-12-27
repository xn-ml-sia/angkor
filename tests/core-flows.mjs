import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DIST,
  ROOT,
  assert,
  launchBrowser,
  openApp,
  startStaticServer,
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
  const title = await page.locator("h1").innerText();
  assert(title.includes("Angkor Wat"), `Missing title, got ${title}`);
  await page.locator("[data-layer='lowpoly']").waitFor();
  await page.locator("[data-temple-toggle]").waitFor();
  await page.locator("[data-credits-open]").waitFor();
}

async function testLayerSwitch(page) {
  for (const mode of ["hybrid", "tiles", "lowpoly"]) {
    await page.locator(`[data-layer='${mode}']`).click({ force: true });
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
    await page.locator(`[data-tod='${tod}']`).click({ force: true });
    await page.waitForFunction(
      (expected) => window.__ANGKOR__.getState().timeOfDay === expected,
      tod,
    );
  }
}

async function testTempleSearchFlyTo(page) {
  await page.evaluate(() => window.__ANGKOR__.resume());
  await page.locator("[data-temple-toggle]").click({ force: true });
  await page.locator("[data-temple-search]").fill("Bayon");
  await page.locator(".temple-item[data-temple-id='bayon']").waitFor();
  await page.evaluate(() => {
    document.querySelector(".temple-item[data-temple-id='bayon']")?.click();
  });
  await page.waitForTimeout(2500);
  const current = await state(page);
  const target = current.target;
  const moved = Math.hypot(target[0], target[2]) > 200;
  assert(moved, `Fly-to Bayon did not leave the Angkor Wat origin; target=${target}`);
  const selected = await page.locator(".temple-item[data-temple-id='bayon']").count();
  assert(selected >= 1, "Bayon search result missing");
  await page.evaluate(() => window.__ANGKOR__.pause());
}

async function testContinuousZoom(page) {
  await page.evaluate(() => {
    window.__ANGKOR__.resume();
    window.__ANGKOR__.applyPreset("overview");
  });
  await page.waitForTimeout(200);
  const before = await state(page);
  const canvas = page.locator("#viewport");
  const box = await canvas.boundingBox();
  assert(box, "Viewport canvas is missing");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -1200);
  await page.waitForTimeout(400);
  const after = await state(page);
  const beforeAlt = before.camera[1];
  const afterAlt = after.camera[1];
  assert(
    Math.abs(afterAlt - beforeAlt) > 2 || Math.hypot(after.camera[0] - before.camera[0], after.camera[2] - before.camera[2]) > 2,
    `Continuous zoom did not move the camera (beforeY=${beforeAlt}, afterY=${afterAlt})`,
  );
  await page.evaluate(() => window.__ANGKOR__.pause());
}

async function testWalkFly(page) {
  await page.evaluate(() => {
    window.__ANGKOR__.resume();
    window.__ANGKOR__.applyPreset("living-courtyard");
  });
  await page.waitForTimeout(250);
  const before = await state(page);
  await page.locator("#viewport").click({ position: { x: 40, y: 40 } });
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(500);
  await page.keyboard.up("KeyW");
  const after = await state(page);
  const dist = Math.hypot(
    after.camera[0] - before.camera[0],
    after.camera[1] - before.camera[1],
    after.camera[2] - before.camera[2],
  );
  assert(dist > 0.4, `Walk/fly did not move the camera (delta=${dist.toFixed(3)} m)`);
  await page.evaluate(() => window.__ANGKOR__.pause());
}

async function testFilmMode(browser, baseUrl) {
  const page = await openApp(browser, baseUrl, "/?mode=film&headless=1&t=0");
  await page.waitForFunction(() => window.__ANGKOR_FILM__?.ready === true, null, { timeout: 180000 });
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
  await waitForSceneReady(live, { snap: false });
  await live.evaluate(() => window.__ANGKOR__.resume());
  await live.locator("[data-film]").click({ force: true });
  await live.waitForFunction(() => document.body.classList.contains("film-mode"), null, {
    timeout: 60000,
  });
  await live.locator("[data-film-exit]").click({ force: true });
  await live.waitForFunction(() => !document.body.classList.contains("film-mode"));
  await live.waitForTimeout(400);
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
  await waitForSceneReady(page, { snap: false });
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
