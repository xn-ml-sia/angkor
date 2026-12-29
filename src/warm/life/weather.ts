import { Group, Mesh, Quaternion, Vector3, type Material } from "three";
import type { MoodDials, WarmLook } from "../contract";
import { facetedBox } from "./geom";
import { hash2 } from "./math";
import type { LifeBudget } from "./quality";

export interface WeatherFx {
  group: Group;
  bolts: Group;
  nextStrike: number;
  boltLife: number;
}

const UP = new Vector3(0, 1, 0);
const DIR = new Vector3();
const TURN = new Quaternion();

function boltMesh(material: Material): Mesh {
  const item = new Mesh(facetedBox(0.1, 1, 0.1), material);
  item.castShadow = false;
  return item;
}

export function createWeather(look: WarmLook, budget: LifeBudget): WeatherFx {
  const group = new Group();
  group.name = "warm-weather";

  const bolts = new Group();
  bolts.name = "warm-lightning";
  const glow = look.material("glow", 0xe8f2ff);
  for (let b = 0; b < budget.lightningBolts; b += 1) {
    const bolt = new Group();
    bolt.visible = false;
    for (let i = 0; i < 9; i += 1) bolt.add(boltMesh(glow));
    bolts.add(bolt);
  }
  group.add(bolts);
  look.scene.add(group);

  return {
    group,
    bolts,
    nextStrike: 0,
    boltLife: 0,
  };
}

function rebuildBolt(bolt: Group, seed: number, x: number, z: number): void {
  let px = x;
  let py = 16;
  let pz = z;
  for (let i = 0; i < bolt.children.length; i += 1) {
    const child = bolt.children[i] as Mesh;
    const nx = px + (hash2(seed, i * 3) - 0.5) * 2.4;
    const ny = py - 1.7 - hash2(seed, i * 3 + 1) * 0.35;
    const nz = pz + (hash2(seed, i * 3 + 2) - 0.5) * 2.4;
    const dx = nx - px;
    const dy = ny - py;
    const dz = nz - pz;
    const len = Math.hypot(dx, dy, dz) || 1;
    child.position.set((px + nx) * 0.5, (py + ny) * 0.5, (pz + nz) * 0.5);
    child.scale.set(1.05, len, 1.05);
    DIR.set(dx / len, dy / len, dz / len);
    TURN.setFromUnitVectors(UP, DIR);
    child.quaternion.copy(TURN);
    px = nx;
    py = ny;
    pz = nz;
  }
}

export function updateWeather(
  fx: WeatherFx,
  look: WarmLook,
  mood: MoodDials,
  time: number,
  dt: number,
  onThunder: () => void,
): void {
  if (mood.storm > 0.45) {
    if (fx.nextStrike <= 0) fx.nextStrike = time + 1.6;
    if (time >= fx.nextStrike) {
      const seed = Math.floor(time * 17) + 3;
      const x = (hash2(seed, 9) - 0.5) * 4;
      const z = 1.5 + (hash2(seed, 11) - 0.5) * 3;
      const bolt = fx.bolts.children[seed % fx.bolts.children.length] as Group | undefined;
      if (bolt) {
        rebuildBolt(bolt, seed, x, z);
        bolt.visible = true;
      }
      fx.boltLife = 0.42;
      fx.nextStrike = time + 2.1 + hash2(seed, 4) * 2.4;
      look.ripple(x, z, 0.55);
      onThunder();
    }
  } else {
    fx.nextStrike = 0;
  }

  if (fx.boltLife > 0) {
    fx.boltLife -= dt;
    if (fx.boltLife <= 0) {
      for (const child of fx.bolts.children) child.visible = false;
    }
  }
}

export function flashAmount(fx: WeatherFx): number {
  return fx.boltLife > 0 ? Math.min(1, fx.boltLife / 0.2) : 0;
}

export function clearWeather(fx: WeatherFx): void {
  fx.nextStrike = 0;
  fx.boltLife = 0;
  for (const child of fx.bolts.children) child.visible = false;
}

export function disposeWeather(fx: WeatherFx): void {
  fx.bolts.traverse((object) => {
    const item = object as Mesh;
    if (item.isMesh) item.geometry.dispose();
  });
  fx.group.removeFromParent();
}
