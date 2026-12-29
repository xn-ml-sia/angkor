import { Group, Mesh, type Object3D } from "three";
import type { LandDisc, MoodDials, PieceSpot, WarmIsland, WarmLook, WarmPiece } from "../contract";
import { facetedBox, facetedCone, facetedCylinder, facetedIcosahedron } from "./geom";
import { hash2, mix, wrapAngle } from "./math";
import { nagaPathClear } from "./naga";
import type { LifeBudget } from "./quality";

const COATS = [0xc45a3a, 0x2f6e62, 0xd4a03a, 0x3d5a86, 0xc46a82, 0x6f8a42];
const SKIN = 0xc9956a;

interface Walker {
  group: Group;
  leftLeg: Mesh;
  rightLeg: Mesh;
  island: number;
  spots: PieceSpot[];
  from: number;
  to: number;
  t: number;
  wait: number;
  yaw: number;
  phase: number;
}

interface Boat {
  group: Group;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  radius: number;
  seed: number;
  wake: number;
}

interface Bird {
  mesh: Group;
  wingL: Group;
  wingR: Group;
  radius: number;
  height: number;
  speed: number;
  phase: number;
}

interface Lotus {
  group: Group;
  x: number;
  z: number;
  seed: number;
}

export interface AmbientLife {
  root: Group;
  walkers: Walker[];
  boats: Boat[];
  birds: Bird[];
  lotus: Lotus[];
  islands: WarmIsland[];
  pieces: { piece: WarmPiece; spot: PieceSpot }[];
}

function mesh(geometry: ReturnType<typeof facetedBox>, material: ReturnType<WarmLook["material"]>): Mesh {
  const item = new Mesh(geometry, material);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}

function makePerson(look: WarmLook, coat: number): { group: Group; leftLeg: Mesh; rightLeg: Mesh } {
  const group = new Group();
  const body = mesh(facetedBox(0.13, 0.16, 0.08), look.material("cloth", coat));
  body.position.y = 0.26;
  const head = mesh(facetedIcosahedron(0.055, 0), look.material("skin", SKIN));
  head.position.y = 0.395;
  const sash = mesh(facetedBox(0.14, 0.03, 0.09), look.material("cloth", 0xe8d2a0));
  sash.position.y = 0.2;
  const leftLeg = mesh(facetedBox(0.045, 0.18, 0.05), look.material("cloth", 0x3a2a28));
  leftLeg.position.set(-0.035, 0.09, 0);
  const rightLeg = mesh(facetedBox(0.045, 0.18, 0.05), look.material("cloth", 0x3a2a28));
  rightLeg.position.set(0.035, 0.09, 0);
  group.add(body, head, sash, leftLeg, rightLeg);
  return { group, leftLeg, rightLeg };
}

function makeBoat(look: WarmLook): Group {
  const group = new Group();
  const hull = mesh(facetedBox(0.38, 0.14, 1.55), look.material("wood", 0x8a4a2c));
  hull.position.y = 0.05;
  const inner = mesh(facetedBox(0.26, 0.05, 1.3), look.material("wood", 0xc4a06a));
  inner.position.y = 0.1;
  const prow = mesh(facetedCone(0.1, 0.42, 4), look.material("wood", 0x6a3820));
  prow.rotation.x = Math.PI * 0.5;
  prow.position.set(0, 0.1, 0.95);
  const stern = mesh(facetedBox(0.28, 0.16, 0.07), look.material("wood", 0x6a3820));
  stern.position.set(0, 0.12, -0.78);
  const canopy = mesh(facetedBox(0.34, 0.03, 0.46), look.material("cloth", 0xd8c48a));
  canopy.position.set(0, 0.32, -0.08);
  const pole = mesh(facetedCylinder(0.018, 0.018, 0.24, 5), look.material("wood", 0x4a3018));
  pole.position.set(0, 0.2, -0.08);
  group.add(hull, inner, prow, stern, canopy, pole);
  return group;
}

