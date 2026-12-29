import { Group, Mesh, type Object3D } from "three";
import type { LandDisc, PieceSpot, WarmLook } from "../contract";
import { facetedBox, facetedCylinder } from "./geom";
import { hash2, mix, smooth } from "./math";

const GOLDEN = 2.399963229728653;

export interface Lantern {
  group: Group;
  x: number;
  y: number;
  z: number;
  vy: number;
  seed: number;
  age: number;
  life: number;
  mode: "rise" | "float";
}

export interface LanternField {
  group: Group;
  items: Lantern[];
  cap: number;
}

function makeLantern(look: WarmLook): Group {
  const group = new Group();
  const paper = new Mesh(facetedCylinder(0.07, 0.055, 0.14, 6), look.material("glow", 0xffb15a));
  paper.castShadow = false;
  const cap = new Mesh(facetedBox(0.085, 0.018, 0.085), look.material("wood", 0x6a4328));
  cap.position.y = 0.078;
  const base = new Mesh(facetedBox(0.08, 0.014, 0.08), look.material("wood", 0x5a3820));
  base.position.y = -0.076;
  const flame = new Mesh(facetedCylinder(0.014, 0.018, 0.028, 5), look.material("glow", 0xffe0a0));
  flame.position.y = -0.008;
  group.add(paper, cap, base, flame);
  return group;
}

export function createLanternField(look: WarmLook, cap: number): LanternField {
  const group = new Group();
  group.name = "warm-lanterns";
  look.scene.add(group);
  return { group, items: [], cap };
}

function spawnPoint(
  i: number,
  discs: LandDisc[],
): { x: number; y: number; z: number; mode: "rise" | "float" } {
  if (discs.length === 0) {
    const a = i * GOLDEN;
    const r = 2.4 + (i % 5) * 1.1;
    return {
      x: Math.cos(a) * r,
      y: i % 2 === 0 ? 0.2 : 0.55,
      z: Math.sin(a) * r,
      mode: i % 2 === 0 ? "float" : "rise",
    };
  }

  const disc = discs[i % discs.length];
  const local = Math.floor(i / discs.length);
  const a = local * GOLDEN + hash2(i, 5) * 0.35;
  if (i % 3 === 0) {
    const r = (disc?.radius ?? 4) + 1.15 + hash2(i, 6) * 2.6;
    return {
      x: (disc?.x ?? 0) + Math.cos(a) * r,
      y: 0.12,
      z: (disc?.z ?? 0) + Math.sin(a) * r,
      mode: "float",
    };
  }

  const r = (disc?.radius ?? 4) * (0.42 + hash2(i, 7) * 0.48);
  return {
    x: (disc?.x ?? 0) + Math.cos(a) * r,
    y: 0.72,
    z: (disc?.z ?? 0) + Math.sin(a) * r,
    mode: "rise",
  };
}

export function releaseLanterns(
  field: LanternField,
  look: WarmLook,
  discs: LandDisc[],
  spots: PieceSpot[],
  count: number,
): void {
  void spots;
  const want = Math.min(field.cap, field.items.length + count);
  let i = field.items.length;
  while (field.items.length < want) {
    const seed = hash2(i + 1, discs.length + 4);
    const spawn = spawnPoint(i, discs);
    const group = makeLantern(look);
    group.position.set(spawn.x, spawn.y, spawn.z);
    field.group.add(group);
    field.items.push({
      group,
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      vy: spawn.mode === "float" ? 0.04 : 0.38 + hash2(i, 9) * 0.22,
      seed,
      age: -hash2(i, 11) * 0.7,
      life: 22 + hash2(i, 12) * 8,
      mode: spawn.mode,
    });
    i += 1;
  }
}

export function updateLanterns(field: LanternField, look: WarmLook, time: number, dt: number): void {
  for (let i = field.items.length - 1; i >= 0; i -= 1) {
    const lantern = field.items[i];
    if (!lantern) continue;
    lantern.age += dt;
    if (lantern.age < 0) {
      lantern.group.visible = false;
      continue;
    }
    lantern.group.visible = true;
    const water = look.waterHeight(lantern.x, lantern.z);
    const driftX = Math.sin(time * 0.55 + lantern.seed * 12) * (lantern.mode === "float" ? 0.55 : 0.32);
    const driftZ = Math.cos(time * 0.42 + lantern.seed * 9) * (lantern.mode === "float" ? 0.48 : 0.26);
    let y: number;
    if (lantern.mode === "float") {
      y = water + 0.11 + Math.sin(time * 1.4 + lantern.seed * 8) * 0.02;
    } else {
      const rise =
        lantern.age < 1.2 ? lantern.age * lantern.age * 0.42 : lantern.age * lantern.vy * 0.45;
      y = Math.max(water + 0.28, lantern.y + rise);
    }
    lantern.group.position.set(lantern.x + driftX, y, lantern.z + driftZ);
    lantern.group.rotation.y = lantern.seed * 6 + time * 0.2;
    lantern.group.rotation.z = Math.sin(time * 1.1 + lantern.seed * 8) * 0.08;
    const fadeIn = smooth(lantern.age / 0.6);
    const fadeOut = 1 - smooth((lantern.age - (lantern.life - 3)) / 3);
    const scale = mix(0.2, 1, fadeIn * Math.max(0, fadeOut));
    lantern.group.scale.setScalar(scale);
    if (lantern.age > lantern.life) {
      disposeLantern(lantern.group);
      field.items.splice(i, 1);
    }
  }
}

function disposeLantern(group: Group): void {
  group.traverse((object: Object3D) => {
    const item = object as Mesh;
    if (item.isMesh) item.geometry.dispose();
  });
  group.removeFromParent();
}

export function clearLanterns(field: LanternField): void {
  for (const lantern of field.items) disposeLantern(lantern.group);
  field.items.length = 0;
}

export function disposeLanterns(field: LanternField): void {
  clearLanterns(field);
  field.group.removeFromParent();
}
