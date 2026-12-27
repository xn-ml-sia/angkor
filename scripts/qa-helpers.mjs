import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const DIST = join(ROOT, "dist");

const CHROME_ARGS = [
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-webgl",
  "--ignore-gpu-blocklist",
  "--disable-gpu-sandbox",
  "--enable-unsafe-swiftshader",
];

function contentType(file) {
  switch (extname(file)) {
    case ".html":
      return "text/html";
    case ".js":
      return "text/javascript";
    case ".css":
      return "text/css";
    case ".svg":
      return "image/svg+xml";
    case ".json":
      return "application/json";
    case ".wasm":
      return "application/wasm";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    default:
      return "application/octet-stream";
  }
}

export function startStaticServer(root = DIST) {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    let file = join(root, decodeURIComponent(url.pathname));
    if (url.pathname === "/" || !extname(file)) file = join(root, "index.html");
    if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": contentType(file) });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolvePromise) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolvePromise({ server, port: address.port, baseUrl: `http://127.0.0.1:${address.port}` });
    });
  });
}

export async function launchBrowser() {
  const executablePath =
    process.env.CHROME_PATH ||
    (existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined);
  return chromium.launch({
    headless: true,
    executablePath,
    args: CHROME_ARGS,
  });
}

export async function openApp(browser, baseUrl, path = "/", viewport = { width: 1280, height: 720 }) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.setDefaultTimeout(60000);
  await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForFunction(() => window.__ANGKOR__ && window.__ANGKOR_QA__, null, {
    timeout: 180000,
  });
  return page;
}

export async function waitForSceneReady(page, { snap = true, snapTimeout = 360000, requireSnap = false } = {}) {
  await page.waitForFunction(() => Boolean(window.__ANGKOR__ && window.__ANGKOR_QA__), null, {
    timeout: 180000,
  });
  if (snap) {
    try {
      await page.waitForFunction(
        () => window.__ANGKOR__?.getState?.().reconstructionSnapped === true,
        null,
        { timeout: snapTimeout },
      );
    } catch (error) {
      if (requireSnap) throw error;
      console.warn(
        "Terrain snap did not finish in time; continuing against the current low-poly scene.",
      );
    }
  }
  await page.evaluate(async () => {
    if (document.fonts?.ready) {
      await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 2500))]);
    }
    window.__ANGKOR__?.pause?.();
  });
}

export function ensureDir(path) {
  mkdirSync(path, { recursive: true });
  return path;
}

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}
