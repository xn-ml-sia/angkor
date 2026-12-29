import type {
  LandDisc,
  WarmEvent,
  WarmIsland,
  WarmKit,
  WarmLife,
  WarmLook,
  WarmPiece,
  WarmQuality,
  WarmSound,
} from "../contract";
import { createClusterCamera } from "./camera";
import { DEMO_CUES, DEMO_LINE, demoTime } from "./demo";
import { newlyCompletedKeywords } from "./keywords";
import { mountWarmOverlay, type WarmOverlayHandles } from "./overlay";
import { downloadPostcard } from "./postcard";
import { exposeWarmQa, type WarmQaState } from "./qa";
import { createWordPainter } from "./words";

const LIMIT = 280;
const GROW_SECONDS = 0.85;

interface PlacedPiece {
  letter: string;
  piece: WarmPiece;
  islandIndex: number;
  slotIndex: number;
  born: number;
  onWater: boolean;
  shoreX: number;
  shoreZ: number;
  yaw: number;
}

interface RaisedIsland {
  island: WarmIsland;
  born: number;
  used: number;
}

export interface WarmSession {
  start: () => void;
  dispose: () => void;
}

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (part) => part.segment);
  }
  return [...text];
}

function cleanText(value: string): string {
  return value.replace(/[\r\n\t]+/g, " ").replace(/^\s+/, "");
}

function isLetterPiece(ch: string): boolean {
  return /\S/.test(ch);
}

function sitsOnWater(piece: WarmPiece): boolean {
  if (piece.family === "water") return true;
  return /lotus|lily|pad|basin|pool/i.test(piece.name);
}

function islandTopY(raised: RaisedIsland, slotY: number): number {
  return raised.island.object.position.y + slotY * raised.island.object.scale.y;
}

function islandPoint(raised: RaisedIsland, x: number, z: number): { x: number; z: number } {
  const originX = raised.island.object.position.x;
  const originZ = raised.island.object.position.z;
  return {
    x: originX + (x - originX) * raised.island.object.scale.x,
    z: originZ + (z - originZ) * raised.island.object.scale.z,
  };
}

