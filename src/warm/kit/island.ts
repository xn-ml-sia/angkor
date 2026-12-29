import { Group } from "three";
import type { LandDisc, PieceSpot, WarmIsland, WarmLook } from "../contract";
import { add, applyGrow, box, cone, disposeObject, growBit, irregularPrism, paint, type GrowBit } from "./mesh";
import { PAL } from "./palette";
import { clamp, easeOutBack, easeOutCubic, hash, rng } from "./rng";

interface IslandSpec {
  x: number;
  z: number;
  radius: number;
  height: number;
  sides: number;
  yaw: number;
  stretchX: number;
  stretchZ: number;
  slotCount: number;
}

const CLUSTER: Array<Pick<IslandSpec, "x" | "z" | "radius" | "height" | "sides" | "slotCount">> = [
  { x: 0.05, z: -0.1, radius: 6.15, height: 1.42, sides: 9, slotCount: 6 },
  { x: -11.05, z: 2.7, radius: 5.35, height: 1.2, sides: 8, slotCount: 5 },
  { x: 11.15, z: -2.8, radius: 5.55, height: 1.28, sides: 10, slotCount: 5 },
  { x: 1.75, z: 10.55, radius: 5.25, height: 1.14, sides: 7, slotCount: 5 },
  { x: -5.7, z: -6.35, radius: 4.85, height: 1.22, sides: 11, slotCount: 5 },
  { x: 5.85, z: 5.95, radius: 4.65, height: 1.1, sides: 8, slotCount: 5 },
];

function specFor(index: number): IslandSpec {
  const roll = rng(hash(index, 17, 904));
  const preset = CLUSTER[index];
  if (preset) {
    return {
      ...preset,
      yaw: roll() * Math.PI * 2,
      stretchX: 0.88 + roll() * 0.26,
      stretchZ: 0.86 + roll() * 0.28,
    };
  }
  const angle = index * 2.399963 + 0.4;
  const spread = Math.min(18.5, 8.8 + (index - CLUSTER.length) * 2.4);
  return {
    x: Math.cos(angle) * spread,
    z: Math.sin(angle) * spread * 0.9,
    radius: 2.6 + roll() * 0.9,
    height: 1.05 + roll() * 0.28,
    sides: 7 + (index % 5),
    yaw: roll() * Math.PI * 2,
    stretchX: 0.86 + roll() * 0.3,
    stretchZ: 0.84 + roll() * 0.32,
    slotCount: 6 + (index % 3),
  };
}

function outline(spec: IslandSpec, roll: () => number): number[] {
  const out: number[] = [];
  const lobe = Math.floor(roll() * spec.sides);
  for (let i = 0; i < spec.sides; i += 1) {
    const angle = spec.yaw + (i / spec.sides) * Math.PI * 2;
    const wobble = 0.92 + roll() * 0.12;
    const stretch = Math.hypot(Math.cos(angle) * spec.stretchX, Math.sin(angle) * spec.stretchZ);
    const bump = i === lobe || i === (lobe + 1) % spec.sides ? 1.07 : 1;
    out.push(spec.radius * wobble * stretch * bump);
  }
  return out;
}

function scaled(radii: number[], factor: number): number[] {
  return radii.map((radius) => radius * factor);
}

