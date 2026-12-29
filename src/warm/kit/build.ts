import { Box3, Group, Mesh, type Material, type Object3D } from "three";
import type { MoodDials, PieceFamily, WarmLook, WarmPiece } from "../contract";
import { flameAntefixGeometry } from "../../kit/geometry";
import {
  add,
  applyGrow,
  ball,
  box,
  capRedented,
  cone,
  cyl,
  disposeObject,
  dodec,
  growBit,
  ico,
  lathe,
  loftRedented,
  paint,
  type GrowBit,
} from "./mesh";
import { PAL } from "./palette";
import { hash, rng } from "./rng";

export interface Built {
  group: Group;
  bits: GrowBit[];
  radius: number;
  height: number;
  glow: number;
  sway: Object3D[];
  family: PieceFamily;
  name: string;
}

export interface Mats {
  stone: (color: number) => Material;
  land: (color: number) => Material;
  foliage: (color: number) => Material;
  wood: (color: number) => Material;
  cloth: (color: number) => Material;
  glow: (color: number) => Material;
}

export function matsOf(look: WarmLook): Mats {
  return {
    stone: (color) => look.material("stone", color),
    land: (color) => look.material("land", color),
    foliage: (color) => look.material("foliage", color),
    wood: (color) => look.material("wood", color),
    cloth: (color) => look.material("cloth", color),
    glow: (color) => look.material("glow", color),
  };
}

function part(name: string): Group {
  const group = new Group();
  group.name = name;
  return group;
}

export function finish(
  family: PieceFamily,
  name: string,
  radius: number,
  height: number,
  glow: number,
  layers: Array<{ node: Group; delay: number; mode?: GrowBit["mode"] }>,
  sway: Object3D[] = [],
): Built {
  const group = new Group();
  group.name = name;
  const bits: GrowBit[] = [];
  for (const layer of layers) {
    group.add(layer.node);
    bits.push(growBit(layer.node, layer.delay, layer.mode ?? "rise"));
  }
  return { group, bits, radius, height, glow, sway, family, name };
}

export function recenter(group: Group): void {
  const box3 = new Box3().setFromObject(group);
  if (!Number.isFinite(box3.min.x)) return;
  const cx = (box3.min.x + box3.max.x) * 0.5;
  const cz = (box3.min.z + box3.max.z) * 0.5;
  const minY = box3.min.y;
  for (const child of group.children) {
    child.position.x -= cx;
    child.position.z -= cz;
    child.position.y -= minY;
  }
}

export function wrapImported(source: Object3D, scale: number): Group {
  const inner = new Group();
  inner.add(source);
  inner.scale.setScalar(scale);
  recenter(inner);
  const group = new Group();
  group.add(inner);
  return group;
}