export function createWarmSession(options: {
  hudRoot: HTMLElement;
  look: WarmLook;
  kit: WarmKit;
  life: WarmLife;
  sound: WarmSound;
  wakeSound: () => void;
  setMuted: (muted: boolean) => void;
  muted: () => boolean;
  quality: WarmQuality;
  demo: boolean;
}): WarmSession {
  const { hudRoot, look, kit, life, sound, quality, demo } = options;
  const words = createWordPainter();
  const camera = createClusterCamera();
  const islands: RaisedIsland[] = [];
  const pieces: PlacedPiece[] = [];
  const events: WarmEvent[] = [];
  let text = "";
  let evening = false;
  let ready = false;
  let running = false;
  let time = 0;
  let prev = 0;
  let demoElapsed = 0;
  let demoCursor = 0;
  let overlay: WarmOverlayHandles | null = null;

  const discs = (): LandDisc[] => islands.map((entry) => entry.island.disc);

  const refreshLand = () => {
    look.setLand(discs());
  };

  const raiseIsland = (index: number, born: number) => {
    const island = kit.createIsland(index);
    island.grow(0);
    life.addIsland(island);
    islands.push({ island, born, used: 0 });
    refreshLand();
    look.ripple(island.disc.x, island.disc.z, 1.2);
    sound("rise");
    sound("splash");
  };

  const nextSlot = (): { islandIndex: number; slotIndex: number; spot: RaisedIsland["island"]["slots"][number] } => {
    const current = islands[islands.length - 1];
    if (!current || current.used >= current.island.slots.length) {
      raiseIsland(islands.length, time);
    }
    const island = islands[islands.length - 1];
    const slotIndex = island.used;
    island.used += 1;
    return { islandIndex: islands.length - 1, slotIndex, spot: island.island.slots[slotIndex] };
  };

  const shoreSpot = (islandIndex: number, piece: WarmPiece, index: number) => {
    const raised = islands[islandIndex];
    const disc = raised.island.disc;
    const taken = pieces.filter((entry) => entry.onWater && entry.islandIndex === islandIndex).length;
    const angle = raised.island.object.rotation.y + taken * 2.399963 + index * 0.37;
    const reach = disc.radius + piece.radius * 0.55 + 0.42;
    const shoreX = disc.x + Math.cos(angle) * reach;
    const shoreZ = disc.z + Math.sin(angle) * reach;
    return {
      x: shoreX,
      y: look.waterHeight(shoreX, shoreZ),
      z: shoreZ,
      yaw: Math.atan2(disc.x - shoreX, disc.z - shoreZ),
    };
  };

  const placeLetter = (letter: string, index: number) => {
    const seed = (letter.codePointAt(0) ?? 0) * 131 + index * 17;
    const piece = kit.createPiece(letter, index, seed);
    piece.grow(0);
    if (sitsOnWater(piece)) {
      if (islands.length === 0) raiseIsland(0, time);
      const islandIndex = islands.length - 1;
      const spot = shoreSpot(islandIndex, piece, index);
      life.addPiece(piece, spot);
      pieces.push({
        letter,
        piece,
        islandIndex,
        slotIndex: -1,
        born: time,
        onWater: true,
        shoreX: spot.x,
        shoreZ: spot.z,
        yaw: spot.yaw,
      });
      look.ripple(spot.x, spot.z, 0.7);
    } else {
      const slot = nextSlot();
      life.addPiece(piece, slot.spot);
      pieces.push({
        letter,
        piece,
        islandIndex: slot.islandIndex,
        slotIndex: slot.slotIndex,
        born: time,
        onWater: false,
        shoreX: slot.spot.x,
        shoreZ: slot.spot.z,
        yaw: slot.spot.yaw,
      });
      look.ripple(slot.spot.x, slot.spot.z, 0.7);
    }
    sound("letter");
    sound("splash");
  };

  const removeLastPiece = () => {
    const last = pieces.pop();
    if (!last) return;
    look.scene.remove(last.piece.object);
    last.piece.dispose();
    const island = islands[last.islandIndex];
    if (island && !last.onWater) island.used = Math.max(0, island.used - 1);
    const islandStillUsed = pieces.some((entry) => entry.islandIndex === last.islandIndex);
    if (island && island.used === 0 && !islandStillUsed && last.islandIndex > 0) {
      look.scene.remove(island.island.object);
      island.island.dispose();
      islands.pop();
      refreshLand();
    }
  };

  const trigger = (event: WarmEvent) => {
    life.trigger(event);
    events.push(event);
    if (event === "evening") evening = true;
    if (event === "dawn") evening = false;
  };

  const syncText = (nextRaw: string) => {
    let next = cleanText(nextRaw);
    const nextChars = graphemes(next);
    if (nextChars.length > LIMIT) next = nextChars.slice(0, LIMIT).join("");
    const prevChars = graphemes(text);
    const chars = graphemes(next);
    let shared = 0;
    while (shared < prevChars.length && shared < chars.length && prevChars[shared] === chars[shared]) {
      shared += 1;
    }
    for (let i = prevChars.length - 1; i >= shared; i -= 1) {
      if (isLetterPiece(prevChars[i])) removeLastPiece();
    }
    if (chars.length > prevChars.length && evening) evening = false;
    for (let i = shared; i < chars.length; i += 1) {
      if (isLetterPiece(chars[i])) placeLetter(chars[i], pieces.length);
    }
    for (const event of newlyCompletedKeywords(text, next)) trigger(event);
    text = next;
    words.setText(text, demo ? "" : "type a small warm island");
    look.setWords(words.canvas);
    overlay?.setTyping(text.length > 0);
    if (overlay && overlay.input.value !== text) overlay.input.value = text;
  };

  const clearWorld = () => {
    for (const placed of pieces) {
      look.scene.remove(placed.piece.object);
      placed.piece.dispose();
    }
    pieces.length = 0;
    for (const raised of islands) {
      look.scene.remove(raised.island.object);
      raised.island.dispose();
    }
    islands.length = 0;
    life.clear();
    events.length = 0;
    evening = false;
    text = "";
    words.setText("", demo ? "" : "type a small warm island");
    look.setWords(words.canvas);
    raiseIsland(0, time - GROW_SECONDS);
    camera.jump();
  };

  const applyDemo = (dt: number) => {
    const before = demoTime(demoElapsed);
    demoElapsed += dt;
    const now = demoTime(demoElapsed);
    if (now < before) {
      demoCursor = 0;
      clearWorld();
      trigger("dawn");
    }
    while (demoCursor < DEMO_CUES.length && DEMO_CUES[demoCursor].at <= now) {
      const cue = DEMO_CUES[demoCursor];
      if (cue.typeTo != null) syncText(DEMO_LINE.slice(0, cue.typeTo));
      if (cue.event) trigger(cue.event);
      if (cue.evening) trigger("evening");
      demoCursor += 1;
    }
  };

  const resize = () => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    look.resize(width, height);
    words.resize(width, height);
    look.setWords(words.canvas);
  };

  const step = (dt: number) => {
    time += dt;
    if (demo) applyDemo(dt);
    life.update(time, dt);
    look.setMood(life.mood());
    for (const raised of islands) {
      raised.island.grow(Math.min(1, (time - raised.born) / GROW_SECONDS));
    }
    const mood = life.mood();
    for (const placed of pieces) {
      const raised = islands[placed.islandIndex];
      if (!raised) continue;
      const islandT = Math.min(1, (time - raised.born) / GROW_SECONDS);
      const risen = islandT >= 0.82;
      const growStart = Math.max(placed.born, raised.born + GROW_SECONDS * 0.82);
      placed.piece.grow(risen ? Math.min(1, (time - growStart) / GROW_SECONDS) : 0);
      if (placed.onWater) {
        placed.piece.object.position.set(
          placed.shoreX,
          look.waterHeight(placed.shoreX, placed.shoreZ),
          placed.shoreZ,
        );
      } else {
        const slot = raised.island.slots[placed.slotIndex];
        if (slot) {
          const point = islandPoint(raised, slot.x, slot.z);
          placed.piece.object.position.set(point.x, islandTopY(raised, slot.y), point.z);
        }
      }
      placed.piece.object.rotation.y = placed.yaw;
      placed.piece.update(time, dt, mood);
    }
    camera.update(look.camera, discs(), dt, time, !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    look.render(time, dt);
  };

  const tick = (ms: number) => {
    if (!running) return;
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, (ms - prev) / 1000));
    prev = ms;
    step(dt);
  };

  const state = (): WarmQaState => ({
    ready,
    text,
    pieceCount: pieces.length,
    islandCount: islands.length,
    demo,
    demoTime: demo ? demoTime(demoElapsed) : 0,
    evening,
    quality,
    events: [...events],
  });

  const goBack = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("mode");
    url.searchParams.delete("demo");
    window.location.assign(url.pathname + url.search + url.hash);
  };

  const savePostcard = async () => {
    const shot = look.snapshot(1440, 900);
    await downloadPostcard(shot, text);
  };

  return {
    start() {
      document.body.classList.add("write-mode");
      document.title = "Warm Angkor — Write an Island";
      overlay = mountWarmOverlay(hudRoot, {
        onBack: goBack,
        onPostcard: () => {
          void savePostcard();
        },
        onMute: () => {
          options.setMuted(!options.muted());
          overlay?.setMuted(options.muted());
        },
      });
      overlay.setMuted(options.muted());
      overlay.setDemo(demo);
      overlay.input.addEventListener("input", () => {
        if (demo) return;
        options.wakeSound();
        syncText(overlay?.input.value ?? "");
      });
      overlay.input.addEventListener("keydown", (event) => {
        options.wakeSound();
        if (event.key === "Enter" && !event.isComposing) {
          event.preventDefault();
          if (pieces.length) trigger("evening");
        }
      });
      window.addEventListener("keydown", (event) => {
        if (demo) return;
        if (document.activeElement === document.body && (event.key.length === 1 || event.key === "Backspace")) {
          overlay?.input.focus();
        }
      });
      window.addEventListener("resize", resize);
      window.visualViewport?.addEventListener("resize", resize);
      resize();
      words.setText("", demo ? "" : "type a small warm island");
      look.setWords(words.canvas);
      raiseIsland(0, -GROW_SECONDS);
      exposeWarmQa(state);
      ready = true;
      running = true;
      prev = performance.now();
      requestAnimationFrame(tick);
      if (!demo) overlay.input.focus({ preventScroll: true });
    },
    dispose() {
      running = false;
      overlay?.dispose();
      look.setWords(null);
      life.dispose();
      look.dispose();
      document.body.classList.remove("write-mode");
    },
  };
}