function slotsFor(spec: IslandSpec, topY: number): PieceSpot[] {
  const roll = rng(hash(Math.round(spec.x * 100), Math.round(spec.z * 100), spec.slotCount, 11));
  const slots: PieceSpot[] = [
    {
      x: spec.x,
      y: topY,
      z: spec.z,
      yaw: spec.yaw + (roll() - 0.5) * 0.2,
    },
  ];
  const rimCount = Math.max(1, spec.slotCount - 1);
  const minGap = 3.28;
  const ring = Math.min(spec.radius * 0.6, Math.max(3.32, spec.radius * 0.54));
  for (let i = 0; i < rimCount; i += 1) {
    const angle = spec.yaw + (i / rimCount) * Math.PI * 2 + (roll() - 0.5) * 0.1;
    const reach = ring * (0.97 + roll() * 0.04);
    let x = spec.x + Math.cos(angle) * reach * spec.stretchX;
    let z = spec.z + Math.sin(angle) * reach * spec.stretchZ;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      let nearest = Infinity;
      for (const slot of slots) nearest = Math.min(nearest, Math.hypot(slot.x - x, slot.z - z));
      if (nearest >= minGap) break;
      const push = (minGap - nearest + 0.08) * 0.55;
      const dx = x - spec.x;
      const dz = z - spec.z;
      const len = Math.hypot(dx, dz) || 1;
      x += (dx / len) * push;
      z += (dz / len) * push;
    }
    slots.push({
      x,
      y: topY,
      z,
      yaw: Math.atan2(spec.x - x, spec.z - z) + (roll() - 0.5) * 0.25,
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

  const stone = look.material("stone", PAL.ashlar);
  const laterite = look.material("stone", PAL.laterite);
  const wet = look.material("stone", PAL.wet);
  const carved = look.material("stone", PAL.carved);
  const land = look.material("land", index % 2 === 0 ? PAL.grass : PAL.lawn);
  const foliage = look.material("foliage", index % 3 === 0 ? PAL.leafLite : PAL.leaf);

  const body = new Group();
  body.name = "island-body";
  const grass = new Group();
  grass.name = "island-grass";
  const tufts = new Group();
  tufts.name = "island-tufts";
  const steps = new Group();
  steps.name = "island-steps";

  const h = spec.height;
  const r = spec.radius;
  const rim = outline(spec, roll);
  const wetMesh = paint(irregularPrism(spec.sides, scaled(rim, 1.04), -0.92, 0.1), wet);
  const lateriteMesh = paint(irregularPrism(spec.sides, scaled(rim, 1.0), 0.04, h * 0.36), laterite);
  const stoneMesh = paint(irregularPrism(spec.sides, scaled(rim, 0.9), h * 0.32, h * 0.62), stone);
  const carvedMesh = paint(irregularPrism(spec.sides, scaled(rim, 0.82), h * 0.58, h * 0.86), carved);
  wetMesh.name = "terrace-wet";
  lateriteMesh.name = "terrace-laterite";
  stoneMesh.name = "terrace-stone";
  carvedMesh.name = "terrace-carved";
  add(body, wetMesh, lateriteMesh, stoneMesh, carvedMesh);
  add(grass, paint(irregularPrism(spec.sides, scaled(rim, 0.86), h * 0.82, h), land));

  const tuftCount = 7 + (index % 4);
  for (let i = 0; i < tuftCount; i += 1) {
    const angle = spec.yaw + roll() * Math.PI * 2;
    const reach = r * (0.16 + roll() * 0.4);
    tufts.add(
      cone(
        foliage,
        0.09 + roll() * 0.05,
        0.24 + roll() * 0.14,
        3,
        Math.cos(angle) * reach * spec.stretchX,
        h,
        Math.sin(angle) * reach * spec.stretchZ,
      ),
    );
  }

  const stepYaw = roll() * Math.PI * 2;
  for (let i = 0; i < 3; i += 1) {
    const reach = r * (0.62 + i * 0.08);
    steps.add(
      box(
        i === 2 ? laterite : stone,
        0.78,
        0.11,
        0.32,
        Math.cos(stepYaw) * reach,
        Math.max(0.04, h * 0.34 - i * 0.12),
        Math.sin(stepYaw) * reach,
        stepYaw + Math.PI * 0.5,
      ),
    );
  }

  add(group, body, grass, tufts, steps);

  const topY = h;
  const bits: GrowBit[] = [
    growBit(body, 0, "rise"),
    growBit(grass, 0.28, "unfurl"),
    growBit(steps, 0.4, "rise"),
    growBit(tufts, 0.55, "pop"),
  ];

  const disc: LandDisc = {
    x: spec.x,
    z: spec.z,
    radius: spec.radius * Math.max(spec.stretchX, spec.stretchZ) * 1.02,
  };
  const island: WarmIsland = {
    object: group,
    disc,
    slots: slotsFor(spec, topY),
    grow(t: number) {
      const clamped = clamp(t);
      group.visible = clamped > 0.002;
      const rise = easeOutCubic(Math.min(1, clamped / 0.72));
      const bounce = easeOutBack(Math.min(1, clamped / 0.78));
      group.position.y = (1 - rise) * -(h + 1.05);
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