export function paintClone(geometry: Mesh["geometry"], material: Material): Mesh {
  const mesh = new Mesh(geometry.clone(), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildPrasat(mats: Mats, seed: number, twin: boolean): Built {
  const roll = rng(hash(seed, 11, twin ? 2 : 1));
  const stone = mats.stone(PAL.ashlar);
  const carved = mats.stone(PAL.carved);
  const roof = mats.stone(PAL.roof);
  const dark = mats.stone(PAL.dark);
  const relief = mats.stone(PAL.relief);

  const makeTower = (scale: number, x: number, z: number): Group => {
    const tower = part("prasat-tower");
    const base = 0.42 * scale;
    const height = 2.35 * scale;
    const bodyH = height * 0.7;
    const rings: Array<{ half: number; y: number; indent?: number }> = [
      { half: base * 1.18, y: 0 },
      { half: base * 1.18, y: bodyH * 0.08 },
    ];
    const tiers = 4;
    for (let tier = 0; tier < tiers; tier += 1) {
      const t0 = tier / tiers;
      const t1 = (tier + 0.62) / tiers;
      const t2 = (tier + 1) / tiers;
      const half0 = base * (1 - t0 * 0.4);
      const half1 = base * (1 - t1 * 0.46);
      rings.push(
        { half: half0, y: bodyH * (0.08 + t0 * 0.92) },
        { half: half1, y: bodyH * (0.08 + t1 * 0.92) },
        { half: half1 * 1.12, y: bodyH * (0.08 + t1 * 0.92) + 0.04, indent: half1 * 0.28 },
        { half: half1 * 0.9, y: bodyH * (0.08 + t2 * 0.92) },
      );
    }
    add(
      tower,
      paint(loftRedented(rings), stone),
      paint(capRedented(base * 1.18, 0.01, false), dark),
    );
    const finial = part("prasat-finial");
    add(
      finial,
      lathe(roof, [
        [base * 0.42, 0],
        [base * 0.5, 0.12 * scale],
        [base * 0.34, 0.38 * scale],
        [base * 0.16, 0.62 * scale],
        [0.02, 0.78 * scale],
      ], 6, 0, bodyH, 0),
    );
    for (const [cx, cz] of [
      [base * 0.72, base * 0.72],
      [base * 0.72, -base * 0.72],
      [-base * 0.72, base * 0.72],
      [-base * 0.72, -base * 0.72],
    ] as const) {
      const antefix = paint(flameAntefixGeometry(0.22 * scale, 0.08 * scale), relief, cx, bodyH * 0.92, cz);
      antefix.rotation.y = Math.atan2(cx, cz);
      tower.add(antefix);
    }
    tower.add(finial);
    tower.position.set(x, 0, z);
    tower.userData.finial = finial;
    return tower;
  };

  const base = part("prasat-base");
  add(base, box(dark, twin ? 1.7 : 1.15, 0.12, twin ? 1.15 : 1.15, 0, 0, 0));
  const body = part("prasat-body");
  const crown = part("prasat-crown");
  if (twin) {
    const a = makeTower(0.92 + roll() * 0.08, -0.38, 0.04);
    const b = makeTower(0.78 + roll() * 0.1, 0.4, -0.06);
    body.add(a, b);
    crown.add(a.userData.finial as Group, b.userData.finial as Group);
  } else {
    const tower = makeTower(1.08 + roll() * 0.12, 0, 0);
    body.add(tower);
    crown.add(tower.userData.finial as Group);
  }
  add(body, box(carved, twin ? 1.45 : 0.95, 0.08, twin ? 0.95 : 0.95, 0, 0.12, 0));
  return finish("stone", twin ? "twin-prasat" : "prasat", twin ? 1.05 : 0.7, twin ? 2.5 : 2.55, 0, [
    { node: base, delay: 0, mode: "rise" },
    { node: body, delay: 0.16, mode: "rise" },
    { node: crown, delay: 0.48, mode: "pop" },
  ]);
}

export function buildTree(mats: Mats, seed: number, autumn: boolean, twin: boolean): Built {
  const roll = rng(hash(seed, 19, autumn ? 3 : 1));
  const trunkMat = mats.wood(PAL.trunk);
  const leaf = mats.foliage(autumn ? (seed % 2 === 0 ? PAL.autumn : PAL.autumnRed) : seed % 3 === 0 ? PAL.leafBlue : PAL.leaf);
  const leaf2 = mats.foliage(autumn ? PAL.autumnGold : seed % 2 === 0 ? PAL.leafLite : PAL.leafGold);
  const roots = part("tree-roots");
  const trunk = part("tree-trunk");
  const canopy = part("tree-canopy");
  const plant = (x: number, z: number, s: number) => {
    add(roots, cyl(trunkMat, 0.1 * s, 0.16 * s, 0.12, 5, x, 0, z));
    add(trunk, cyl(trunkMat, 0.07 * s, 0.12 * s, 1.15 * s, 5, x, 0.1, z));
    add(
      canopy,
      ico(leaf, 0.48 * s, x, 1.35 * s, z),
      dodec(leaf2, 0.34 * s, x + 0.22 * s, 1.22 * s, z - 0.12 * s),
    );
  };
  plant(0, 0, 1 + roll() * 0.15);
  if (twin) plant(0.55, -0.2, 0.78);
  return finish("living", twin ? "twin-canopy" : autumn ? "autumn-tree" : "jungle-tree", twin ? 1.05 : 0.7, twin ? 1.9 : 1.85, 0, [
    { node: roots, delay: 0, mode: "rise" },
    { node: trunk, delay: 0.12, mode: "rise" },
    { node: canopy, delay: 0.4, mode: "pop" },
  ], [canopy]);
}

export function buildPalm(mats: Mats, seed: number, tall: boolean, twin: boolean): Built {
  const roll = rng(hash(seed, 23, tall ? 4 : 2));
  const trunkMat = mats.wood(PAL.trunk);
  const frond = mats.foliage(seed % 2 === 0 ? PAL.leafLite : PAL.leafGold);
  const fruit = mats.foliage(PAL.autumnGold);
  const roots = part("palm-roots");
  const trunk = part("palm-trunk");
  const crown = part("palm-crown");
  const plant = (x: number, z: number, s: number) => {
    const h = (tall ? 3.15 : 2.55) * s;
    add(roots, cyl(trunkMat, 0.09 * s, 0.14 * s, 0.12, 5, x, 0, z));
    add(trunk, cyl(trunkMat, 0.055 * s, 0.1 * s, h, 5, x, 0.1, z));
    for (let i = 0; i < 7; i += 1) {
      const blade = cone(frond, 0.16 * s, 1.15 * s, 4);
      blade.position.set(x, 0.1 + h, z);
      blade.rotation.z = Math.PI * 0.48;
      blade.rotation.y = (i / 7) * Math.PI * 2 + roll() * 0.2;
      crown.add(blade);
    }
    add(crown, ball(fruit, 0.08 * s, x, 0.12 + h, z));
  };
  plant(0, 0, 1);
  if (twin) plant(0.48, 0.18, 0.82);
  return finish("living", twin ? "twin-palms" : tall ? "tall-palm" : "sugar-palm", twin ? 0.95 : 0.7, tall ? 3.1 : 2.55, 0, [
    { node: roots, delay: 0, mode: "rise" },
    { node: trunk, delay: 0.1, mode: "rise" },
    { node: crown, delay: 0.42, mode: "unfurl" },
  ], [crown]);
}

export function buildLotus(mats: Mats, seed: number, cluster: boolean, lily: boolean): Built {
  const roll = rng(hash(seed, 29, cluster ? 5 : 1));
  const pad = mats.foliage(PAL.pad);
  const petal = mats.foliage(lily ? PAL.petalLite : PAL.petal);
  const pads = part("lotus-pads");
  const blooms = part("lotus-blooms");
  const count = cluster ? 3 : 1;
  for (let i = 0; i < count; i += 1) {
    const x = (i - (count - 1) / 2) * 0.38;
    const z = (roll() - 0.5) * 0.2;
    add(pads, cyl(pad, 0.28, 0.3, 0.04, 5, x, 0, z));
    if (!lily || i === 0) {
      for (let p = 0; p < 5; p += 1) {
        const petalMesh = cone(petal, 0.07, 0.22, 4);
        petalMesh.position.set(x, 0.06, z);
        petalMesh.rotation.z = 0.7;
        petalMesh.rotation.y = (p / 5) * Math.PI * 2;
        blooms.add(petalMesh);
      }
    }
  }
  return finish(lily ? "water" : "living", lily ? "water-lily" : cluster ? "lotus-cluster" : "lotus-bloom", cluster ? 0.7 : 0.38, 0.32, 0, [
    { node: pads, delay: 0, mode: "unfurl" },
    { node: blooms, delay: 0.35, mode: "pop" },
  ]);
}

export function buildHouse(mats: Mats, seed: number, kind: "hut" | "house" | "tower" | "store" | "shrine"): Built {
  const roll = rng(hash(seed, 31, kind.length));
  const wood = mats.wood(PAL.wood);
  const dark = mats.wood(PAL.woodDark);
  const thatch = mats.wood(seed % 3 === 0 ? PAL.roofOchre : seed % 3 === 1 ? PAL.thatch : PAL.roof);
  const cloth = mats.cloth(PAL.clothGold);
  const stilts = part("house-stilts");
  const body = part("house-body");
  const roof = part("house-roof");
  const w = kind === "house" ? 1.15 : kind === "store" ? 0.95 : 0.82;
  const d = kind === "house" ? 0.85 : 0.7;
  const stiltH = kind === "store" ? 0.32 : 0.72;
  const wallH = kind === "tower" ? 1.15 : 0.62;
  for (const [x, z] of [
    [-w * 0.38, -d * 0.38],
    [w * 0.38, -d * 0.38],
    [-w * 0.38, d * 0.38],
    [w * 0.38, d * 0.38],
  ] as const) {
    add(stilts, cyl(dark, 0.05, 0.06, stiltH, 5, x, 0, z));
  }
  add(
    body,
    box(wood, w, wallH, d, 0, stiltH, 0),
    box(dark, w * 0.22, wallH * 0.55, 0.04, 0, stiltH + 0.04, d * 0.5),
  );
  if (kind === "house") add(body, box(cloth, w * 0.7, 0.08, 0.18, 0, stiltH + wallH * 0.7, d * 0.52));
  const roofH = kind === "tower" ? 0.7 : 0.42;
  add(
    roof,
    cone(thatch, Math.max(w, d) * 0.72, roofH, 4, 0, stiltH + wallH, 0),
    box(dark, 0.08, 0.18, 0.08, 0, stiltH + wallH + roofH - 0.04, 0),
  );
  roof.rotation.y = Math.PI * 0.25 + roll() * 0.05;
  const name =
    kind === "hut" ? "stilt-hut" : kind === "house" ? "stilt-house" : kind === "tower" ? "stilt-tower" : kind === "store" ? "storehouse" : "timber-shrine";
  return finish("wood", name, Math.max(w, d) * 0.7, stiltH + wallH + roofH, kind === "house" ? 0.4 : 0, [
    { node: stilts, delay: 0, mode: "rise" },
    { node: body, delay: 0.18, mode: "rise" },
    { node: roof, delay: 0.42, mode: "pop" },
  ]);
}

export function buildLantern(mats: Mats, _seed: number, kind: "post" | "hang" | "paper" | "stop" | "digit", digit = 1): Built {
  const wood = mats.wood(PAL.woodDark);
  const glow = mats.glow(kind === "paper" ? PAL.glowHot : PAL.glow);
  const cloth = mats.cloth(PAL.cloth);
  const post = part("lamp-post");
  const light = part("lamp-light");
  if (kind === "digit") {
    const n = Math.max(1, digit + 1);
    for (let i = 0; i < n; i += 1) {
      const x = (i - (n - 1) / 2) * 0.22;
      add(post, cyl(wood, 0.025, 0.03, 0.42, 5, x, 0, 0));
      add(light, ball(glow, 0.09, x, 0.5, 0));
    }
    return finish("lamp", "digit-lanterns", 0.2 + n * 0.1, 0.62, 1.4, [
      { node: post, delay: 0, mode: "rise" },
      { node: light, delay: 0.4, mode: "pop" },
    ], [light]);
  }
  if (kind === "stop") {
    add(post, cyl(wood, 0.03, 0.04, 0.28, 5));
    add(light, ball(glow, 0.08, 0, 0.34, 0));
    return finish("lamp", "stop-lamp", 0.16, 0.42, 1.8, [
      { node: post, delay: 0, mode: "rise" },
      { node: light, delay: 0.35, mode: "pop" },
    ]);
  }
  const h = kind === "hang" ? 1.35 : 1.05;
  add(post, cyl(wood, 0.035, 0.05, h, 5), box(wood, 0.28, 0.05, 0.05, 0.1, h - 0.05, 0));
  if (kind === "paper") {
    add(light, cyl(cloth, 0.12, 0.12, 0.22, 6, 0.18, h - 0.38, 0), ball(glow, 0.07, 0.18, h - 0.28, 0));
  } else {
    add(light, box(glow, 0.16, 0.2, 0.16, 0.18, h - 0.32, 0), cone(wood, 0.12, 0.1, 4, 0.18, h - 0.12, 0));
  }
  return finish("lamp", kind === "hang" ? "hanging-lantern" : kind === "paper" ? "paper-lantern" : "lantern-post", 0.32, h + 0.1, 1.6, [
    { node: post, delay: 0, mode: "rise" },
    { node: light, delay: 0.38, mode: "pop" },
  ], [light]);
}

export function buildBanner(mats: Mats, seed: number, kind: "banners" | "pole" | "cloth"): Built {
  const roll = rng(hash(seed, 37, kind.length));
  const wood = mats.wood(PAL.wood);
  const colors = [PAL.cloth, PAL.clothGold, PAL.clothTeal];
  const post = part("banner-post");
  const cloth = part("banner-cloth");
  const h = kind === "pole" ? 1.7 : 1.35;
  add(post, cyl(wood, 0.035, 0.045, h, 5), box(wood, 0.55, 0.04, 0.04, 0.22, h - 0.06, 0));
  const flags = kind === "banners" ? 3 : 1;
  for (let i = 0; i < flags; i += 1) {
    const mat = mats.cloth(colors[(i + Math.floor(roll() * 3)) % colors.length] ?? PAL.cloth);
    add(cloth, box(mat, 0.04, 0.42, 0.28, 0.18, h - 0.52 - i * 0.08, 0.02 + i * 0.02));
  }
  return finish("wood", kind === "pole" ? "cloth-pole" : kind === "cloth" ? "prayer-cloth" : "banners", 0.4, h, 0, [
    { node: post, delay: 0, mode: "rise" },
    { node: cloth, delay: 0.4, mode: "unfurl" },
  ], [cloth]);
}

export function measure(group: Group): { radius: number; height: number } {
  const box3 = new Box3().setFromObject(group);
  const radius = Math.max(Math.abs(box3.min.x), Math.abs(box3.max.x), Math.abs(box3.min.z), Math.abs(box3.max.z), 0.2);
  return { radius, height: Math.max(0.2, box3.max.y) };
}

export function pieceFromBuilt(built: Built, look: WarmLook, seed: number): WarmPiece {
  const rest = built.sway.map((node) => ({
    node,
    rx: node.rotation.x,
    ry: node.rotation.y,
    rz: node.rotation.z,
    y: node.position.y,
  }));
  const piece: WarmPiece = {
    object: built.group,
    family: built.family,
    name: built.name,
    radius: built.radius,
    height: built.height,
    glow: built.glow,
    grow(t: number) {
      applyGrow(built.bits, t, built.group);
    },
    update(time: number, _dt: number, mood: MoodDials) {
      const wind = 0.08 + mood.storm * 0.18 + mood.rain * 0.08;
      for (let i = 0; i < rest.length; i += 1) {
        const item = rest[i];
        if (!item) continue;
        const wave = Math.sin(time * (1.3 + (seed % 5) * 0.07) + i) * wind;
        item.node.rotation.z = item.rz + wave;
        item.node.rotation.x = item.rx + wave * 0.35;
        if (built.family === "lamp") {
          item.node.position.y = item.y + Math.sin(time * 2.1 + seed) * 0.015;
        }
      }
      if (built.family === "water") {
        const x = built.group.position.x;
        const z = built.group.position.z;
        built.group.position.y = look.waterHeight(x, z);
      }
    },
    dispose() {
      disposeObject(built.group);
    },
  };
  piece.grow(1);
  return piece;
}
