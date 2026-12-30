import type { WatHost } from "../host";

const CARD_W = 1800;
const CARD_H = 1320;
const PAD = 66;
const PHOTO_H = 920;
const FACE =
  '"Cormorant Garamond", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function captureView(host: WatHost): HTMLCanvasElement {
  host.renderer.render(host.scene, host.camera);
  const source = host.renderer.domElement;
  const shot = document.createElement("canvas");
  shot.width = Math.max(1, source.width);
  shot.height = Math.max(1, source.height);
  const ctx = shot.getContext("2d");
  if (ctx) ctx.drawImage(source, 0, 0);
  return shot;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/(?<=\s)/);
  const lines = [""];
  for (const word of words) {
    const current = lines[lines.length - 1] ?? "";
    if (ctx.measureText((current + word).trimEnd()).width > maxWidth && current) {
      lines.push("");
    }
    lines[lines.length - 1] = (lines[lines.length - 1] ?? "") + word;
  }
  return lines.map((line) => line.trimEnd());
}

export async function makePostcard(host: WatHost, text: string): Promise<HTMLCanvasElement> {
  if (document.fonts?.ready) await document.fonts.ready;

  const photoW = CARD_W - PAD * 2;
  const shot = captureView(host);
  const card = document.createElement("canvas");
  card.width = CARD_W;
  card.height = CARD_H;
  const ctx = card.getContext("2d");
  if (!ctx) return card;

  const rand = seeded(9);
  ctx.fillStyle = "#f8ecda";
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  for (let i = 0; i < 5200; i += 1) {
    ctx.fillStyle = `rgba(${rand() < 0.5 ? "120,80,70" : "255,255,255"},${0.03 + rand() * 0.05})`;
    ctx.fillRect(rand() * CARD_W, rand() * CARD_H, 1 + rand() * 16, 1);
  }

  ctx.save();
  ctx.beginPath();
  const edge = (count: number, plot: (t: number, jitter: number) => void) => {
    for (let i = 0; i <= count; i += 1) plot(i / count, (rand() - 0.5) * 5);
  };
  edge(90, (t, jitter) => ctx.lineTo(PAD + photoW * t, PAD + jitter));
  edge(60, (t, jitter) => ctx.lineTo(PAD + photoW + jitter, PAD + PHOTO_H * t));
  edge(90, (t, jitter) => ctx.lineTo(PAD + photoW * (1 - t), PAD + PHOTO_H + jitter));
  edge(60, (t, jitter) => ctx.lineTo(PAD + jitter, PAD + PHOTO_H * (1 - t)));
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(shot, PAD, PAD, photoW, PHOTO_H);
  ctx.restore();

  const say = text.trim() || "Angkor Wat";
  const room = CARD_H - PAD * 2 - PHOTO_H - 10;
  let size = 66;
  let lines = [say];
  for (; size > 20; size -= 2) {
    ctx.font = `italic ${size}px ${FACE}`;
    lines = wrapLines(ctx, say, photoW * 0.9);
    if (
      lines.length * size * 1.3 <= room &&
      lines.every((line) => ctx.measureText(line).width <= photoW * 0.96)
    ) {
      break;
    }
  }

  ctx.fillStyle = "#4b2f42";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const y0 = PAD + PHOTO_H + (CARD_H - PAD - PHOTO_H) / 2 - 6 - (lines.length - 1) * size * 0.65;
  lines.forEach((line, index) => {
    ctx.fillText(line, CARD_W / 2, y0 + index * size * 1.3);
  });
  return card;
}