function makeBird(look: WarmLook): { mesh: Group; wingL: Group; wingR: Group } {
  const bird = new Group();
  const body = mesh(facetedCone(0.032, 0.13, 4), look.material("cloth", 0x3d3832));
  body.rotation.x = Math.PI * 0.5;
  const head = mesh(facetedIcosahedron(0.022, 0), look.material("cloth", 0x2a2622));
  head.position.set(0, 0.01, 0.072);
  const beak = mesh(facetedCone(0.008, 0.034, 4), look.material("cloth", 0xc4a05a));
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.006, 0.1);
  const tail = mesh(facetedBox(0.024, 0.008, 0.05), look.material("cloth", 0x4a433c));
  tail.position.set(0, 0.003, -0.08);

  const wingMat = look.material("cloth", 0x4f4840);
  const wingL = new Group();
  wingL.position.set(-0.018, 0.01, 0.008);
  const left = mesh(facetedBox(0.132, 0.008, 0.042), wingMat);
  left.position.set(-0.066, 0, 0);
  wingL.add(left);

  const wingR = new Group();
  wingR.position.set(0.018, 0.01, 0.008);
  const right = mesh(facetedBox(0.132, 0.008, 0.042), wingMat);
  right.position.set(0.066, 0, 0);
  wingR.add(right);

  bird.add(body, head, beak, tail, wingL, wingR);
  return { mesh: bird, wingL, wingR };
}

function makeLotus(look: WarmLook): Group {
  const group = new Group();
  const pad = mesh(facetedCylinder(0.19, 0.2, 0.03, 5), look.material("foliage", 0x3f7a3a));
  const bloom = new Group();
  for (let i = 0; i < 5; i += 1) {
    const petal = mesh(facetedCone(0.04, 0.11, 4), look.material("cloth", 0xe38aa8));
    petal.rotation.z = 0.55;
    petal.rotation.y = (i / 5) * Math.PI * 2;
    petal.position.set(Math.cos((i / 5) * Math.PI * 2) * 0.04, 0.05, Math.sin((i / 5) * Math.PI * 2) * 0.04);
    bloom.add(petal);
  }
  const heart = mesh(facetedIcosahedron(0.026, 0), look.material("glow", 0xf0c45a));
  heart.position.y = 0.05;
  bloom.add(heart);
  group.add(pad, bloom);
  return group;
}

export function createAmbient(look: WarmLook): AmbientLife {
  const root = new Group();
  root.name = "warm-ambient";
  look.scene.add(root);
  return { root, walkers: [], boats: [], birds: [], lotus: [], islands: [], pieces: [] };
}

function islandSpots(island: WarmIsland): PieceSpot[] {
  if (island.slots.length > 0) return island.slots;
  const spots: PieceSpot[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    spots.push({
      x: island.disc.x + Math.cos(a) * island.disc.radius * 0.45,
      y: 0.35,
      z: island.disc.z + Math.sin(a) * island.disc.radius * 0.45,
      yaw: a,
    });
  }
  return spots;
}

export function addIslandLife(
  life: AmbientLife,
  look: WarmLook,
  budget: LifeBudget,
  island: WarmIsland,
): void {
  life.islands.push(island);
  const index = life.islands.length - 1;
  const spots = islandSpots(island);
  const peopleWant = Math.min(
    budget.maxPeople - life.walkers.length,
    budget.peoplePerIsland,
  );
  for (let i = 0; i < peopleWant; i += 1) {
    const coat = COATS[(index * 3 + i) % COATS.length] ?? 0xc45a3a;
    const person = makePerson(look, coat);
    const start = spots[i % spots.length];
    if (start) person.group.position.set(start.x, start.y, start.z);
    life.root.add(person.group);
    life.walkers.push({
      group: person.group,
      leftLeg: person.leftLeg,
      rightLeg: person.rightLeg,
      island: index,
      spots,
      from: i % spots.length,
      to: (i + 1) % spots.length,
      t: hash2(index, i),
      wait: hash2(i, index) * 1.4,
      yaw: start?.yaw ?? 0,
      phase: hash2(i, 4) * 10,
    });
  }

  const lotusWant = Math.min(budget.maxLotus - life.lotus.length, budget.lotusPerIsland);
  for (let i = 0; i < lotusWant; i += 1) {
    const a = hash2(index + 2, i) * Math.PI * 2;
    const r = island.disc.radius * (1.08 + hash2(i, index) * 0.35);
    const lotus = makeLotus(look);
    const x = island.disc.x + Math.cos(a) * r;
    const z = island.disc.z + Math.sin(a) * r;
    lotus.position.set(x, 0.04, z);
    life.root.add(lotus);
    life.lotus.push({ group: lotus, x, z, seed: hash2(i, index + 9) });
  }

  while (life.boats.length < Math.min(budget.boats, life.islands.length)) {
    const seed = life.boats.length + 1;
    const boat: Boat = {
      group: makeBoat(look),
      x: island.disc.x + island.disc.radius + 2.4,
      z: island.disc.z,
      yaw: hash2(seed, 3) * Math.PI * 2,
      speed: 0.55 + hash2(seed, 5) * 0.25,
      radius: 3.6 + seed * 1.15,
      seed,
      wake: 0,
    };
    life.root.add(boat.group);
    life.boats.push(boat);
  }

  if (life.birds.length === 0) {
    for (let i = 0; i < budget.birds; i += 1) {
      const bird = makeBird(look);
      life.root.add(bird.mesh);
      life.birds.push({
        mesh: bird.mesh,
        wingL: bird.wingL,
        wingR: bird.wingR,
        radius: 4.2 + (i % 5) * 1.35,
        height: 6.6 + (i % 4) * 0.48,
        speed: 0.32 + (i % 3) * 0.07,
        phase: i * 0.7,
      });
    }
  }
}

