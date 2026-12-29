import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WatHost, WatModule, WatQuality } from "../host";

/**
 * Visitor figures on the western approach.
 * Horizontal anchors come from baked OSM landmarks already in the repo:
 * western causeway (697.3075, 2.6864), west gate (563.2794, 2.4568),
 * cruciform terrace centroid (163.8675, -3.6338), outer gallery west edge x≈134.83.
 * People stay about 1.7 m tall. No historical dress or ritual is claimed.
 */

const CAUSEWAY_Z = 2.6864;
const WEST_GATE_X = 563.2794;
const WEST_GATE_Z = 2.4568;
const TERRACE_X = 163.8675;
const TERRACE_Z = -3.6338;
const GALLERY_WEST_X = 134.8262;

const PERSON_HEIGHT_M = 1.7;
const COUNTS: Record<WatQuality, number> = {
  lite: 10,
  balanced: 18,
  high: 28,
};

const SKIN = 0xc9956c;
const PANTS = 0x3a3f4a;
const HAIR = 0x2a2420;

interface PathPoint {
  x: number;
  z: number;
}

interface Walker {
  path: PathPoint[];
  lengths: number[];
  total: number;
  distance: number;
  dir: 1 | -1;
  wait: number;
  speed: number;
  lane: number;
  shelter: PathPoint;
  x: number;
  z: number;
  yaw: number;
  sheltering: boolean;
  phase: number;
  scale: number;
}

function countFor(quality: WatQuality): number {
  return COUNTS[quality];
}

function paint(geometry: BufferGeometry, hex: number): BufferGeometry {
  const color = new Color(hex);
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  if (geometry.index) {
    const faceted = geometry.toNonIndexed();
    geometry.copy(faceted);
    faceted.dispose();
  }
  geometry.computeVertexNormals();
  return geometry;
}

function place(geometry: BufferGeometry, x: number, y: number, z: number): BufferGeometry {
  geometry.translate(x, y, z);
  return geometry;
}

function personGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [
    place(paint(new BoxGeometry(0.16, 0.72, 0.18), PANTS), -0.1, 0.36, 0),
    place(paint(new BoxGeometry(0.16, 0.72, 0.18), PANTS), 0.1, 0.36, 0),
    place(paint(new BoxGeometry(0.42, 0.58, 0.24), 0xc45c3e), 0, 1.01, 0),
    place(paint(new BoxGeometry(0.12, 0.5, 0.12), SKIN), -0.28, 0.98, 0),
    place(paint(new BoxGeometry(0.12, 0.5, 0.12), SKIN), 0.28, 0.98, 0),
    place(paint(new CylinderGeometry(0.07, 0.08, 0.1, 5), SKIN), 0, 1.35, 0),
    place(paint(new DodecahedronGeometry(0.145, 0), SKIN), 0, 1.52, 0),
    place(paint(new DodecahedronGeometry(0.15, 0), HAIR), 0, 1.58, -0.01),
  ];
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) {
    throw new Error("Unable to merge visitor geometry");
  }
  merged.computeBoundingBox();
  const box = merged.boundingBox;
  if (box) {
    const height = box.max.y - Math.min(0, box.min.y);
    const scaleY = height > 0 ? PERSON_HEIGHT_M / height : 1;
    merged.scale(1, scaleY, 1);
    merged.translate(0, -Math.min(0, box.min.y) * scaleY, 0);
  }
  return merged;
}

function polylineLengths(path: PathPoint[]): { lengths: number[]; total: number } {
  const lengths = [0];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    if (!a || !b) continue;
    total += Math.hypot(b.x - a.x, b.z - a.z);
    lengths.push(total);
  }
  return { lengths, total };
}

