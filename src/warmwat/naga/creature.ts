import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  Vector3,
  type Material,
} from "three";
import type { WatQuality } from "../host";
import {
  facetedBox,
  facetedCone,
  facetedCylinder,
  facetedIcosahedron,
  facetGeometry,
  mix,
  stoneMaterial,
} from "./geom";

const BODY = 0x1a6b54;
const BELLY = 0xe6c98a;
const HOOD = 0xe0b04a;
const HOOD_INNER = 0xc56a32;
const CREST = 0xd4542e;
const EYE = 0xf6dc78;
const PUPIL = 0x1a1410;

/** Peak hood height above the waterline, in metres. */
export const NAGA_HEIGHT_M = 31;
/** Lowest body point stays this far below the waterline at full rise. */
export const NAGA_BASE_DEPTH_M = 9;

const UP = new Vector3(0, 1, 0);
const DIR = new Vector3();

export interface NagaCreature {
  group: Group;
  setLift: (lift: number, time: number) => void;
  dispose: () => void;
}

interface BodySample {
  x: number;
  y: number;
  z: number;
  radius: number;
}

function mesh(geometry: BufferGeometry, material: Material, shadows = true): Mesh {
  const item = new Mesh(geometry, material);
  item.castShadow = shadows;
  item.receiveShadow = shadows;
  return item;
}

