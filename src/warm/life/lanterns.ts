import { Group, Mesh, type Object3D } from "three";
import type { LandDisc, PieceSpot, WarmLook } from "../contract";
import { facetedBox, facetedCylinder } from "./geom";
import { hash2, mix, smooth } from "./math";

export interface Lantern {
  group: Group;
  x: number;
  y: number;
  z: number;
  vy: number;
  seed: number;
  age: number;
  life: number;
}

export interface LanternField {
  group: Group;
  items: Lantern[];
  cap: number;
}

function makeLantern(look: WarmLook): Group {
  const group = new Group();
  const paper = new Mesh(facetedCylinder(0.22, 0.18, 0.38, 6), look.material("glow", 0xffb15a));
  paper.castShadow = false;
  const cap = new Mesh(facetedBox(0.26, 0.05, 0.26), look.material("wood", 0x6a4328));
  cap.position.y = 0.21;
  const base = new Mesh(facetedBox(0.24, 0.04, 0.24), look.material("wood", 0x5a3820));
  base.position.y = -0.2;
  const flame = new Mesh(facetedCylinder(0.04, 0.05, 0.08, 5), look.material("glow", 0xffe0a0));
  flame.position.y = -0.02;
  group.add(paper, cap, base, flame);
  return group;
}

export function createLanternField(look: WarmLook, cap: number): LanternField {
  const group = new Group();
  group.name = "warm-lanterns";
  look.scene.add(group);
  return { group, items: [], cap };
}

export function releaseLanterns(
  field: LanternField,
  look: WarmLook,
  discs: LandDisc[],
  spots: PieceSpot[],
  count: number,
): void {
  const want = Math.min(field.cap, field.items.length + count);
  let i = field.items.length;
  while (field.items.length < want) {
    const seed = hash2(i + 1, discs.length + spots.length + 4);
    let x = (seed - 0.5) * 8;
    let z = (hash2(i, 8) - 0.5) * 8;
    let y = 0.6;
    if (spots.length > 0) {
      const spot = spots[i % spots.length];
      if (spot) {
        x = spot.x + (hash2(i, 2) - 0.5) * 1.4;
        z = spot.z + (hash2(i, 3) - 0.5) * 1.4;
        y = spot.y + 0.35;
      }
    } else if (discs.length > 0) {
      const disc = discs[i % discs.length];
      if (disc) {
        const a = hash2(i, 5) * Math.PI * 2;
        const r = disc.radius * (0.25 + hash2(i, 6) * 0.5);
        x = disc.x + Math.cos(a) * r;
        z = disc.z + Math.sin(a) * r;
        y = 0.7;
      }
    }
    const group = makeLantern(look);
    group.position.set(x, y, z);
    field.group.add(group);
    field.items.push({
      group,
      x,
      y,
      z,
      vy: 0.42 + hash2(i, 9) * 0.28,
      seed,
      age: -hash2(i, 11) * 0.8,
      life: 22 + hash2(i, 12) * 8,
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
    const rise = lantern.age < 1.2 ? lantern.age * lantern.age * 0.35 : lantern.age * lantern.vy * 0.55;
    const water = look.waterHeight(lantern.x, lantern.z);
    lantern.group.position.set(
      lantern.x + Math.sin(time * 0.55 + lantern.seed * 12) * 0.35,
      Math.max(water + 0.45, lantern.y + rise),
      lantern.z + Math.cos(time * 0.42 + lantern.seed * 9) * 0.28,
    );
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
