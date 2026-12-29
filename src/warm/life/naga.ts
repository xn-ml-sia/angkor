import { Group, Mesh, Quaternion, Vector3, type Material, type Object3D } from "three";
import type { WarmLook } from "../contract";
import { facetedBox, facetedCone, facetedCylinder, facetedIcosahedron } from "./geom";
import { clamp, mix, ramp, smooth } from "./math";

const BODY = 0x2f7a62;
const BELLY = 0xd8c48a;
const HOOD = 0xc9a24a;
const CREST = 0xe8d48a;
const UP = new Vector3(0, 1, 0);
const DIR = new Vector3();
const TURN = new Quaternion();

export interface NagaShow {
  group: Group;
  active: boolean;
  originX: number;
  originZ: number;
  yaw: number;
  age: number;
  rose: boolean;
  dove: boolean;
}

function mesh(geometry: ReturnType<typeof facetedBox>, material: Material): Mesh {
  const item = new Mesh(geometry, material);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}

function makeHead(look: WarmLook, scale: number): Group {
  const head = new Group();
  const skull = mesh(facetedIcosahedron(0.38 * scale, 0), look.material("stone", BODY));
  skull.scale.set(1.05, 0.85, 1.25);
  skull.position.set(0, 0.1 * scale, 0.18 * scale);
  head.add(skull);

  const snout = mesh(facetedCone(0.16 * scale, 0.48 * scale, 5), look.material("stone", BELLY));
  snout.rotation.x = Math.PI * 0.5;
  snout.position.set(0, 0.04 * scale, 0.58 * scale);
  head.add(snout);

  for (const side of [-1, 1]) {
    const eye = mesh(facetedIcosahedron(0.06 * scale, 0), look.material("glow", 0xf0d070));
    eye.position.set(side * 0.16 * scale, 0.18 * scale, 0.32 * scale);
    head.add(eye);
  }

  const hood = mesh(facetedBox(0.95 * scale, 1.15 * scale, 0.12 * scale), look.material("stone", HOOD));
  hood.position.set(0, 0.55 * scale, -0.12 * scale);
  hood.rotation.x = -0.18;
  head.add(hood);

  const crest = mesh(facetedCone(0.1 * scale, 0.48 * scale, 4), look.material("stone", CREST));
  crest.position.set(0, 1.15 * scale, -0.08 * scale);
  head.add(crest);
  return head;
}

export function createNagaShow(look: WarmLook, segments: number): NagaShow {
  const group = new Group();
  group.name = "warm-naga";
  group.visible = false;

  const bodyMat = look.material("stone", BODY);
  const bellyMat = look.material("stone", BELLY);
  for (let i = 0; i < segments; i += 1) {
    const t = i / Math.max(1, segments - 1);
    const radius = mix(0.78, 0.28, t);
    const segment = new Group();
    segment.name = `naga-seg-${i}`;
    const core = mesh(
      facetedCylinder(radius * 0.92, radius, 1.05, 6),
      i % 2 === 0 ? bodyMat : bellyMat,
    );
    segment.add(core);
    const ridge = mesh(facetedBox(radius * 0.28, 0.82, radius * 0.22), look.material("stone", CREST));
    ridge.position.z = radius * 0.72;
    segment.add(ridge);
    group.add(segment);
  }

  const crown = new Group();
  crown.name = "naga-crown";
  const necks = 5;
  for (let i = 0; i < necks; i += 1) {
    const u = i / (necks - 1);
    const angle = (u - 0.5) * 1.35;
    const head = makeHead(look, i === 2 ? 1.15 : 0.95);
    head.position.set(Math.sin(angle) * 1.55, 0.55 + Math.cos(angle) * 0.35, 0.2);
    head.rotation.y = angle;
    crown.add(head);
  }
  group.add(crown);
  look.scene.add(group);

  return {
    group,
    active: false,
    originX: 0,
    originZ: 8,
    yaw: 0.2,
    age: 0,
    rose: false,
    dove: false,
  };
}

