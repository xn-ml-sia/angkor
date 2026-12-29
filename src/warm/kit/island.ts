import { Group } from "three";
import type { LandDisc, PieceSpot, WarmIsland, WarmLook } from "../contract";
import { add, applyGrow, cone, disposeObject, growBit, irregularPrism, paint, type GrowBit } from "./mesh";
import { PAL } from "./palette";
import { clamp, easeOutBack, easeOutCubic, hash, rng } from "./rng";

interface IslandSpec {
  x: number;
  z: number;
  radius: number;
  height: number;
  sides: number;
  yaw: number;
  slotCount: number;
}

function specFor(index: number): IslandSpec {
  const roll = rng(hash(index, 17, 904));
  if (index === 0) {
    return {
      x: 0.15,
      z: -0.2,
      radius: 5.6,
      height: 1.42,
      sides: 8,
      yaw: 0.18,
      slotCount: 9,
    };
  }
  const angle = index * 2.399963 + roll() * 0.35;
  const spread = Math.min(26.5, 8.4 + index * 3.15 + roll() * 1.1);
  return {
    x: Math.cos(angle) * spread,
    z: Math.sin(angle) * spread * 0.86,
    radius: 3.5 + roll() * 1.5,
    height: 1.08 + roll() * 0.48,
    sides: 7 + (index % 3),
    yaw: roll() * Math.PI * 2,
    slotCount: 6 + (index % 5),
  };
}

function radii(sides: number, radius: number, jitter: number, roll: () => number): number[] {
  const out: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    out.push(radius * (1 - jitter + roll() * jitter * 2));
  }
  return out;
}

function slotsFor(spec: IslandSpec, topY: number): PieceSpot[] {
  const roll = rng(hash(Math.round(spec.x * 100), Math.round(spec.z * 100), spec.slotCount, 3));
  const slots: PieceSpot[] = [];
  const inner = Math.max(1, Math.round(spec.slotCount * 0.34));
  for (let i = 0; i < spec.slotCount; i += 1) {
    const ring = i < inner ? 0.28 : 0.62;
    const count = i < inner ? inner : spec.slotCount - inner;
    const k = i < inner ? i : i - inner;
    const angle = spec.yaw + (k / count) * Math.PI * 2 + (i < inner ? 0.4 : 0.12) + roll() * 0.18;
    const reach = spec.radius * (ring + roll() * 0.08);
    const x = spec.x + Math.cos(angle) * reach;
    const z = spec.z + Math.sin(angle) * reach;
    slots.push({
      x,
      y: topY,
      z,
      yaw: Math.atan2(spec.x - x, spec.z - z) + (roll() - 0.5) * 0.5,
    });
  }
  return slots;
}

export function createIsland(look: WarmLook, index: number): WarmIsland {
  const spec = specFor(index);
  const roll = rng(hash(index, 41, 220));
  const group = new Group();
  group.name = `warm-island-${index}`;
  group.position.set(spec.x, 0, spec.z);
  group.rotation.y = spec.yaw;

  const stone = look.material("stone", PAL.ashlar);
  const laterite = look.material("stone", PAL.laterite);
  const wet = look.material("stone", PAL.wet);
  const carved = look.material("stone", PAL.carved);
  const land = look.material("land", PAL.grass);
  const landDeep = look.material("land", PAL.grassDeep);
  const foliage = look.material("foliage", PAL.leafLite);

  const body = new Group();
  body.name = "island-body";
  const grass = new Group();
  grass.name = "island-grass";
  const tufts = new Group();
  tufts.name = "island-tufts";

  const h = spec.height;
  const r = spec.radius;
  add(
    body,
    paint(irregularPrism(spec.sides, radii(spec.sides, r * 1.16, 0.08, roll), -0.72, -0.08), wet),
    paint(irregularPrism(spec.sides, radii(spec.sides, r * 1.06, 0.07, roll), -0.1, h * 0.28), laterite),
    paint(irregularPrism(spec.sides, radii(spec.sides, r * 0.94, 0.06, roll), h * 0.26, h * 0.58), stone),
    paint(irregularPrism(spec.sides, radii(spec.sides, r * 0.82, 0.05, roll), h * 0.56, h * 0.82), carved),
  );
  add(
    grass,
    paint(irregularPrism(spec.sides, radii(spec.sides, r * 0.78, 0.05, roll), h * 0.8, h), land),
    paint(irregularPrism(spec.sides, radii(spec.sides, r * 0.42, 0.08, roll), h - 0.02, h + 0.08), landDeep),
  );

  const tuftCount = 8 + (index % 4);
  for (let i = 0; i < tuftCount; i += 1) {
    const angle = roll() * Math.PI * 2;
    const reach = r * (0.18 + roll() * 0.48);
    const tuft = cone(foliage, 0.1 + roll() * 0.05, 0.28 + roll() * 0.16, 3, Math.cos(angle) * reach, h, Math.sin(angle) * reach);
    tufts.add(tuft);
  }

  add(group, body, grass, tufts);

  const topY = h;
  const bits: GrowBit[] = [
    growBit(body, 0, "rise"),
    growBit(grass, 0.28, "unfurl"),
    growBit(tufts, 0.55, "pop"),
  ];

  const disc: LandDisc = { x: spec.x, z: spec.z, radius: spec.radius * 1.08 };
  const island: WarmIsland = {
    object: group,
    disc,
    slots: slotsFor(spec, topY),
    grow(t: number) {
      const clamped = clamp(t);
      group.visible = clamped > 0.002;
      const rise = easeOutCubic(Math.min(1, clamped / 0.72));
      const bounce = easeOutBack(Math.min(1, clamped / 0.78));
      group.position.y = (1 - rise) * -(h + 0.85);
      group.scale.set(0.86 + 0.14 * bounce, 0.42 + 0.58 * bounce, 0.86 + 0.14 * bounce);
      applyGrow(bits, clamped, group);
      group.visible = clamped > 0.002;
    },
    dispose() {
      disposeObject(group);
    },
  };
  island.grow(1);
  return island;
}
