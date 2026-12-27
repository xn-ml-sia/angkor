import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  DIST,
  ROOT,
  assert,
  ensureDir,
  launchBrowser,
  openApp,
  startStaticServer,
  waitForAnimationFrames,
  waitForSceneReady,
} from "../scripts/qa-helpers.mjs";

const SHOTS = [
  { name: "overview-golden", preset: "overview", tod: "golden" },
  { name: "overview-dawn", preset: "overview", tod: "dawn" },
  { name: "overview-noon", preset: "overview", tod: "noon" },
  { name: "overview-dusk", preset: "overview", tod: "dusk" },
  { name: "park-atlas-golden", preset: "park-atlas", tod: "golden" },
  { name: "sanctuary-golden", preset: "central-sanctuary", tod: "golden" },
  { name: "pond-dusk", preset: "reflection-pond", tod: "dusk" },
];

function flagBroken(stats, name) {
  const problems = [];
  if (stats.width < 320 || stats.height < 240) problems.push("canvas too small");
  if (stats.meanLuma < 6) problems.push(`too dark (meanLuma=${stats.meanLuma.toFixed(2)})`);
  if (stats.variance < 18) problems.push(`too flat (variance=${stats.variance.toFixed(2)})`);
  if (stats.nearBlackRatio > 0.92) problems.push(`mostly black (${(stats.nearBlackRatio * 100).toFixed(1)}%)`);
  if (stats.uniqueishColors < 8) problems.push(`too few colours (${stats.uniqueishColors})`);
  if (problems.length) {
    throw new Error(`${name} looks blank or broken: ${problems.join("; ")}`);
  }
}

export async function runScreenshotCheck({ browser, baseUrl, outDir }) {
  const page = await openApp(browser, baseUrl, "/");
  await waitForSceneReady(page);
  const results = [];
  try {
    for (const shot of SHOTS) {
      await page.locator(`[data-tod='${shot.tod}']`).click();
      await page.locator(`[data-preset='${shot.preset}']`).click();
      await page.waitForFunction(
        ({ tod, preset }) => {
          const current = window.__ANGKOR__.getState();
          return current.timeOfDay === tod && current.preset === preset;
        },
        shot,
        { timeout: 300000 },
      );
      await waitForAnimationFrames(page, 3);
      const stats = await page.evaluate(() => window.__ANGKOR_QA__.canvasStats());
      flagBroken(stats, shot.name);
      const file = join(outDir, `${shot.name}.png`);
      await page.screenshot({ path: file, type: "png", timeout: 300000 });
      results.push({ ...shot, file, stats });
      console.log(
        `PASS  screenshot ${shot.name} luma=${stats.meanLuma.toFixed(1)} var=${stats.variance.toFixed(1)} colours=${stats.uniqueishColors}`,
      );
    }

    await page.locator("[data-tod='golden']").click();
    await page.locator("[data-preset='overview']").click();
    await page.waitForFunction(
      () => {
        const current = window.__ANGKOR__.getState();
        return current.timeOfDay === "golden" && current.preset === "overview";
      },
      null,
      { timeout: 300000 },
    );
    await waitForAnimationFrames(page, 3);
    const first = await page.evaluate(() => window.__ANGKOR_QA__.canvasStats());
    await page.locator("[data-preset='overview']").click();
    await waitForAnimationFrames(page, 2);
    const second = await page.evaluate(() => window.__ANGKOR_QA__.canvasStats());
    assert(
      Math.abs(first.meanLuma - second.meanLuma) < 8 && Math.abs(first.variance - second.variance) < 24,
      "Repeat overview capture was not stable",
    );
  } finally {
    await page.close();
  }
  writeFileSync(join(outDir, "screenshots.json"), JSON.stringify(results, null, 2));
  return results;
}

async function main() {
  const { server, baseUrl } = await startStaticServer(DIST);
  const browser = await launchBrowser();
  const outDir = ensureDir(join(ROOT, "qa-output", "screenshots"));
  try {
    await runScreenshotCheck({ browser, baseUrl, outDir });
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