function samplePath(
  path: PathPoint[],
  lengths: number[],
  total: number,
  distance: number,
): { x: number; z: number; yaw: number } {
  const d = Math.max(0, Math.min(total, distance));
  let i = 1;
  while (i < lengths.length - 1 && (lengths[i] ?? 0) < d) i += 1;
  const a = path[i - 1] ?? path[0] ?? { x: 0, z: 0 };
  const b = path[i] ?? a;
  const start = lengths[i - 1] ?? 0;
  const span = (lengths[i] ?? start) - start || 1;
  const t = (d - start) / span;
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    yaw: Math.atan2(b.x - a.x, b.z - a.z),
  };
}

function causewayPath(lane: number): PathPoint[] {
  const z = CAUSEWAY_Z + lane;
  return [
    { x: 792, z },
    { x: 720, z },
    { x: 660, z },
    { x: 628, z },
    { x: 608, z: CAUSEWAY_Z + lane * 0.7 },
    { x: 588, z: WEST_GATE_Z + lane * 0.45 },
    { x: WEST_GATE_X + 6, z: WEST_GATE_Z + lane * 0.35 },
  ];
}

function forecourtPath(side: number): PathPoint[] {
  const innerZ = (WEST_GATE_Z + TERRACE_Z) * 0.5 + side * 2.1;
  return [
    { x: WEST_GATE_X - 4, z: WEST_GATE_Z + side * 1.8 },
    { x: 520, z: innerZ },
    { x: 430, z: innerZ },
    { x: 340, z: innerZ },
    { x: 250, z: innerZ },
    { x: 190, z: TERRACE_Z + side * 2.6 },
    { x: GALLERY_WEST_X + 24, z: side * 8 },
  ];
}

function dryPoint(host: WatHost, x: number, z: number): PathPoint {
  if (!host.isWater(x, z)) return { x, z };
  for (let radius = 0.6; radius <= 6; radius += 0.6) {
    for (let k = 0; k < 8; k += 1) {
      const angle = (k / 8) * Math.PI * 2;
      const nx = x + Math.cos(angle) * radius;
      const nz = z + Math.sin(angle) * radius;
      if (!host.isWater(nx, nz)) return { x: nx, z: nz };
    }
  }
  return { x: 697.3075, z: CAUSEWAY_Z };
}

function storming(host: WatHost): boolean {
  return host.mood.storm > 0.35 || host.mood.rain > 0.55 || host.targetMood.storm > 0.55;
}

function routeFor(index: number, count: number, lane: number): PathPoint[] {
  if (index < Math.ceil(count * 0.62)) return causewayPath(lane);
  return forecourtPath(index % 2 === 0 ? 1 : -1);
}

