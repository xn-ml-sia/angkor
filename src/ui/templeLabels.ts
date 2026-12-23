import { Vector3, type PerspectiveCamera } from "three";
import type { ParkTempleInstance } from "../park/temples";

export interface TempleLabels {
  root: HTMLElement;
  update: (
    camera: PerspectiveCamera,
    instances: ParkTempleInstance[],
    opacity: number,
    groundY: number,
  ) => void;
  setVisible: (visible: boolean) => void;
  setSelected: (id: string | null) => void;
  dispose: () => void;
}

interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface LabelCandidate {
  instance: ParkTempleInstance;
  node: HTMLButtonElement;
  x: number;
  y: number;
  box: ScreenBox;
}

const VIEWPORT_MARGIN = 40;
const HUD_LEFT_X = 360;
const HUD_LEFT_Y = 170;
const HUD_RIGHT_WIDTH = 290;
const HUD_RIGHT_Y = 380;
const MAX_VISIBLE_LABELS = 22;
const CLOSEUP_ALTITUDE_M = 180;
const CLOSEUP_FADE_END_M = 130;
const LABEL_PAD = 6;
const HUD_SELECTORS = [".hud-title", ".hud-telemetry", ".temple-drawer", ".hud-presets"];

const PROMINENCE_ORDER = [
  "angkor-wat",
  "bayon",
  "angkor-thom",
  "baphuon",
  "ta-prohm",
  "preah-khan",
  "west-mebon",
] as const;

function prominenceScore(instance: ParkTempleInstance): number {
  const rank = PROMINENCE_ORDER.indexOf(
    instance.temple.id as (typeof PROMINENCE_ORDER)[number],
  );
  if (rank >= 0) return 1000 - rank;
  if (instance.temple.featured) return 200;
  return 0;
}

function boxesOverlap(a: ScreenBox, b: ScreenBox): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function padBox(box: ScreenBox, pad: number): ScreenBox {
  return {
    left: box.left - pad,
    top: box.top - pad,
    right: box.right + pad,
    bottom: box.bottom + pad,
  };
}

function inHudSafeArea(x: number, y: number, width: number): boolean {
  return (x < HUD_LEFT_X && y < HUD_LEFT_Y) || (x > width - HUD_RIGHT_WIDTH && y < HUD_RIGHT_Y);
}

function hudSafeBoxes(width: number): ScreenBox[] {
  return [
    { left: 0, top: 0, right: HUD_LEFT_X, bottom: HUD_LEFT_Y },
    { left: width - HUD_RIGHT_WIDTH, top: 0, right: width, bottom: HUD_RIGHT_Y },
  ];
}

function collectHudBoxes(host: HTMLElement): ScreenBox[] {
  const hostRect = host.getBoundingClientRect();
  const boxes: ScreenBox[] = [];
  for (const selector of HUD_SELECTORS) {
    const el = host.querySelector<HTMLElement>(selector);
    if (!el || el.hidden) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    boxes.push({
      left: rect.left - hostRect.left,
      top: rect.top - hostRect.top,
      right: rect.right - hostRect.left,
      bottom: rect.bottom - hostRect.top,
    });
  }
  return boxes;
}

function labelBox(node: HTMLButtonElement, x: number, y: number): ScreenBox {
  const width = node.offsetWidth || 72;
  const height = node.offsetHeight || 20;
  return {
    left: x - width / 2,
    top: y - height * 1.2,
    right: x + width / 2,
    bottom: y - height * 0.2,
  };
}

function closeupOpacity(altitudeM: number): number {
  if (altitudeM >= CLOSEUP_ALTITUDE_M) return 1;
  if (altitudeM <= CLOSEUP_FADE_END_M) return 0;
  return (altitudeM - CLOSEUP_FADE_END_M) / (CLOSEUP_ALTITUDE_M - CLOSEUP_FADE_END_M);
}

