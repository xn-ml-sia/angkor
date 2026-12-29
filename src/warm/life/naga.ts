import { Group, Mesh, Quaternion, Vector3, type Material, type Object3D } from "three";
import type { LandDisc, WarmLook } from "../contract";
import { facetedBox, facetedCone, facetedCylinder, facetedIcosahedron } from "./geom";
import { mix, ramp, smooth } from "./math";

const BODY = 0x2a6e58;
const BELLY = 0xd4bc7a;
const HOOD = 0xc9a24a;
const CREST = 0xe6d08a;
const UP = new Vector3(0, 1, 0);
const DIR = new Vector3();
const TURN = new Quaternion();

const BODY_LENGTH = 8.2;
const BODY_PAD = 2.15;
const COIL = 1.05;

export interface NagaShow {
  group: Group;
  active: boolean;
  originX: number;
  originZ: number;
  yaw: number;
  age: number;
  rose: boolean;
  dove: boolean;
  discs: LandDisc[];
}

function mesh(geometry: ReturnType<typeof facetedBox>, material: Material): Mesh {
  const item = new Mesh(geometry, material);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}

function makeHead(look: WarmLook, scale: number): Group {
  const head = new Group();
  const skull = mesh(facetedIcosahedron(0.24 * scale, 0), look.material("stone", BODY));
  skull.scale.set(1.05, 0.82, 1.35);
  skull.position.set(0, 0.04 * scale, 0.16 * scale);
  head.add(skull);

  const snout = mesh(facetedCone(0.1 * scale, 0.34 * scale, 5), look.material("stone", BELLY));
  snout.rotation.x = Math.PI * 0.5;
  snout.position.set(0, 0.0, 0.42 * scale);
  head.add(snout);

  for (const side of [-1, 1]) {
    const eye = mesh(facetedIcosahedron(0.038 * scale, 0), look.material("glow", 0xf0d070));
    eye.position.set(side * 0.11 * scale, 0.1 * scale, 0.22 * scale);
    head.add(eye);
  }

  const hood = mesh(facetedBox(0.3 * scale, 0.58 * scale, 0.05 * scale), look.material("stone", HOOD));
  hood.position.set(0, 0.26 * scale, -0.2 * scale);
  hood.rotation.x = -0.18;
  head.add(hood);

  const crest = mesh(facetedCone(0.038 * scale, 0.18 * scale, 4), look.material("stone", CREST));
  crest.position.set(0, 0.54 * scale, -0.18 * scale);
  head.add(crest);
  return head;
}

function makeCrown(look: WarmLook): Group {
  const crown = new Group();
  crown.name = "naga-crown";

  const collar = mesh(facetedCylinder(0.4, 0.48, 0.72, 6), look.material("stone", BODY));
  collar.position.set(0, -0.18, -0.08);
  crown.add(collar);

  const necks = 5;
  for (let i = 0; i < necks; i += 1) {
    const u = i / (necks - 1);
    const angle = (u - 0.5) * 2.05;
    const neck = mesh(facetedCylinder(0.1, 0.14, 0.5, 5), look.material("stone", BODY));
    neck.position.set(Math.sin(angle) * 0.34, 0.14, 0.08);
    neck.rotation.z = -angle * 0.62;
    crown.add(neck);

    const head = makeHead(look, i === 2 ? 1.08 : 0.92);
    head.position.set(Math.sin(angle) * 1.02, 0.36 + Math.cos(angle) * 0.2, 0.16);
    head.rotation.y = angle * 1.12;
    head.rotation.z = -angle * 0.18;
    crown.add(head);
  }
  return crown;
}

export function createNagaShow(look: WarmLook, segments: number): NagaShow {
  const group = new Group();
  group.name = "warm-naga";
  group.visible = false;

  const bodyMat = look.material("stone", BODY);
  const bellyMat = look.material("stone", BELLY);
  for (let i = 0; i < segments; i += 1) {
    const t = i / Math.max(1, segments - 1);
    const radius = mix(0.46, 0.18, t);
    const segment = new Group();
    segment.name = `naga-seg-${i}`;
    const core = mesh(
      facetedCylinder(radius * 0.92, radius, 0.74, 6),
      i % 2 === 0 ? bodyMat : bellyMat,
    );
    segment.add(core);
    const ridge = mesh(facetedBox(radius * 0.2, 0.52, radius * 0.14), look.material("stone", CREST));
    ridge.position.z = radius * 0.82;
    segment.add(ridge);
    group.add(segment);
  }

  group.add(makeCrown(look));
  look.scene.add(group);

  return {
    group,
    active: false,
    originX: 0,
    originZ: 12,
    yaw: 0,
    age: 0,
    rose: false,
    dove: false,
    discs: [],
  };
}