function kiteGeometry(width: number, height: number, depth: number): BufferGeometry {
  const hw = width * 0.5;
  const positions = [
    0, 0, depth, hw, height * 0.42, depth * 0.35, 0, height, 0,
    0, 0, depth, 0, height, 0, -hw, height * 0.42, depth * 0.35,
    0, 0, -depth, 0, height, 0, hw, height * 0.42, -depth * 0.35,
    0, 0, -depth, -hw, height * 0.42, -depth * 0.35, 0, height, 0,
    hw, height * 0.42, depth * 0.35, hw, height * 0.42, -depth * 0.35, 0, height, 0,
    -hw, height * 0.42, depth * 0.35, 0, height, 0, -hw, height * 0.42, -depth * 0.35,
    0, 0, depth, 0, 0, -depth, hw, height * 0.42, -depth * 0.35,
    0, 0, depth, hw, height * 0.42, -depth * 0.35, hw, height * 0.42, depth * 0.35,
    0, 0, depth, -hw, height * 0.42, depth * 0.35, -hw, height * 0.42, -depth * 0.35,
    0, 0, depth, -hw, height * 0.42, -depth * 0.35, 0, 0, -depth,
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return facetGeometry(geometry);
}

function makeHead(
  scale: number,
  bodyMat: Material,
  bellyMat: Material,
  eyeMat: Material,
  pupilMat: Material,
  crestMat: Material,
): Group {
  const head = new Group();
  const skull = mesh(facetedIcosahedron(1.05 * scale, 0), bodyMat);
  skull.scale.set(1.15, 0.92, 1.45);
  skull.position.set(0, 0.08 * scale, 0.2 * scale);
  head.add(skull);

  const snout = mesh(facetedCone(0.46 * scale, 1.55 * scale, 5), bellyMat);
  snout.rotation.x = Math.PI * 0.5;
  snout.position.set(0, -0.06 * scale, 1.55 * scale);
  head.add(snout);

  const jaw = mesh(facetedBox(0.88 * scale, 0.26 * scale, 0.9 * scale), bellyMat);
  jaw.position.set(0, -0.46 * scale, 0.72 * scale);
  head.add(jaw);

  for (const side of [-1, 1]) {
    const eye = mesh(facetedIcosahedron(0.2 * scale, 0), eyeMat, false);
    eye.position.set(side * 0.5 * scale, 0.32 * scale, 0.82 * scale);
    head.add(eye);
    const pupil = mesh(facetedIcosahedron(0.09 * scale, 0), pupilMat, false);
    pupil.position.set(side * 0.58 * scale, 0.32 * scale, 0.96 * scale);
    head.add(pupil);
  }

  const crest = mesh(facetedCone(0.26 * scale, 1.35 * scale, 4), crestMat);
  crest.position.set(0, 1.15 * scale, -0.12 * scale);
  head.add(crest);
  return head;
}

function bodyCurve(u: number, time: number, sway: number): BodySample {
  const coil = Math.sin(u * Math.PI * 1.7 + 0.4) * mix(4.6, 0.4, u);
  const x = coil + Math.sin(time * 0.85) * 0.45 * sway;
  const z = mix(-14.5, 3.2, Math.pow(u, 0.92)) + Math.sin(u * Math.PI) * 2.2;
  const y =
    mix(-NAGA_BASE_DEPTH_M, 17.6, Math.pow(u, 0.78)) +
    Math.sin(u * Math.PI) * 2.4 +
    Math.sin(time * 1.05 + u * 2.2) * 0.22 * sway;
  const radius = mix(3.8, 2.05, u);
  return { x, y, z, radius };
}

export function createNagaCreature(quality: WatQuality): NagaCreature {
  const group = new Group();
  group.name = "warmwat-naga-creature";

  const bodyMat = stoneMaterial(BODY, 0.76);
  const bellyMat = stoneMaterial(BELLY, 0.82);
  const hoodMat = stoneMaterial(HOOD, 0.7);
  hoodMat.side = DoubleSide;
  const hoodInnerMat = stoneMaterial(HOOD_INNER, 0.78);
  hoodInnerMat.side = DoubleSide;
  const crestMat = stoneMaterial(CREST, 0.68);
  const eyeMat = stoneMaterial(EYE, 0.42);
  const pupilMat = stoneMaterial(PUPIL, 0.55);

  const segments = quality === "lite" ? 10 : quality === "balanced" ? 13 : 16;
  const heads = quality === "lite" ? 5 : 7;
  const body = new Group();
  body.name = "naga-body";
  group.add(body);

  const segmentMeshes: Mesh[] = [];
  const bellyMeshes: Mesh[] = [];
  for (let i = 0; i < segments; i += 1) {
    const radius = mix(3.8, 2.05, i / Math.max(1, segments - 1));
    const piece = mesh(facetedCylinder(radius * 0.9, radius, 2.7, 6), bodyMat);
    body.add(piece);
    segmentMeshes.push(piece);
    const belly = mesh(facetedBox(radius * 1.15, 1.5, radius * 0.55), bellyMat);
    body.add(belly);
    bellyMeshes.push(belly);
  }

  const crown = new Group();
  crown.name = "naga-crown";
  group.add(crown);

  const collar = mesh(facetedCylinder(2.5, 3.05, 2.6, 6), bodyMat);
  collar.position.set(0, -0.35, 0.1);
  crown.add(collar);

  const hood = new Group();
  hood.name = "naga-hood";
  hood.position.set(0, 0.4, -0.85);
  hood.rotation.x = -0.18;
  crown.add(hood);

  const fanSpread = heads === 7 ? 1.72 : 1.42;
  for (let i = 0; i < heads; i += 1) {
    const t = i / (heads - 1);
    const angle = (t - 0.5) * fanSpread;
    const outer = i === Math.floor(heads / 2) ? 1.08 : 1 - Math.abs(t - 0.5) * 0.18;
    const plate = mesh(kiteGeometry(3.5 * outer, 10.4 * outer, 0.38), hoodMat);
    plate.rotation.z = -angle;
    plate.position.set(Math.sin(angle) * 1.15, 0.15, -Math.abs(angle) * 0.35);
    hood.add(plate);

    const inner = mesh(kiteGeometry(2.15 * outer, 7.3 * outer, 0.22), hoodInnerMat);
    inner.rotation.z = -angle;
    inner.position.set(Math.sin(angle) * 0.85, 0.55, 0.12 - Math.abs(angle) * 0.2);
    hood.add(inner);
  }

  const headGroups: Group[] = [];
  for (let i = 0; i < heads; i += 1) {
    const t = i / (heads - 1);
    const angle = (t - 0.5) * 1.82;
    const reach = mix(6.6, 8.2, 1 - Math.abs(t - 0.5) * 1.45);
    const hx = Math.sin(angle) * reach;
    const hy = 4.55 + Math.cos(angle) * 1.35;
    const hz = 3.85 + Math.cos(angle) * 1.05;
    const neck = mesh(facetedCylinder(0.52, 0.74, 3.8, 5), bodyMat);
    neck.position.set(hx * 0.4, 1.35 + hy * 0.22, 0.55 + hz * 0.2);
    DIR.set(hx, hy - 0.9, hz - 0.15).normalize();
    neck.quaternion.setFromUnitVectors(UP, DIR);
    crown.add(neck);

    const head = makeHead(
      i === Math.floor(heads / 2) ? 1.22 : 1.05,
      bodyMat,
      bellyMat,
      eyeMat,
      pupilMat,
      crestMat,
    );
    head.position.set(hx, hy, hz);
    head.rotation.y = angle * 0.5;
    crown.add(head);
    headGroups.push(head);
  }

  const setLift = (lift: number, time: number): void => {
    const sway = lift;
    for (let i = 0; i < segments; i += 1) {
      const u0 = i / segments;
      const u1 = (i + 1) / segments;
      const a = bodyCurve(u0, time, sway);
      const b = bodyCurve(u1, time, sway);
      const piece = segmentMeshes[i]!;
      piece.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, (a.z + b.z) * 0.5);
      DIR.set(b.x - a.x, b.y - a.y, b.z - a.z);
      const span = DIR.length();
      if (span < 1e-5) DIR.set(0, 1, 0);
      else DIR.multiplyScalar(1 / span);
      piece.quaternion.setFromUnitVectors(UP, DIR);
      piece.scale.set(1, Math.max(0.5, (span + 0.4) / 2.7), 1);

      const belly = bellyMeshes[i]!;
      belly.position.copy(piece.position);
      belly.quaternion.copy(piece.quaternion);
      belly.translateZ(mix(a.radius, b.radius, 0.5) * 0.72);
    }

    const neck = bodyCurve(1, time, sway);
    crown.position.set(neck.x, neck.y + 0.45, neck.z);
    crown.rotation.y = Math.sin(time * 0.65) * 0.07 * sway;
    crown.rotation.x = -0.02 + Math.sin(time * 0.8) * 0.025 * sway;
    crown.scale.setScalar(mix(0.78, 1, lift));
    hood.rotation.z = Math.sin(time * 0.9) * 0.03 * sway;
    for (let i = 0; i < headGroups.length; i += 1) {
      headGroups[i]!.rotation.x = Math.sin(time * 1.25 + i * 0.65) * 0.05 * sway;
    }
  };

  setLift(1, 0);

  return {
    group,
    setLift,
    dispose: () => {
      group.traverse((object) => {
        const item = object as Mesh;
        if (item.isMesh) item.geometry.dispose();
      });
      bodyMat.dispose();
      bellyMat.dispose();
      hoodMat.dispose();
      hoodInnerMat.dispose();
      crestMat.dispose();
      eyeMat.dispose();
      pupilMat.dispose();
    },
  };
}
