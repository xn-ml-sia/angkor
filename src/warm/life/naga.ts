import {
  ExtrudeGeometry,
  Group,
  Mesh,
  Quaternion,
  Shape,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
} from "three";
import type { LandDisc, WarmLook } from "../contract";
import { facetGeometry, facetedBox, facetedCone, facetedCylinder, facetedIcosahedron } from "./geom";
import { mix, ramp, smooth } from "./math";

const BODY = 0x2a6e58;
const BELLY = 0xd4bc7a;
const HOOD = 0xc9a24a;
const UP = new Vector3(0, 1, 0);
const DIR = new Vector3();
const TURN = new Quaternion();
const NEXT = new Vector3();

/** Diorama units. A house piece is about 2.4 tall; the naga stays about 5.5 tall. */
export const BODY_LENGTH = 7.6;
export const BODY_PAD = 1.55;
export const COIL = 1.2;
export const BODY_RADIUS = 0.86;
const TAIL_RADIUS = 0.38;
const HEAD_LIFT = 3.22;
const TAIL_DEPTH = 3.15;
const SEGMENT_LENGTH = 1.62;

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
  camera: PerspectiveCamera;
  waterHeight: (x: number, z: number) => number;
}

function mesh(geometry: ReturnType<typeof facetedBox>, material: Material): Mesh {
  const item = new Mesh(geometry, material);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}

function makeHead(look: WarmLook, scale: number): Group {
  const head = new Group();
  const skull = mesh(facetedIcosahedron(0.28 * scale, 0), look.material("stone", BODY));
  skull.scale.set(1.05, 0.88, 1.32);
  skull.position.set(0, 0.02 * scale, 0.1 * scale);
  head.add(skull);

  const snout = mesh(facetedCone(0.11 * scale, 0.38 * scale, 5), look.material("stone", BELLY));
  snout.rotation.x = Math.PI * 0.5;
  snout.position.set(0, -0.02 * scale, 0.42 * scale);
  head.add(snout);

  for (const side of [-1, 1]) {
    const eye = mesh(facetedIcosahedron(0.042 * scale, 0), look.material("glow", 0xf0d070));
    eye.position.set(side * 0.12 * scale, 0.09 * scale, 0.2 * scale);
    head.add(eye);
  }
  return head;
}

function hoodFanGeometry(): ExtrudeGeometry {
  const shape = new Shape();
  const half = 1.92;
  shape.moveTo(0, -0.18);
  shape.lineTo(-0.42, 0.04);
  shape.lineTo(-half * 0.82, 0.55);
  const lobes = 5;
  for (let i = 0; i < lobes; i += 1) {
    const left = -1 + (i / lobes) * 2;
    const mid = -1 + ((i + 0.5) / lobes) * 2;
    const right = -1 + ((i + 1) / lobes) * 2;
    const valley = 1.42 - Math.abs(left) * 0.18;
    const peak = 2.38 - Math.abs(mid) * 0.34;
    shape.lineTo(left * half, i === 0 ? 0.95 : valley);
    shape.lineTo(mid * half, peak);
    if (i === lobes - 1) shape.lineTo(right * half, 0.95);
  }
  shape.lineTo(half * 0.82, 0.55);
  shape.lineTo(0.42, 0.04);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.translate(0, 0, -0.09);
  facetGeometry(geometry);
  return geometry;
}

function addCurvedNeck(
  look: WarmLook,
  parent: Group,
  x1: number,
  y1: number,
  z1: number,
  bow: number,
): void {
  const parts = 5;
  const x0 = x1 * 0.12;
  const y0 = 0.02;
  const z0 = 0.02;
  const cx = x1 * 1.28;
  const cy = y1 * 0.18;
  const cz = 0.08 + bow;
  for (let i = 0; i < parts; i += 1) {
    const t0 = i / parts;
    const t1 = (i + 1) / parts;
    const sample = (t: number): Vector3 => {
      const o = 1 - t;
      return new Vector3(
        o * o * x0 + 2 * o * t * cx + t * t * x1,
        o * o * y0 + 2 * o * t * cy + t * t * y1,
        o * o * z0 + 2 * o * t * cz + t * t * z1,
      );
    };
    const a = sample(t0);
    const b = sample(t1);
    const piece = mesh(
      facetedCylinder(0.1, 0.13, a.distanceTo(b) + 0.05, 5),
      look.material("stone", BODY),
    );
    piece.position.copy(a).add(b).multiplyScalar(0.5);
    DIR.copy(b).sub(a).normalize();
    TURN.setFromUnitVectors(UP, DIR);
    piece.quaternion.copy(TURN);
    parent.add(piece);
  }
}