export function startNaga(show: NagaShow, x: number, z: number, yaw: number): void {
  show.active = true;
  show.originX = x;
  show.originZ = z;
  show.yaw = yaw;
  show.age = 0;
  show.rose = false;
  show.dove = false;
  show.group.visible = true;
}

export function hideNaga(show: NagaShow): void {
  show.active = false;
  show.group.visible = false;
  show.age = 0;
  show.rose = false;
  show.dove = false;
}

export function updateNaga(show: NagaShow, dt: number): { rise: boolean; dive: boolean; x: number; z: number } {
  const result = { rise: false, dive: false, x: show.originX, z: show.originZ };
  if (!show.active) return result;
  show.age += dt;
  const t = show.age;
  const rise = ramp(t, 0.35, 2.4);
  const hold = 1 - ramp(t, 5.4, 7.1);
  const lift = rise * hold;
  const sway = Math.sin(t * 1.4) * 0.18 * lift;

  const segments = show.group.children.filter((child) => child.name.startsWith("naga-seg-"));
  const count = segments.length;
  const cos = Math.cos(show.yaw);
  const sin = Math.sin(show.yaw);

  for (let i = 0; i < count; i += 1) {
    const segment = segments[i];
    if (!segment) continue;
    const u = i / Math.max(1, count - 1);
    const lag = clamp(lift - u * 0.18);
    const along = (i - 1) * 0.92;
    const coil = Math.sin(u * 4.4 + t * 1.1) * 1.15 * lag;
    const localX = coil + sway;
    const localZ = along;
    const y = mix(-2.2, 5.8 - u * 4.8, lag) + Math.sin(t * 2.1 + u * 4) * 0.14 * lag;
    segment.position.set(
      show.originX + localX * cos + localZ * sin,
      y,
      show.originZ - localX * sin + localZ * cos,
    );
    const nextU = Math.min(1, (i + 1) / Math.max(1, count - 1));
    const nextLag = clamp(lift - nextU * 0.18);
    const nextAlong = i * 0.92;
    const nextCoil = Math.sin(nextU * 4.4 + t * 1.1) * 1.15 * nextLag;
    const dx = nextCoil - coil;
    const dy =
      mix(-2.2, 5.8 - nextU * 4.8, nextLag) - mix(-2.2, 5.8 - u * 4.8, lag);
    const dz = nextAlong - along;
    DIR.set(
      dx * cos + dz * sin,
      dy,
      -dx * sin + dz * cos,
    );
    if (DIR.lengthSq() < 1e-6) DIR.set(0, 1, 0);
    DIR.normalize();
    TURN.setFromUnitVectors(UP, DIR);
    segment.quaternion.copy(TURN);
    const scale = mix(0.15, 1, smooth(lag + 0.08));
    segment.scale.setScalar(scale);
    segment.visible = lag > 0.02;
  }

  const crown = show.group.getObjectByName("naga-crown");
  if (crown) {
    const headLag = lift;
    const along = -0.92;
    const y = mix(-1.4, 6.5, headLag) + Math.sin(t * 1.7) * 0.12 * headLag;
    crown.position.set(
      show.originX + sway * cos + along * sin,
      y,
      show.originZ - sway * sin + along * cos,
    );
    crown.rotation.y = show.yaw + Math.sin(t * 0.9) * 0.12 * headLag;
    crown.rotation.x = -0.18 * headLag;
    crown.scale.setScalar(mix(0.2, 1, smooth(headLag)));
    crown.visible = headLag > 0.04;
    result.x = crown.position.x;
    result.z = crown.position.z;
  }

  if (!show.rose && t >= 0.7) {
    show.rose = true;
    result.rise = true;
  }
  if (!show.dove && t >= 5.6) {
    show.dove = true;
    result.dive = true;
  }
  if (t > 7.4) hideNaga(show);
  return result;
}

export function disposeNaga(show: NagaShow): void {
  show.group.traverse((object: Object3D) => {
    const item = object as Mesh;
    if (item.isMesh) item.geometry.dispose();
  });
  show.group.removeFromParent();
}
