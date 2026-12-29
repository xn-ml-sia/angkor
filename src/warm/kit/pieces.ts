import { Group } from "three";
import type { WarmLook, WarmPiece } from "../contract";
import {
  buildBanner,
  buildHouse,
  buildLantern,
  buildLotus,
  buildPalm,
  buildPrasat,
  buildTree,
  finish,
  matsOf,
  pieceFromBuilt,
  type Built,
  type Mats,
} from "./build";
import { choosePiece } from "./letters";
import { add, ball, box, cone, cyl, dodec, ico } from "./mesh";
import { PAL } from "./palette";
import { hash, rng } from "./rng";

function buildGopura(mats: Mats, scale: number, name: string): Built {
  const stone = mats.stone(PAL.ashlar);
  const carved = mats.stone(PAL.carved);
  const dark = mats.stone(PAL.dark);
  const roof = mats.stone(name === "small-gate" ? PAL.roofOchre : PAL.roof);
  const relief = mats.stone(PAL.relief);
  const base = new Group();
  const body = new Group();
  const crown = new Group();
  const w = 1.7 * scale;
  const d = 0.7 * scale;
  add(base, box(dark, w * 1.15, 0.12, d * 1.3, 0, 0, 0), box(stone, w, 0.1, d, 0, 0.12, 0));
  add(
    body,
    box(stone, 0.38 * scale, 0.95 * scale, d, -w * 0.36, 0.22, 0),
    box(stone, 0.38 * scale, 0.95 * scale, d, w * 0.36, 0.22, 0),
    box(carved, w * 0.7, 0.16 * scale, d * 0.7, 0, 1.12 * scale, 0),
    box(dark, 0.46 * scale, 0.7 * scale, 0.05, 0, 0.28, -0.02),
  );
  add(
    crown,
    box(roof, w * 1.02, 0.14 * scale, d * 0.95, 0, 1.28 * scale, 0),
    box(stone, w * 0.74, 0.16 * scale, d * 0.72, 0, 1.42 * scale, 0),
    box(roof, w * 0.5, 0.14 * scale, d * 0.52, 0, 1.58 * scale, 0),
    box(stone, 0.32 * scale, 0.38 * scale, 0.32 * scale, 0, 1.72 * scale, 0),
    cone(carved, 0.2 * scale, 0.55 * scale, 5, 0, 2.1 * scale, 0),
    cone(roof, 0.16 * scale, 0.28 * scale, 4, -w * 0.42, 1.4 * scale, 0),
    cone(roof, 0.16 * scale, 0.28 * scale, 4, w * 0.42, 1.4 * scale, 0),
  );
  for (const x of [-w * 0.22, 0, w * 0.22]) {
    crown.add(cone(relief, 0.06 * scale, 0.22 * scale, 4, x, 1.7 * scale, d * 0.28));
  }
  return finish("stone", name, w * 0.58, 2.7 * scale, 0, [
    { node: base, delay: 0, mode: "rise" },
    { node: body, delay: 0.16, mode: "rise" },
    { node: crown, delay: 0.42, mode: "pop" },
  ]);
}