function makeCrown(look: WarmLook): Group {
  const crown = new Group();
  crown.name = "naga-crown";
  crown.rotation.order = "YXZ";

  const collar = mesh(facetedCylinder(0.62, 0.86, 0.78, 6), look.material("stone", BODY));
  collar.position.set(0, -0.28, -0.06);
  crown.add(collar);

  const fan = mesh(hoodFanGeometry(), look.material("stone", HOOD));
  fan.position.set(0, 0.08, -0.28);
  crown.add(fan);

  const necks = 5;
  for (let i = 0; i < necks; i += 1) {
    const u = i / (necks - 1);
    const angle = (u - 0.5) * 1.72;
    const hx = Math.sin(angle) * 1.48;
    const hy = 1.18 + Math.cos(angle) * 0.28;
    const hz = 0.42;
    addCurvedNeck(look, crown, hx, hy - 0.08, hz - 0.04, 0.72);

    const head = makeHead(look, i === 2 ? 0.98 : 0.84);
    head.position.set(hx, hy, hz);
    head.rotation.y = angle * 0.42;
    crown.add(head);
  }
  return crown;
}

export function createNagaShow(look: WarmLook, segments: number): NagaShow {
  const group = new Group();
  group.name = "warm-naga";
  group.visible = false;

  const bodyMat = look.material("stone", BODY);
  const bandMat = look.material("stone", BELLY);
  for (let i = 0; i < segments; i += 1) {
    const t = i / Math.max(1, segments - 1);
    const radius = mix(BODY_RADIUS, TAIL_RADIUS, t);
    const segment = new Group();
    segment.name = `naga-seg-${i}`;
    segment.userData.radius = radius;
    const core = mesh(facetedCylinder(radius * 0.94, radius, SEGMENT_LENGTH, 8), bodyMat);
    segment.add(core);
    if (i % 2 === 1) {
      const band = mesh(
        facetedCylinder(radius * 1.02, radius * 1.02, 0.16, 8),
        bandMat,
      );
      segment.add(band);
    }
    group.add(segment);
  }

  group.add(makeCrown(look));
  look.scene.add(group);

  return {
    group,
    active: false,
    originX: 0,
    originZ: 10,
    yaw: 0,
    age: 0,
    rose: false,
    dove: false,
    discs: [],
    camera: look.camera,
    waterHeight: look.waterHeight,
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

function coilAt(u: number, time: number, lift: number): number {
  return (
    Math.sin(u * Math.PI * 2.15 + time * 0.7) * COIL * lift +
    Math.sin(u * Math.PI * 1.05) * 0.48 * lift
  );
}

function bodyPoint(
  show: NagaShow,
  u: number,
  lift: number,
  time: number,
): { x: number; y: number; z: number } {
  const sway = Math.sin(time * 1.05) * 0.12 * lift;
  const localX = coilAt(u, time, lift) + sway;
  const localZ = u * BODY_LENGTH;
  const head = mix(0.18, HEAD_LIFT, lift);
  const arch = Math.pow(1 - Math.min(u, 0.68) / 0.68, 1.22);
  const plunge = smooth((u - 0.62) / 0.32) * (TAIL_DEPTH + 1.15);
  const y =
    head * arch -
    plunge +
    Math.sin(u * Math.PI * 2) * 0.18 * lift * (1 - smooth((u - 0.5) / 0.2)) +
    Math.sin(time * 1.4 + u * 3.2) * 0.035 * lift;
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
    const u0 = i / Math.max(1, count);
    const u1 = (i + 1) / Math.max(1, count);
    const point = bodyPoint(show, u0, lift, t);
    const next = bodyPoint(show, u1, lift, t);
    segment.position.set(
      (point.x + next.x) * 0.5,
      (point.y + next.y) * 0.5,
      (point.z + next.z) * 0.5,
    );
    DIR.set(next.x - point.x, next.y - point.y, next.z - point.z);
    const span = DIR.length();
    if (span < 1e-6) DIR.set(0, -1, 0);
    else DIR.multiplyScalar(1 / span);
    TURN.setFromUnitVectors(UP, DIR);
    segment.quaternion.copy(TURN);
    const appear = smooth(lift * 1.22 - u0 * 0.16);
    segment.scale.setScalar(mix(0.4, 1, appear));
    const core = segment.children[0];
    if (core) core.scale.y = Math.max(0.35, (span + 0.16) / SEGMENT_LENGTH);
    const radius = typeof segment.userData.radius === "number" ? segment.userData.radius : BODY_RADIUS;
    const water = show.waterHeight(segment.position.x, segment.position.z);
    const top = Math.max(point.y, next.y) + radius;
    segment.visible = appear > 0.04 && top > water - 1.8;
  }

  const crown = show.group.getObjectByName("naga-crown");
  if (crown) {
    const head = bodyPoint(show, 0.0, lift, t);
    crown.position.set(head.x, head.y + 0.18, head.z);
    NEXT.set(show.camera.position.x - head.x, 0, show.camera.position.z - head.z);
    crown.rotation.y = Math.atan2(NEXT.x, NEXT.z);
    crown.rotation.x = -0.08;
    crown.scale.setScalar(mix(0.35, 1, smooth(lift)));
    crown.visible = lift > 0.08;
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
  for (let i = 0; i <= 14; i += 1) {
    const u = i / 14;
    const along = u * BODY_LENGTH;
    const coil = Math.abs(Math.sin(u * Math.PI * 2.15)) * COIL + Math.abs(Math.sin(u * Math.PI * 1.05)) * 0.48;
    for (const side of [-1, 0, 1]) {
      const localX = coil * side;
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