export function startNaga(
  show: NagaShow,
  x: number,
  z: number,
  yaw: number,
  discs: LandDisc[] = [],
): void {
  show.active = true;
  show.originX = x;
  show.originZ = z;
  show.yaw = yaw;
  show.age = 0;
  show.rose = false;
  show.dove = false;
  show.discs = discs;
  show.group.visible = true;
}

export function hideNaga(show: NagaShow): void {
  show.active = false;
  show.group.visible = false;
  show.age = 0;
  show.rose = false;
  show.dove = false;
}

function bodyPoint(
  show: NagaShow,
  u: number,
  lift: number,
  time: number,
): { x: number; y: number; z: number } {
  const sway = Math.sin(time * 1.15) * 0.12 * lift;
  const coil = Math.sin(u * Math.PI * 1.55 + time * 0.7) * COIL * lift;
  const along = u * BODY_LENGTH;
  const localX = coil + sway;
  const localZ = along;
  const arch = Math.pow(1 - u, 1.05);
  const y =
    mix(-2.2, 5.35, lift) * arch -
    u * 0.35 +
    Math.sin(u * Math.PI * 1.8) * 0.72 * lift +
    Math.sin(time * 1.7 + u * 4.6) * 0.08 * lift;
  const cos = Math.cos(show.yaw);
  const sin = Math.sin(show.yaw);
  return {
    x: show.originX + localX * cos + localZ * sin,
    y,
    z: show.originZ - localX * sin + localZ * cos,
  };
}

export function updateNaga(
  show: NagaShow,
  dt: number,
): { rise: boolean; dive: boolean; x: number; z: number } {
  const result = { rise: false, dive: false, x: show.originX, z: show.originZ };
  if (!show.active) return result;
  show.age += dt;
  const t = show.age;
  const rise = ramp(t, 0.3, 2.3);
  const hold = 1 - ramp(t, 5.3, 7.0);
  const lift = rise * hold;

  const segments = show.group.children.filter((child) => child.name.startsWith("naga-seg-"));
  const count = segments.length;

  for (let i = 0; i < count; i += 1) {
    const segment = segments[i];
    if (!segment) continue;
    const u = (i + 0.55) / Math.max(1, count);
    const point = bodyPoint(show, u, lift, t);
    const next = bodyPoint(show, Math.min(1, u + 0.05), lift, t);
    segment.position.set(point.x, point.y, point.z);
    DIR.set(next.x - point.x, next.y - point.y, next.z - point.z);
    if (DIR.lengthSq() < 1e-6) DIR.set(0, 1, 0);
    DIR.normalize();
    TURN.setFromUnitVectors(UP, DIR);
    segment.quaternion.copy(TURN);
    const appear = smooth(lift * 1.2 - u * 0.28);
    segment.scale.setScalar(mix(0.22, 1, appear));
    segment.visible = appear > 0.05 && point.y > -2.05;
  }

  const crown = show.group.getObjectByName("naga-crown");
  if (crown) {
    const head = bodyPoint(show, 0.01, lift, t);
    const neck = bodyPoint(show, 0.08, lift, t);
    crown.position.set(head.x, head.y - 0.02, head.z);
    crown.rotation.y = Math.atan2(head.x - neck.x, head.z - neck.z);
    crown.rotation.x = -0.08 * lift;
    crown.scale.setScalar(mix(0.28, 1, smooth(lift)));
    crown.visible = lift > 0.06;
    result.x = crown.position.x;
    result.z = crown.position.z;
  }

  if (!show.rose && t >= 0.7) {
    show.rose = true;
    result.rise = true;
  }
  if (!show.dove && t >= 5.5) {
    show.dove = true;
    result.dive = true;
  }
  if (t > 7.3) hideNaga(show);
  return result;
}

export function nagaPathClear(
  x: number,
  z: number,
  yaw: number,
  discs: LandDisc[],
): boolean {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  for (let i = 0; i <= 12; i += 1) {
    const u = i / 12;
    const along = u * BODY_LENGTH;
    const coil = Math.sin(u * Math.PI * 1.55) * COIL;
    for (const side of [-1, 0, 1]) {
      const localX = coil + side * 0.42;
      const px = x + localX * cos + along * sin;
      const pz = z - localX * sin + along * cos;
      for (const disc of discs) {
        if (Math.hypot(px - disc.x, pz - disc.z) < disc.radius + BODY_PAD) return false;
      }
    }
  }
  return true;
}

export function disposeNaga(show: NagaShow): void {
  show.group.traverse((object: Object3D) => {
    const item = object as Mesh;
    if (item.isMesh) item.geometry.dispose();
  });
  show.group.removeFromParent();
}