function buildGallery(mats: Mats, name: string, corner: boolean): Built {
  const stone = mats.stone(PAL.ashlar);
  const carved = mats.stone(PAL.carved);
  const dark = mats.stone(PAL.dark);
  const roof = mats.stone(PAL.roofDeep);
  const flag = mats.stone(PAL.flag);
  const base = new Group();
  const body = new Group();
  const top = new Group();
  const len = corner ? 1.7 : 2.2;
  add(base, box(flag, 0.7, 0.1, len, 0, 0, 0));
  add(
    body,
    box(stone, 0.1, 0.28, len * 0.8, -0.24, 0.1, 0),
    box(stone, 0.1, 0.28, len * 0.8, 0.24, 0.1, 0),
    box(dark, 0.36, 0.34, 0.06, 0, 0.38, -len * 0.42),
    box(dark, 0.36, 0.34, 0.06, 0, 0.38, len * 0.42),
  );
  for (const z of [-len * 0.34, -len * 0.12, len * 0.12, len * 0.34]) {
    body.add(
      box(carved, 0.1, 0.7, 0.1, -0.28, 0.1, z),
      box(carved, 0.1, 0.7, 0.1, 0.28, 0.1, z),
    );
  }
  const leftRoof = box(roof, 0.42, 0.08, len + 0.16, -0.16, 0.86, 0);
  const rightRoof = box(roof, 0.42, 0.08, len + 0.16, 0.16, 0.86, 0);
  leftRoof.rotation.z = 0.42;
  rightRoof.rotation.z = -0.42;
  add(
    top,
    leftRoof,
    rightRoof,
    box(stone, 0.16, 0.1, len * 0.92, 0, 1.02, 0),
    box(carved, 0.28, 0.22, 0.28, 0, 0.8, -len * 0.46),
    box(carved, 0.28, 0.22, 0.28, 0, 0.8, len * 0.46),
    cone(carved, 0.14, 0.36, 4, 0, 1.02, -len * 0.46),
    cone(carved, 0.14, 0.36, 4, 0, 1.02, len * 0.46),
  );
  if (corner) {
    body.rotation.y = Math.PI * 0.5;
    top.rotation.y = Math.PI * 0.5;
    base.rotation.y = Math.PI * 0.5;
  }
  return finish("stone", name, 1.2, 1.7, 0, [
    { node: base, delay: 0, mode: "rise" },
    { node: body, delay: 0.16, mode: "rise" },
    { node: top, delay: 0.4, mode: "pop" },
  ]);
}

function buildNaga(mats: Mats, corner: boolean): Built {
  const stone = mats.stone(PAL.ashlar);
  const carved = mats.stone(PAL.carved);
  const dark = mats.stone(PAL.dark);
  const base = new Group();
  const body = new Group();
  const heads = new Group();
  const length = corner ? 0.72 : 0.95;
  add(base, box(dark, 0.28, 0.08, length, 0, 0, 0));
  add(body, box(stone, 0.22, 0.16, length * 0.92, 0, 0.08, 0), box(carved, 0.16, 0.1, length * 0.88, 0, 0.24, 0));
  const hoods = corner ? 5 : 3;
  for (let i = 0; i < hoods; i += 1) {
    const t = i / (hoods - 1);
    const z = corner ? 0.18 : -length * 0.28 + t * length * 0.56;
    const x = corner ? (t - 0.5) * 0.42 : 0;
    add(heads, cone(carved, 0.08, 0.22, 4, x, 0.32, z));
  }
  if (corner) add(heads, ball(carved, 0.1, 0, 0.38, 0.22));
  return finish("stone", corner ? "naga-corner" : "naga-rail", 0.55, 0.58, 0, [
    { node: base, delay: 0, mode: "rise" },
    { node: body, delay: 0.18, mode: "rise" },
    { node: heads, delay: 0.42, mode: "pop" },
  ]);
}