export function addPieceLife(life: AmbientLife, piece: WarmPiece, spot: PieceSpot): void {
  life.pieces.push({ piece, spot });
}

function disposeObject(object: Object3D): void {
  object.traverse((child) => {
    const item = child as Mesh;
    if (item.isMesh) item.geometry.dispose();
  });
  object.removeFromParent();
}

export function updateAmbient(
  life: AmbientLife,
  look: WarmLook,
  time: number,
  dt: number,
  mood: MoodDials,
): void {
  const stormSlow = 1 - mood.storm * 0.45;
  for (const walker of life.walkers) {
    if (walker.wait > 0) {
      walker.wait -= dt;
      walker.leftLeg.rotation.x = 0;
      walker.rightLeg.rotation.x = 0;
      continue;
    }
    const from = walker.spots[walker.from];
    const to = walker.spots[walker.to];
    if (!from || !to) continue;
    walker.t += dt * 0.28 * stormSlow;
    walker.phase += dt * 9;
    if (walker.t >= 1) {
      walker.t = 0;
      walker.from = walker.to;
      walker.to = (walker.to + 1) % walker.spots.length;
      walker.wait = 0.6 + hash2(walker.from, walker.island) * 1.8;
    }
    const x = mix(from.x, to.x, walker.t);
    const y = mix(from.y, to.y, walker.t);
    const z = mix(from.z, to.z, walker.t);
    walker.group.position.set(x, y + Math.abs(Math.sin(walker.phase)) * 0.03, z);
    const want = Math.atan2(to.x - from.x, to.z - from.z);
    walker.yaw += wrapAngle(want - walker.yaw) * (1 - Math.exp(-dt * 4));
    walker.group.rotation.y = walker.yaw;
    walker.leftLeg.rotation.x = Math.sin(walker.phase) * 0.55;
    walker.rightLeg.rotation.x = Math.sin(walker.phase + Math.PI) * 0.55;
  }

  const cx = life.islands.reduce((sum, island) => sum + island.disc.x, 0) / Math.max(1, life.islands.length);
  const cz = life.islands.reduce((sum, island) => sum + island.disc.z, 0) / Math.max(1, life.islands.length);
  const outer = life.islands.reduce((reach, island) => {
    const span = Math.hypot(island.disc.x - cx, island.disc.z - cz) + island.disc.radius;
    return Math.max(reach, span);
  }, 5.4);

  for (const boat of life.boats) {
    boat.yaw += dt * boat.speed * 0.18 * stormSlow;
    const orbit = outer + boat.radius;
    boat.x = cx + Math.cos(boat.yaw) * orbit;
    boat.z = cz + Math.sin(boat.yaw) * orbit;
    const heading = boat.yaw + Math.PI * 0.5;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    const yF = look.waterHeight(boat.x + fx * 0.8, boat.z + fz * 0.8);
    const yB = look.waterHeight(boat.x - fx * 0.8, boat.z - fz * 0.8);
    const yL = look.waterHeight(boat.x - fz * 0.2, boat.z + fx * 0.2);
    const yR = look.waterHeight(boat.x + fz * 0.2, boat.z - fx * 0.2);
    const y = (yF + yB + yL + yR) * 0.25;
    boat.group.position.set(boat.x, y + 0.03, boat.z);
    boat.group.rotation.y = heading;
    boat.group.rotation.x = Math.atan2(yB - yF, 1.6);
    boat.group.rotation.z = Math.atan2(yL - yR, 0.4);
    boat.wake -= dt;
    if (boat.wake <= 0) {
      boat.wake = 0.45;
      look.ripple(boat.x - fx * 0.9, boat.z - fz * 0.9, 0.16);
    }
  }

  for (const bird of life.birds) {
    const angle = time * bird.speed + bird.phase;
    const orbit = outer + bird.radius;
    const x = cx + Math.cos(angle) * orbit;
    const z = cz + Math.sin(angle) * orbit * 0.86;
    const y = bird.height + Math.sin(angle * 2.1) * 0.45 - mood.storm * 0.8;
    bird.mesh.position.set(x, y, z);
    bird.mesh.rotation.y = angle + Math.PI * 0.5;
    const flap = Math.sin(time * 11 + bird.phase) * 0.62;
    bird.wingL.rotation.z = 0.18 + flap;
    bird.wingR.rotation.z = -0.18 - flap;
  }

  for (const lotus of life.lotus) {
    const y = look.waterHeight(lotus.x, lotus.z);
    lotus.group.position.set(
      lotus.x,
      y + 0.03 + Math.sin(time * 1.3 + lotus.seed * 8) * 0.015,
      lotus.z,
    );
    lotus.group.rotation.y = lotus.seed * 6 + Math.sin(time * 0.4 + lotus.seed) * 0.08;
  }
}