export function createPeople(host: WatHost): WatModule {
  const count = countFor(host.quality);
  const geometry = personGeometry();
  const material = new MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.02,
    flatShading: true,
  });
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.name = "warmwat-people-instances";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);

  const group = new Group();
  group.name = "warmwat-people";
  group.add(mesh);
  host.scene.add(group);

  const dummy = new Object3D();
  const walkers: Walker[] = [];
  const shelters: PathPoint[] = [
    dryPoint(host, WEST_GATE_X + 4, WEST_GATE_Z),
    dryPoint(host, 608, CAUSEWAY_Z),
    dryPoint(host, TERRACE_X + 12, TERRACE_Z),
    dryPoint(host, GALLERY_WEST_X + 22, 8),
    dryPoint(host, GALLERY_WEST_X + 22, -8),
  ];

  for (let i = 0; i < count; i += 1) {
    const lane = ((i % 3) - 1) * 1.55;
    const path = routeFor(i, count, lane);
    const { lengths, total } = polylineLengths(path);
    const onCauseway = i < Math.ceil(count * 0.62);
    const distance = onCauseway
      ? total * (0.52 + ((i * 13) % 40) / 100)
      : (((i * 17) % 100) / 100) * total;
    const pose = samplePath(path, lengths, total, distance);
    const shelter = shelters[i % shelters.length] ?? {
      x: WEST_GATE_X,
      z: WEST_GATE_Z,
    };
    walkers.push({
      path,
      lengths,
      total,
      distance,
      dir: i % 2 === 0 ? 1 : -1,
      wait: (i % 5) * 0.35,
      speed: 1.05 + (i % 4) * 0.08,
      lane,
      shelter,
      x: pose.x,
      z: pose.z,
      yaw: pose.yaw,
      sheltering: false,
      phase: i * 0.7,
      scale: 0.94 + (i % 5) * 0.02,
    });
  }

  let stormHold = false;
  const stop = host.on((event) => {
    if (event === "storm" || event === "rain") stormHold = true;
    if (event === "clear" || event === "dawn" || event === "evening") stormHold = false;
  });

  const hideMatrix = new Matrix4().makeScale(0, 0, 0);
  const quat = new Quaternion();
  const up = new Vector3(0, 1, 0);

  const writePose = (
    index: number,
    x: number,
    z: number,
    yaw: number,
    bob: number,
    lean: number,
    scale: number,
    crouch: number,
  ) => {
    const grounded = dryPoint(host, x, z);
    dummy.position.set(grounded.x, host.groundAt(grounded.x, grounded.z) + bob, grounded.z);
    dummy.quaternion.copy(quat.setFromAxisAngle(up, yaw));
    dummy.rotateX(lean);
    dummy.scale.set(scale, scale * crouch, scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  };

  return {
    update: (time, dt) => {
      const hurry = stormHold || storming(host);
      for (let i = 0; i < walkers.length; i += 1) {
        const walker = walkers[i];
        if (!walker) {
          mesh.setMatrixAt(i, hideMatrix);
          continue;
        }

        if (hurry) {
          const dx = walker.shelter.x - walker.x;
          const dz = walker.shelter.z - walker.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1.4) {
            const step = Math.min(dist, (2.4 + walker.speed * 0.35) * dt);
            const next = dryPoint(
              host,
              walker.x + (dx / dist) * step,
              walker.z + (dz / dist) * step,
            );
            walker.x = next.x;
            walker.z = next.z;
            walker.yaw = Math.atan2(dx, dz);
            walker.sheltering = false;
            const bob = Math.abs(Math.sin(time * 11 + walker.phase)) * 0.045;
            writePose(i, walker.x, walker.z, walker.yaw, bob, 0.14, walker.scale, 1);
          } else {
            walker.sheltering = true;
            writePose(
              i,
              walker.shelter.x + Math.sin(i) * 0.35,
              walker.shelter.z + Math.cos(i * 1.3) * 0.35,
              walker.yaw,
              0,
              0.05,
              walker.scale,
              0.86,
            );
          }
          continue;
        }

        if (walker.sheltering) {
          walker.sheltering = false;
          walker.path = routeFor(i, count, walker.lane);
          const rebuilt = polylineLengths(walker.path);
          walker.lengths = rebuilt.lengths;
          walker.total = rebuilt.total;
          walker.distance = Math.min(walker.distance, walker.total);
        }

        if (walker.wait > 0) {
          walker.wait -= dt;
          writePose(i, walker.x, walker.z, walker.yaw, 0, 0, walker.scale, 1);
          continue;
        }

        walker.distance += walker.dir * walker.speed * dt;
        if (walker.distance >= walker.total || walker.distance <= 0) {
          walker.distance = Math.max(0, Math.min(walker.total, walker.distance));
          walker.dir = walker.dir === 1 ? -1 : 1;
          walker.wait = 1.2 + (i % 4) * 0.4;
        }
        const pose = samplePath(walker.path, walker.lengths, walker.total, walker.distance);
        const dry = dryPoint(host, pose.x, pose.z);
        walker.x = dry.x;
        walker.z = dry.z;
        walker.yaw = walker.dir === 1 ? pose.yaw : pose.yaw + Math.PI;
        const bob = Math.abs(Math.sin(time * 8.5 + walker.phase)) * 0.035;
        writePose(i, walker.x, walker.z, walker.yaw, bob, 0.03, walker.scale, 1);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      stop();
      host.scene.remove(group);
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
