#!/usr/bin/env node
import { existsSync } from "node:fs";
import { join } from "node:path";
import { DIST, ROOT, ensureDir, launchBrowser, startStaticServer } from "../scripts/qa-helpers.mjs";
import { runCoreFlows } from "./core-flows.mjs";
import { runScreenshotCheck } from "./screenshots.mjs";

async function main() {
  if (!existsSync(join(DIST, "index.html"))) {
    throw new Error("dist/ is missing. Run npm run build first.");
  }
  const { server, baseUrl } = await startStaticServer(DIST);
  const browser = await launchBrowser();
  try {
    await runCoreFlows({ browser, baseUrl });
    await runScreenshotCheck({
      browser,
      baseUrl,
      outDir: ensureDir(join(ROOT, "qa-output", "screenshots")),
    });
    console.log("Browser verification passed.");
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