function buildSimpleStone(mats: Mats, seed: number, name: string): Built {
  const roll = rng(hash(seed, 43, name.length));
  const stone = mats.stone(PAL.ashlar);
  const laterite = mats.stone(PAL.laterite);
  const carved = mats.stone(PAL.carved);
  const dark = mats.stone(PAL.dark);
  const base = new Group();
  const body = new Group();
  if (name === "terrace-steps" || name === "stair-shrine") {
    for (let i = 0; i < 4; i += 1) {
      add(i < 2 ? base : body, box(i % 2 === 0 ? laterite : stone, 1.15 - i * 0.12, 0.14, 0.32, 0, i * 0.14, 0.42 - i * 0.22));
    }
    if (name === "stair-shrine") add(body, box(carved, 0.42, 0.38, 0.42, 0, 0.56, -0.28), cone(mats.stone(PAL.roof), 0.28, 0.32, 4, 0, 0.94, -0.28));
    return finish("stone", name, 0.7, name === "stair-shrine" ? 1.3 : 0.6, 0, [
      { node: base, delay: 0, mode: "rise" },
      { node: body, delay: 0.28, mode: "rise" },
    ]);
  }
  if (name === "laterite-rocks" || name === "terrace-blocks" || name === "boulder" || name === "ask-stone" || name === "bang-perch" || name === "shell-stone") {
    const count = name === "boulder" || name === "ask-stone" || name === "shell-stone" ? 1 : 3;
    for (let i = 0; i < count; i += 1) {
      const s = 0.22 + roll() * 0.16;
      add(i === 0 ? base : body, dodec(i % 2 === 0 ? laterite : stone, s, (i - 1) * 0.28, s * 0.7, (roll() - 0.5) * 0.2));
    }
    if (name === "bang-perch") add(body, box(carved, 0.28, 0.12, 0.28, 0, 0.42, 0));
    return finish("stone", name, 0.45, 0.55, 0, [
      { node: base, delay: 0, mode: "pop" },
      { node: body, delay: 0.3, mode: "pop" },
    ]);
  }
  if (name === "stacked-shrine") {
    add(base, box(dark, 0.7, 0.12, 0.7));
    add(body, box(stone, 0.55, 0.4, 0.55, 0, 0.12, 0), box(carved, 0.4, 0.32, 0.4, 0, 0.52, 0), cone(mats.stone(PAL.roof), 0.28, 0.4, 4, 0, 0.84, 0));
    return finish("stone", name, 0.45, 1.25, 0, [
      { node: base, delay: 0, mode: "rise" },
      { node: body, delay: 0.22, mode: "rise" },
    ]);
  }
  add(base, box(dark, 0.9, 0.1, 0.7));
  add(body, box(stone, 0.22, 0.85, 0.22, -0.32, 0.1, 0), box(stone, 0.22, 0.85, 0.22, 0.32, 0.1, 0), box(carved, 0.9, 0.16, 0.28, 0, 0.95, 0));
  return finish("stone", name, 0.55, 1.15, 0, [
    { node: base, delay: 0, mode: "rise" },
    { node: body, delay: 0.22, mode: "rise" },
  ]);
}

function buildPool(mats: Mats, basin: boolean): Built {
  const stone = mats.stone(PAL.carved);
  const water = mats.land(0x3d8a92);
  const pad = mats.foliage(PAL.pad);
  const petal = mats.foliage(PAL.petal);
  const rim = new Group();
  const inner = new Group();
  add(rim, cyl(stone, basin ? 0.55 : 0.7, basin ? 0.62 : 0.78, 0.16, 7));
  add(inner, cyl(water, basin ? 0.42 : 0.55, basin ? 0.42 : 0.55, 0.04, 7, 0, 0.12, 0));
  add(inner, cyl(pad, 0.16, 0.18, 0.03, 5, 0.12, 0.15, 0.05));
  add(inner, cone(petal, 0.06, 0.16, 4, 0.12, 0.16, 0.05));
  return finish("water", basin ? "stone-basin" : "lotus-pool", basin ? 0.62 : 0.78, 0.34, 0, [
    { node: rim, delay: 0, mode: "rise" },
    { node: inner, delay: 0.32, mode: "unfurl" },
  ]);
}

