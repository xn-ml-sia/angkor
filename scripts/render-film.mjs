#!/usr/bin/env node
/**
 * Deterministic offline renderer for the 90s Angkor title sequence.
 * Steps window.__ANGKOR_FILM__.seek(frame / fps) against the built dist bundle.
 */
import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");

function parseArgs(argv) {
  const opts = {
    width: 1280,
    height: 720,
    fps: 24,
    start: 0,
    end: 90,
    out: "angkor-title-sequence.mp4",
    preview: false,
    keyframes: false,
    framesDir: "",
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === "--width" && next) {
      opts.width = Number(next);
      i += 1;
    } else if (arg === "--height" && next) {
      opts.height = Number(next);
      i += 1;
    } else if (arg === "--fps" && next) {
      opts.fps = Number(next);
      i += 1;
    } else if (arg === "--start" && next) {
      opts.start = Number(next);
      i += 1;
    } else if (arg === "--end" && next) {
      opts.end = Number(next);
      i += 1;
    } else if (arg === "--out" && next) {
      opts.out = next;
      i += 1;
    } else if (arg === "--4k") {
      opts.width = 3840;
      opts.height = 2160;
      opts.fps = 24;
    } else if (arg === "--1080p") {
      opts.width = 1920;
      opts.height = 1080;
      opts.fps = 24;
    } else if (arg === "--preview") {
      opts.preview = true;
      opts.width = 640;
      opts.height = 360;
      opts.fps = 2;
      opts.out = "angkor-title-sequence-preview.mp4";
    } else if (arg === "--keyframes") {
      opts.keyframes = true;
    } else if (arg === "--frames-dir" && next) {
      opts.framesDir = next;
      i += 1;
    }
  }
  return opts;
}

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
    default:
      return "application/octet-stream";
  }
}

function startStaticServer(root) {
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
      resolvePromise({ server, port: address.port });
    });
  });
}

function run(cmd, args, cwd = ROOT) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`${cmd} ${args.join(" ")} exited ${code}`));
    });
  });
}

async function waitForFilm(page) {
  await page.waitForFunction(() => window.__ANGKOR_FILM__ && window.__ANGKOR_FILM__.ready === true, null, {
    timeout: 120000,
  });
  await page.evaluate(async () => {
    if (document.fonts?.ready) {
      await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 2500))]);
    }
  });
}

async function capturePng(page, timeSec, filePath) {
  const dataUrl = await page.evaluate((t) => window.__ANGKOR_FILM__.capture(t, "image/png"), timeSec);
  writeFileSync(filePath, Buffer.from(dataUrl.split(",")[1], "base64"));
}

async function captureJpeg(page, timeSec, filePath) {
  const dataUrl = await page.evaluate((t) => window.__ANGKOR_FILM__.capture(t, "image/jpeg"), timeSec);
  writeFileSync(filePath, Buffer.from(dataUrl.split(",")[1], "base64"));
}

async function launchPage(width, height) {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-webgl",
      "--ignore-gpu-blocklist",
      "--disable-gpu-sandbox",
      "--enable-unsafe-swiftshader",
    ],
  });
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  return { browser, page };
}

const KEYFRAMES = [
  { name: "act1_still_mirror.png", t: 6.0 },
  { name: "act2_reverse_ruin.png", t: 32.0 },
  { name: "act3_constellation.png", t: 52.0 },
  { name: "act3_park_echo.png", t: 62.0 },
  { name: "act4_reassembly.png", t: 76.0 },
  { name: "act5_title_card.png", t: 85.5 },
];

async function captureKeyframes(baseUrl, outDir) {
  mkdirSync(outDir, { recursive: true });
  const { browser, page } = await launchPage(1920, 1080);
  await page.goto(`${baseUrl}/?mode=film&headless=1&t=0`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitForFilm(page);
  for (const frame of KEYFRAMES) {
    await capturePng(page, frame.t, join(outDir, frame.name));
    console.log(`Captured ${frame.name} @ t=${frame.t}`);
  }
  await browser.close();
}

async function renderFrames(opts, baseUrl, framesDir) {
  mkdirSync(framesDir, { recursive: true });
  const { browser, page } = await launchPage(opts.width, opts.height);
  const previewFlag = opts.preview ? "&preview=1" : "";
  await page.goto(`${baseUrl}/?mode=film&headless=1${previewFlag}&t=${opts.start}`, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await waitForFilm(page);

  const startFrame = Math.round(opts.start * opts.fps);
  const endFrame = Math.round(opts.end * opts.fps);
  for (let frame = startFrame; frame < endFrame; frame += 1) {
    const t = frame / opts.fps;
    const name = `frame_${String(frame).padStart(5, "0")}.jpg`;
    await captureJpeg(page, t, join(framesDir, name));
    if (frame % Math.max(1, Math.round(opts.fps)) === 0) {
      console.log(`Rendered frame ${frame}/${endFrame} t=${t.toFixed(3)}s`);
    }
  }
  await browser.close();
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!existsSync(join(DIST, "index.html"))) {
    throw new Error("dist/ is missing. Run npm run build first.");
  }

  const work = join(ROOT, ".film-render");
  mkdirSync(work, { recursive: true });
  const wavPath = join(work, "angkor-score.wav");
  await run("node", [join(ROOT, "scripts/synth-score.mjs"), "--out", wavPath]);

  const { server, port } = await startStaticServer(DIST);
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    if (opts.keyframes) {
      const keyDir = opts.framesDir || join(work, "keyframes");
      await captureKeyframes(baseUrl, keyDir);
    }

    if (!opts.keyframes || opts.preview || process.argv.includes("--render")) {
      const framesDir = opts.framesDir && !opts.keyframes ? opts.framesDir : join(work, "frames");
      if (existsSync(framesDir)) rmSync(framesDir, { recursive: true, force: true });
      mkdirSync(framesDir, { recursive: true });
      await renderFrames(opts, baseUrl, framesDir);

      const outPath = resolve(ROOT, opts.out);
      mkdirSync(dirname(outPath), { recursive: true });
      const startNumber = Math.round(opts.start * opts.fps);
      await run("ffmpeg", [
        "-y",
        "-framerate",
        String(opts.fps),
        "-start_number",
        String(startNumber),
        "-i",
        join(framesDir, "frame_%05d.jpg"),
        "-i",
        wavPath,
        "-t",
        String(opts.end - opts.start),
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        outPath,
      ]);
      console.log(`Wrote ${outPath}`);
    }
  } finally {
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
