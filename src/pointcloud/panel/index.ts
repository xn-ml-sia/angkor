import { SEGMENTS, type Segment } from "../contract";
import "./panel.css";

export type SegmentColours = Partial<Record<Segment, string>>;

const LABELS: Record<Segment, string> = {
  tower: "Tower",
  gallery: "Gallery",
  terrace: "Terrace",
  causeway: "Causeway",
  water: "Water",
  terrain: "Terrain",
  foliage: "Foliage",
  temple: "Temple",
  life: "Life",
  light: "Light",
};

const DEFAULT_COLOURS: Record<Segment, string> = {
  tower: "#ff2a2a",
  gallery: "#ff3ad8",
  terrace: "#3ad8ff",
  causeway: "#f2f2ff",
  water: "#2a4cff",
  terrain: "#3dff6a",
  foliage: "#1aff3a",
  temple: "#ff4a3a",
  life: "#ff6ad8",
  light: "#ffe14a",
};

const PIXEL_SIZE: Record<Segment, number> = {
  tower: 4,
  gallery: 3,
  terrace: 3,
  causeway: 2,
  water: 2,
  terrain: 1,
  foliage: 1,
  temple: 3,
  life: 2,
  light: 2,
};

const SWATCH = 16;

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function nextRand(state: { n: number }): number {
  state.n = (Math.imul(state.n, 1664525) + 1013904223) >>> 0;
  return state.n / 0x100000000;
}

function paintSwatch(
  canvas: HTMLCanvasElement,
  colour: string,
  pixelSize: number,
  visible: boolean,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, SWATCH, SWATCH);
  ctx.fillStyle = colour;
  const step = Math.max(1, pixelSize);
  const state = { n: hashSeed(`${colour}:${pixelSize}`) };
  for (let y = 0; y < SWATCH; y += step) {
    for (let x = 0; x < SWATCH; x += step) {
      const nx = (x + step * 0.5) / SWATCH - 0.5;
      const ny = (y + step * 0.5) / SWATCH - 0.5;
      const dist = Math.hypot(nx, ny);
      const density = visible ? 1 - dist * 1.15 : 0.18;
      if (nextRand(state) > density) continue;
      ctx.fillRect(x, y, Math.min(step, SWATCH - x), Math.min(step, SWATCH - y));
    }
  }
}

function resolveColour(segment: Segment, colours?: SegmentColours): string {
  return colours?.[segment] ?? DEFAULT_COLOURS[segment];
}

export function createSegmentPanel(
  container: HTMLElement,
  onToggle: (segment: Segment, visible: boolean) => void,
  colours?: SegmentColours,
): { dispose(): void } {
  const panel = document.createElement("aside");
  panel.className = "pc-segment-panel";
  panel.setAttribute("aria-label", "Point cloud segments");

  const kicker = document.createElement("p");
  kicker.className = "pc-segment-kicker";
  kicker.textContent = "Segments";
  panel.append(kicker);

  const list = document.createElement("ul");
  list.className = "pc-segment-list";
  panel.append(list);

  const cleanups: Array<() => void> = [];

  for (const segment of SEGMENTS) {
    const item = document.createElement("li");
    const row = document.createElement("label");
    row.className = "pc-segment-row";

    const swatch = document.createElement("canvas");
    swatch.className = "pc-segment-swatch";
    swatch.width = SWATCH;
    swatch.height = SWATCH;
    swatch.setAttribute("aria-hidden", "true");

    const name = document.createElement("span");
    name.className = "pc-segment-name";
    name.textContent = LABELS[segment];

    const toggle = document.createElement("input");
    toggle.className = "pc-segment-toggle";
    toggle.type = "checkbox";
    toggle.checked = true;
    toggle.setAttribute("aria-label", `Show ${LABELS[segment]}`);

    const colour = resolveColour(segment, colours);
    const pixelSize = PIXEL_SIZE[segment];
    paintSwatch(swatch, colour, pixelSize, true);

    const sync = () => {
      const visible = toggle.checked;
      row.classList.toggle("is-hidden", !visible);
      paintSwatch(swatch, colour, pixelSize, visible);
    };

    const onChange = () => {
      sync();
      onToggle(segment, toggle.checked);
    };

    toggle.addEventListener("change", onChange);
    cleanups.push(() => toggle.removeEventListener("change", onChange));

    row.append(swatch, name, toggle);
    item.append(row);
    list.append(item);
  }

  container.append(panel);

  return {
    dispose() {
      for (const cleanup of cleanups) cleanup();
      panel.remove();
    },
  };
}
