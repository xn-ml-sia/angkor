import { SEGMENTS, type Segment } from "../contract";
import { SEGMENT_STYLES } from "../style";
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

function rgbToHex(color: readonly [number, number, number]): string {
  const channel = (value: number) =>
    Math.round(Math.min(1, Math.max(0, value)) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(color[0])}${channel(color[1])}${channel(color[2])}`;
}

const DEFAULT_COLOURS = Object.fromEntries(
  SEGMENTS.map((segment) => [segment, rgbToHex(SEGMENT_STYLES[segment].color)]),
) as Record<Segment, string>;

const PIXEL_SIZE = Object.fromEntries(
  SEGMENTS.map((segment) => [segment, Math.max(1, Math.round(SEGMENT_STYLES[segment].size))]),
) as Record<Segment, number>;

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

  const header = document.createElement("div");
  header.className = "pc-segment-header";

  const kicker = document.createElement("p");
  kicker.className = "pc-segment-kicker";
  kicker.textContent = "Segments";

  const collapse = document.createElement("button");
  collapse.className = "pc-segment-collapse";
  collapse.type = "button";
  collapse.setAttribute("aria-expanded", "true");
  collapse.setAttribute("aria-controls", "pc-segment-list");
  collapse.textContent = "Hide";

  header.append(kicker, collapse);
  panel.append(header);

  const list = document.createElement("ul");
  list.className = "pc-segment-list";
  list.id = "pc-segment-list";
  panel.append(list);

  const cleanups: Array<() => void> = [];

  const compactQuery = window.matchMedia("(max-width: 980px), (max-height: 680px)");
  const setCollapsed = (collapsed: boolean) => {
    panel.classList.toggle("is-collapsed", collapsed);
    collapse.setAttribute("aria-expanded", collapsed ? "false" : "true");
    collapse.textContent = collapsed ? "Show" : "Hide";
    list.hidden = collapsed;
  };
  setCollapsed(compactQuery.matches);

  const onCollapse = () => {
    setCollapsed(!panel.classList.contains("is-collapsed"));
  };
  collapse.addEventListener("click", onCollapse);
  cleanups.push(() => collapse.removeEventListener("click", onCollapse));

  const onCompactChange = () => {
    if (compactQuery.matches) setCollapsed(true);
  };
  compactQuery.addEventListener("change", onCompactChange);
  cleanups.push(() => compactQuery.removeEventListener("change", onCompactChange));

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