export function discsOf(life: AmbientLife): LandDisc[] {
  return life.islands.map((island) => island.disc);
}

export function spotsOf(life: AmbientLife): PieceSpot[] {
  if (life.pieces.length > 0) return life.pieces.map((entry) => entry.spot);
  return life.islands.flatMap((island) => islandSpots(island));
}

export function clearAmbient(life: AmbientLife): void {
  for (const walker of life.walkers) disposeObject(walker.group);
  for (const boat of life.boats) disposeObject(boat.group);
  for (const bird of life.birds) disposeObject(bird.mesh);
  for (const lotus of life.lotus) disposeObject(lotus.group);
  life.walkers.length = 0;
  life.boats.length = 0;
  life.birds.length = 0;
  life.lotus.length = 0;
  life.islands.length = 0;
  life.pieces.length = 0;
}

export function disposeAmbient(life: AmbientLife): void {
  clearAmbient(life);
  life.root.removeFromParent();
}

export function openWater(
  life: AmbientLife,
  fallbackX = 8.1,
  fallbackZ = 2.4,
): { x: number; z: number; yaw: number } {
  const discs = discsOf(life);
  if (discs.length === 0) return { x: fallbackX, z: fallbackZ, yaw: 0.55 };
  const cx = discs.reduce((sum, disc) => sum + disc.x, 0) / discs.length;
  const cz = discs.reduce((sum, disc) => sum + disc.z, 0) / discs.length;
  const outer = discs.reduce((reach, disc) => {
    return Math.max(reach, Math.hypot(disc.x - cx, disc.z - cz) + disc.radius);
  }, 5.4);
  let best = { x: fallbackX, z: fallbackZ, yaw: 0.55, score: -1 };
  for (let ring = 0; ring < 7; ring += 1) {
    const radius = outer + 1.8 + ring * 0.7;
    for (let i = 0; i < 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      const x = cx + Math.cos(a) * radius;
      const z = cz + Math.sin(a) * radius;
      const outward = Math.atan2(x - cx, z - cz);
      const tangent = outward + Math.PI * 0.5;
      for (const yaw of [tangent, tangent + Math.PI]) {
        if (!nagaPathClear(x, z, yaw, discs)) continue;
        let nearest = 99;
        for (const disc of discs) {
          nearest = Math.min(nearest, Math.hypot(x - disc.x, z - disc.z) - disc.radius);
        }
        if (nearest < 1.5 || nearest > 5.2) continue;
        const view = x * 0.12 + z * 0.08;
        const score = 10 - nearest + view - ring * 0.35;
        if (score > best.score) best = { x, z, yaw, score };
      }
    }
  }
  return { x: best.x, z: best.z, yaw: best.yaw };
}