function buildLivingMisc(mats: Mats, seed: number, name: string): Built {
  const roll = rng(hash(seed, 47, name.length));
  const leaf = mats.foliage(PAL.leafLite);
  const reed = mats.foliage(PAL.reed);
  const moss = mats.foliage(PAL.moss);
  const bloom = mats.foliage(PAL.petal);
  const land = mats.land(PAL.grass);
  const base = new Group();
  const top = new Group();
  if (name === "reeds" || name === "grass-fan" || name === "fern-stand") {
    const mat = name === "reeds" ? reed : leaf;
    for (let i = 0; i < 6; i += 1) {
      add(i < 3 ? base : top, cone(mat, 0.04, 0.55 + roll() * 0.25, 3, (i - 2.5) * 0.08, 0, (i % 2) * 0.06));
    }
    return finish("living", name, 0.35, 0.8, 0, [
      { node: base, delay: 0, mode: "rise" },
      { node: top, delay: 0.28, mode: "unfurl" },
    ], [top]);
  }
  if (name === "moss-mound" || name === "fern-clump") {
    add(base, ico(moss, 0.28, 0, 0.18, 0), ico(land, 0.2, 0.18, 0.12, 0.08));
    add(top, cone(leaf, 0.08, 0.28, 3, 0.05, 0.28, 0));
    return finish("living", name, 0.38, 0.55, 0, [
      { node: base, delay: 0, mode: "pop" },
      { node: top, delay: 0.35, mode: "unfurl" },
    ]);
  }
  if (name === "lily-pads" || name === "lotus-garden" || name === "comma-lotus") {
    return buildLotus(mats, seed, name !== "comma-lotus", name === "lily-pads");
  }
  add(base, ico(leaf, 0.28, 0, 0.28, 0));
  add(top, ball(bloom, 0.07, 0.12, 0.38, 0.05), ball(bloom, 0.06, -0.1, 0.34, 0.08));
  return finish("living", name, 0.38, 0.5, 0, [
    { node: base, delay: 0, mode: "pop" },
    { node: top, delay: 0.4, mode: "pop" },
  ]);
}