export function mountTempleLabels(host: HTMLElement): TempleLabels {
  const root = document.createElement("div");
  root.className = "temple-labels";
  host.append(root);
  const nodes = new Map<string, HTMLButtonElement>();
  const world = new Vector3();
  const view = new Vector3();
  const ndc = new Vector3();
  let hoveredId: string | null = null;
  let selectedId: string | null = null;

  const ensureNode = (instance: ParkTempleInstance): HTMLButtonElement => {
    const existing = nodes.get(instance.temple.id);
    if (existing) return existing;
    const node = document.createElement("button");
    node.type = "button";
    node.className = instance.temple.featured ? "temple-label is-featured" : "temple-label";
    node.textContent = instance.temple.name;
    node.dataset.templeId = instance.temple.id;
    node.addEventListener("pointerenter", () => {
      hoveredId = instance.temple.id;
    });
    node.addEventListener("pointerleave", () => {
      if (hoveredId === instance.temple.id) hoveredId = null;
    });
    root.append(node);
    nodes.set(instance.temple.id, node);
    return node;
  };

  return {
    root,
    update: (camera, instances, opacity, groundY) => {
      const altitudeM = Math.max(0.4, camera.position.y - groundY);
      const fade = closeupOpacity(altitudeM);
      const keepInteractive = Boolean(hoveredId || selectedId);
      root.classList.toggle("is-closeup", altitudeM <= CLOSEUP_FADE_END_M);
      if (altitudeM >= CLOSEUP_ALTITUDE_M) {
        root.style.opacity = String(opacity);
        root.hidden = opacity < 0.04;
      } else {
        root.hidden = fade <= 0 && !keepInteractive;
        root.style.opacity = String(keepInteractive && fade <= 0 ? 1 : Math.max(opacity, fade));
      }
      if (root.hidden) {
        for (const node of nodes.values()) node.hidden = true;
        return;
      }

      camera.updateMatrixWorld(true);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      camera.updateProjectionMatrix();
      const width = host.clientWidth || window.innerWidth;
      const height = host.clientHeight || window.innerHeight;
      const occupied = [...hudSafeBoxes(width), ...collectHudBoxes(host)];
      const candidates: LabelCandidate[] = [];

      for (const instance of instances) {
        const node = ensureNode(instance);
        node.hidden = true;
        node.classList.toggle("is-hover", hoveredId === instance.temple.id);
        node.classList.toggle("is-selected", selectedId === instance.temple.id);

        world.set(instance.position.x, groundY + instance.visitHeight, instance.position.z);
        view.copy(world).applyMatrix4(camera.matrixWorldInverse);
        if (view.z >= 0) continue;

        ndc.copy(world).project(camera);
        if (ndc.z < -1 || ndc.z > 1) continue;

        const x = (ndc.x * 0.5 + 0.5) * width;
        const y = (-ndc.y * 0.5 + 0.5) * height;
        if (
          x < VIEWPORT_MARGIN ||
          x > width - VIEWPORT_MARGIN ||
          y < VIEWPORT_MARGIN ||
          y > height - VIEWPORT_MARGIN
        ) {
          continue;
        }
        if (inHudSafeArea(x, y, width)) continue;

        const keepCloseup =
          hoveredId === instance.temple.id || selectedId === instance.temple.id;
        if (altitudeM <= CLOSEUP_FADE_END_M && !keepCloseup) continue;

        node.hidden = false;
        const box = labelBox(node, x, y);
        if (
          box.left < VIEWPORT_MARGIN ||
          box.right > width - VIEWPORT_MARGIN ||
          box.top < VIEWPORT_MARGIN ||
          box.bottom > height - VIEWPORT_MARGIN
        ) {
          node.hidden = true;
          continue;
        }
        if (occupied.some((other) => boxesOverlap(padBox(box, LABEL_PAD), other))) {
          node.hidden = true;
          continue;
        }
        candidates.push({ instance, node, x, y, box });
      }

      candidates.sort((a, b) => {
        const selectedDelta =
          Number(selectedId === b.instance.temple.id) - Number(selectedId === a.instance.temple.id);
        if (selectedDelta !== 0) return selectedDelta;
        const hoverDelta =
          Number(hoveredId === b.instance.temple.id) - Number(hoveredId === a.instance.temple.id);
        if (hoverDelta !== 0) return hoverDelta;
        const prominence = prominenceScore(b.instance) - prominenceScore(a.instance);
        if (prominence !== 0) return prominence;
        return a.instance.temple.name.localeCompare(b.instance.temple.name);
      });

      const placed: ScreenBox[] = [];
      for (const candidate of candidates) {
        const padded = padBox(candidate.box, LABEL_PAD);
        const crowded = placed.some((other) => boxesOverlap(padded, other));
        const overCap = placed.length >= MAX_VISIBLE_LABELS;
        if ((crowded || overCap) && selectedId !== candidate.instance.temple.id) {
          candidate.node.hidden = true;
          continue;
        }
        placed.push(padded);
        candidate.node.hidden = false;
        candidate.node.style.transform = `translate(-50%, -120%) translate(${candidate.x}px, ${candidate.y}px)`;
        candidate.node.style.opacity =
          altitudeM <= CLOSEUP_FADE_END_M ? "0.55" : "";
      }
    },
    setVisible: (visible) => {
      root.hidden = !visible;
    },
    setSelected: (id) => {
      selectedId = id;
    },
    dispose: () => {
      root.remove();
    },
  };
}