function buildWoodMisc(mats: Mats, seed: number, name: string): Built {
  const wood = mats.wood(PAL.wood);
  const dark = mats.wood(PAL.woodDark);
  const thatch = mats.wood(PAL.thatch);
  const base = new Group();
  const top = new Group();
  if (name === "palisade" || name === "rail-fence" || name === "stake-row") {
    for (let i = 0; i < 5; i += 1) {
      add(base, cyl(dark, 0.03, 0.035, name === "rail-fence" ? 0.42 : 0.62, 4, (i - 2) * 0.16, 0, 0));
    }
    if (name === "rail-fence") add(top, box(wood, 0.78, 0.05, 0.05, 0, 0.28, 0));
    return finish("wood", name, 0.5, 0.65, 0, [
      { node: base, delay: 0, mode: "rise" },
      { node: top, delay: 0.3, mode: "rise" },
    ]);
  }
  if (name === "boat-shed" || name === "timber-gate" || name === "domed-hut" || name === "round-shrine" || name === "thatch-hut" || name === "lean-to" || name === "porch-house" || name === "tall-house" || name === "granary") {
    if (name === "boat-shed") {
      add(base, box(wood, 1.05, 0.55, 0.7, 0, 0, 0));
      add(top, cone(thatch, 0.7, 0.38, 4, 0, 0.55, 0));
      return finish("wood", name, 0.65, 0.95, 0, [
        { node: base, delay: 0, mode: "rise" },
        { node: top, delay: 0.35, mode: "pop" },
      ]);
    }
    if (name === "timber-gate") {
      add(base, box(wood, 0.12, 0.95, 0.12, -0.38, 0, 0), box(wood, 0.12, 0.95, 0.12, 0.38, 0, 0));
      add(top, box(dark, 0.95, 0.12, 0.16, 0, 0.95, 0), cone(thatch, 0.55, 0.28, 4, 0, 1.07, 0));
      return finish("wood", name, 0.55, 1.35, 0, [
        { node: base, delay: 0, mode: "rise" },
        { node: top, delay: 0.35, mode: "pop" },
      ]);
    }
    if (name === "granary") return buildHouse(mats, seed, "store");
    if (name === "tall-house") return buildHouse(mats, seed, "tower");
    if (name === "porch-house") return buildHouse(mats, seed, "house");
    if (name === "round-shrine" || name === "domed-hut") {
      add(base, cyl(wood, 0.38, 0.42, 0.55, 6));
      add(top, cone(thatch, 0.5, 0.4, 6, 0, 0.55, 0));
      return finish("wood", name, 0.5, 0.95, 0.2, [
        { node: base, delay: 0, mode: "rise" },
        { node: top, delay: 0.35, mode: "pop" },
      ]);
    }
    return buildHouse(mats, seed, "hut");
  }
  if (name === "long-boat" || name === "canoe" || name === "pier" || name === "walkway" || name === "timber-bridge" || name === "dash-log") {
    if (name === "pier" || name === "walkway" || name === "timber-bridge") {
      const stone = mats.stone(PAL.ashlar);
      const laterite = mats.stone(PAL.laterite);
      const carved = mats.stone(PAL.carved);
      add(
        base,
        box(laterite, 0.78, 0.1, 0.42, 0, 0, 0.16),
        box(stone, 0.68, 0.1, 0.38, 0, 0.1, 0),
        box(carved, 0.58, 0.1, 0.34, 0, 0.2, -0.16),
      );
      if (name === "timber-bridge") {
        add(top, box(wood, 0.12, 0.28, 0.12, -0.28, 0.3, 0), box(wood, 0.12, 0.28, 0.12, 0.28, 0.3, 0), box(dark, 0.7, 0.06, 0.08, 0, 0.56, 0));
      }
      return finish("stone", name, 0.48, name === "timber-bridge" ? 0.64 : 0.32, 0, [
        { node: base, delay: 0, mode: "rise" },
        { node: top, delay: 0.28, mode: "rise" },
      ]);
    }
    if (name === "dash-log") {
      const log = cyl(dark, 0.07, 0.08, 0.42, 5, 0, 0.07, 0);
      log.rotation.z = Math.PI * 0.5;
      log.position.y = 0.08;
      add(base, log, box(mats.stone(PAL.laterite), 0.5, 0.06, 0.22, 0, 0, 0));
      return finish("wood", name, 0.3, 0.16, 0, [{ node: base, delay: 0, mode: "pop" }]);
    }
    const len = name === "canoe" ? 0.72 : 0.95;
    add(base, box(mats.stone(PAL.flag), 0.42, 0.06, len * 0.7, 0, 0, 0), box(wood, 0.24, 0.1, len, 0, 0.06, 0), cone(dark, 0.12, 0.18, 4, 0, 0.06, len * 0.42));
    add(top, box(thatch, 0.04, 0.22, 0.14, 0, 0.16, -0.06));
    return finish("water", name, 0.52, 0.4, 0, [
      { node: base, delay: 0, mode: "rise" },
      { node: top, delay: 0.35, mode: "unfurl" },
    ]);
  }
  add(base, box(wood, 0.7, 0.4, 0.55));
  return finish("wood", name, 0.45, 0.4, 0, [{ node: base, delay: 0, mode: "rise" }]);
}

function buildBrazier(mats: Mats, bowl: boolean): Built {
  const stone = mats.stone(PAL.laterite);
  const glow = mats.glow(PAL.glowHot);
  const base = new Group();
  const fire = new Group();
  add(base, cyl(stone, bowl ? 0.22 : 0.16, bowl ? 0.26 : 0.2, 0.18, 6), cyl(stone, 0.1, 0.14, 0.22, 5, 0, 0.18, 0));
  add(fire, cone(glow, 0.1, 0.28, 5, 0, 0.4, 0), ball(glow, 0.07, 0, 0.48, 0));
  return finish("lamp", bowl ? "fire-bowl" : "brazier", 0.28, 0.7, 1.7, [
    { node: base, delay: 0, mode: "rise" },
    { node: fire, delay: 0.4, mode: "pop" },
  ], [fire]);
}

function buildMember(mats: Mats, member: string, seed: number, digit: number): Built {
  switch (member) {
    case "prasat":
      return buildPrasat(mats, seed, false);
    case "twin-prasat":
      return buildPrasat(mats, seed, true);
    case "gopura":
      return buildGopura(mats, 0.96, "gopura");
    case "small-gate":
      return buildGopura(mats, 0.84, "small-gate");
    case "stone-arch":
      return buildSimpleStone(mats, seed, "stone-arch");
    case "gallery":
      return buildGallery(mats, "gallery", false);
    case "gallery-corner":
      return buildGallery(mats, "gallery-corner", true);
    case "naga-rail":
      return buildNaga(mats, false);
    case "naga-corner":
      return buildNaga(mats, true);
    case "lotus-pool":
      return buildPool(mats, false);
    case "stone-basin":
      return buildPool(mats, true);
    case "jungle-tree":
      return buildTree(mats, seed, false, false);
    case "autumn-tree":
      return buildTree(mats, seed, true, false);
    case "twin-canopy":
      return buildTree(mats, seed, seed % 2 === 0, true);
    case "sugar-palm":
      return buildPalm(mats, seed, false, false);
    case "tall-palm":
      return buildPalm(mats, seed, true, false);
    case "twin-palms":
      return buildPalm(mats, seed, false, true);
    case "lotus-bloom":
      return buildLotus(mats, seed, false, false);
    case "lotus-cluster":
      return buildLotus(mats, seed, true, false);
    case "water-lily":
      return buildLotus(mats, seed, false, true);
    case "stilt-hut":
      return buildHouse(mats, seed, "hut");
    case "stilt-house":
      return buildHouse(mats, seed, "house");
    case "stilt-tower":
      return buildHouse(mats, seed, "tower");
    case "timber-shrine":
      return buildHouse(mats, seed, "shrine");
    case "storehouse":
      return buildHouse(mats, seed, "store");
    case "lantern-post":
      return buildLantern(mats, seed, "post");
    case "hanging-lantern":
      return buildLantern(mats, seed, "hang");
    case "paper-lantern":
      return buildLantern(mats, seed, "paper");
    case "stop-lamp":
      return buildLantern(mats, seed, "stop");
    case "digit-lanterns":
      return buildLantern(mats, seed, "digit", digit);
    case "banners":
      return buildBanner(mats, seed, "banners");
    case "cloth-pole":
      return buildBanner(mats, seed, "pole");
    case "prayer-cloth":
      return buildBanner(mats, seed, "cloth");
    case "brazier":
      return buildBrazier(mats, false);
    case "fire-bowl":
      return buildBrazier(mats, true);
    case "reeds":
    case "grass-fan":
    case "fern-stand":
    case "moss-mound":
    case "fern-clump":
    case "lily-pads":
    case "lotus-garden":
    case "comma-lotus":
    case "flower-bush":
    case "frangipani":
      return buildLivingMisc(mats, seed, member);
    default:
      if (
        member === "terrace-steps" ||
        member === "stair-shrine" ||
        member === "laterite-rocks" ||
        member === "terrace-blocks" ||
        member === "boulder" ||
        member === "ask-stone" ||
        member === "bang-perch" ||
        member === "shell-stone" ||
        member === "stacked-shrine"
      ) {
        return buildSimpleStone(mats, seed, member);
      }
      return buildWoodMisc(mats, seed, member);
  }
}

export function createPiece(look: WarmLook, letter: string, index: number, seed: number): WarmPiece {
  const choice = choosePiece(letter, index, seed);
  const mats = matsOf(look);
  const built = buildMember(mats, choice.member, hash(seed, index, letter.length), choice.digit);
  const scale = choice.big ? 1.52 : 1.36;
  built.group.scale.setScalar(scale);
  built.radius *= scale;
  built.height *= scale;
  built.group.rotation.y = ((hash(seed, index, 9) % 628) / 100) * (built.family === "living" ? 1 : 0.35);
  const piece = pieceFromBuilt(built, look, seed);
  piece.grow(0);
  return piece;
}
