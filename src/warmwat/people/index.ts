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
import { cameraNearAngkor } from "../near";

/**
 * Visitor figures on the western approach.
 * Horizontal anchors come from baked OSM landmarks already in the repo:
 * western causeway (697.3075, 2.6864), west gate (563.2794, 2.4568),
 * cruciform terrace centroid (163.8675, -3.6338), outer gallery west edge x≈134.83.
 * People stay about 1.7 m tall. Clothing is contemporary visitor colour plus a
 * few saffron robes; no historical dress claim is made.
 */

const CAUSEWAY_Z = 2.6864;
const WEST_GATE_X = 563.2794;
const WEST_GATE_Z = 2.4568;
const TERRACE_X = 163.8675;
const TERRACE_Z = -3.6338;
const GALLERY_WEST_X = 134.8262;

const PERSON_HEIGHT_M = 1.7;
/** Main camera sees this layer; reflection cameras stay on layer 0. */
const PEOPLE_LAYER = 1;
const SEPARATION_STRIDE = 4;
const COUNTS: Record<WatQuality, number> = {
  lite: 10,
  balanced: 18,
  high: 28,
};

const SHIRTS = [0xc45c3e, 0xd4a054, 0x2f7468, 0x3d5a86, 0xc97b63, 0x8a9a4c, 0xe8d3a2, 0xb85a3a];
const PANTS = [0x3a3f4a, 0x4a4036, 0x2f3d4a, 0x5a4638];
const SKIN = [0xc9956c, 0xb7845c, 0xd4a57a, 0xa56b48];
const HAIR = 0x2a2420;
const SAFFRON = 0xe39a2d;
const SAFFRON_DEEP = 0xc47a22;
const MIN_GAP_M = 1.35;
const STORM_GAP_M = 1.7;
const OPEN_CAUSEWAY_X = 590;
const INNER_Z = (WEST_GATE_Z + TERRACE_Z) * 0.5;

interface PathPoint {
  x: number;
  z: number;
}

interface Batch {
  mesh: InstancedMesh;
  geometry: BufferGeometry;
}

interface Walker {
  batch: number;
  slot: number;
  group: number;
  path: PathPoint[];
  lengths: number[];
  total: number;
  along: number;
  side: number;
  speed: number;
  shelter: PathPoint;
  fromCauseway: boolean;
  x: number;
  z: number;
  yaw: number;
  sheltering: boolean;
  phase: number;
  scale: number;
}

interface Crowd {
  path: PathPoint[];
  lengths: number[];
  total: number;
  distance: number;
  dir: 1 | -1;
  wait: number;
  speed: number;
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

function mergeParts(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) {
    throw new Error("Unable to merge visitor geometry");
  }
  return merged;
}

function fitFigure(geometry: BufferGeometry, scaleY: number, minY: number): BufferGeometry {
  geometry.scale(1, scaleY, 1);
  geometry.translate(0, -Math.min(0, minY) * scaleY, 0);
  return geometry;
}

function figureFit(geometry: BufferGeometry): { scaleY: number; minY: number } {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) return { scaleY: 1, minY: 0 };
  const minY = Math.min(0, box.min.y);
  const height = box.max.y - minY;
  return { scaleY: height > 0 ? PERSON_HEIGHT_M / height : 1, minY };
}

function finishFigure(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeParts(parts);
  const fit = figureFit(merged);
  return fitFigure(merged, fit.scaleY, fit.minY);
}

function visitorBodyGeometry(pants: number, skin: number): BufferGeometry {
  return mergeParts([
    place(paint(new BoxGeometry(0.16, 0.72, 0.18), pants), -0.1, 0.36, 0),
    place(paint(new BoxGeometry(0.16, 0.72, 0.18), pants), 0.1, 0.36, 0),
    place(paint(new BoxGeometry(0.12, 0.5, 0.12), skin), -0.28, 0.98, 0),
    place(paint(new BoxGeometry(0.12, 0.5, 0.12), skin), 0.28, 0.98, 0),
    place(paint(new CylinderGeometry(0.07, 0.08, 0.1, 5), skin), 0, 1.35, 0),
    place(paint(new DodecahedronGeometry(0.145, 0), skin), 0, 1.52, 0),
    place(paint(new DodecahedronGeometry(0.15, 0), HAIR), 0, 1.58, -0.01),
  ]);
}

function visitorShirtGeometry(): BufferGeometry {
  return mergeParts([place(paint(new BoxGeometry(0.42, 0.58, 0.24), 0xffffff), 0, 1.01, 0)]);
}

function fitVisitorParts(body: BufferGeometry, shirt: BufferGeometry): void {
  const guide = visitorBodyGeometry(PANTS[0] ?? 0x3a3f4a, SKIN[0] ?? 0xc9956c);
  const shirtGuide = visitorShirtGeometry();
  const merged = mergeGeometries([guide, shirtGuide], false);
  guide.dispose();
  shirtGuide.dispose();
  if (!merged) throw new Error("Unable to measure visitor geometry");
  const fit = figureFit(merged);
  merged.dispose();
  fitFigure(body, fit.scaleY, fit.minY);
  fitFigure(shirt, fit.scaleY, fit.minY);
}

function monkGeometry(): BufferGeometry {
  return finishFigure([
    place(paint(new CylinderGeometry(0.2, 0.26, 0.92, 6), SAFFRON), 0, 0.46, 0),
    place(paint(new BoxGeometry(0.46, 0.5, 0.26), SAFFRON_DEEP), 0, 1.05, 0),
    place(paint(new BoxGeometry(0.12, 0.46, 0.12), SKIN[0] ?? 0xc9956c), -0.28, 0.98, 0),
    place(paint(new BoxGeometry(0.12, 0.46, 0.12), SKIN[0] ?? 0xc9956c), 0.28, 0.98, 0),
    place(paint(new CylinderGeometry(0.07, 0.08, 0.1, 5), SKIN[0] ?? 0xc9956c), 0, 1.35, 0),
    place(paint(new DodecahedronGeometry(0.145, 0), SKIN[0] ?? 0xc9956c), 0, 1.52, 0),
  ]);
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
  return { x: WEST_GATE_X - 8, z: WEST_GATE_Z };
}

function storming(host: WatHost): boolean {
  return host.mood.storm > 0.35 || host.mood.rain > 0.55 || host.targetMood.storm > 0.55;
}

function onOpenCauseway(x: number, z: number): boolean {
  return x > OPEN_CAUSEWAY_X && Math.abs(z - CAUSEWAY_Z) < 9;
}

function makeBatch(geometry: BufferGeometry, count: number, name: string): Batch {
  const material = new MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.02,
    flatShading: true,
  });
  const mesh = new InstancedMesh(geometry, material, Math.max(1, count));
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.layers.set(PEOPLE_LAYER);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.count = count;
  return { mesh, geometry };
}

export function createPeople(host: WatHost): WatModule {
  const count = countFor(host.quality);
  const monkCount = Math.max(2, Math.round(count * 0.18));
  const looks: Array<{ shirt: number; monk: boolean }> = [];
  let monksPlaced = 0;
  let visitorsPlaced = 0;

  for (let i = 0; i < count; i += 1) {
    const monk = monksPlaced < monkCount && (i % 5 === 2 || i >= count - (monkCount - monksPlaced));
    if (monk) {
      looks.push({ shirt: 0, monk: true });
      monksPlaced += 1;
    } else {
      looks.push({ shirt: visitorsPlaced % SHIRTS.length, monk: false });
      visitorsPlaced += 1;
    }
  }

  const visitorBody = visitorBodyGeometry(PANTS[0] ?? 0x3a3f4a, SKIN[0] ?? 0xc9956c);
  const visitorShirt = visitorShirtGeometry();
  fitVisitorParts(visitorBody, visitorShirt);
  const batches: Batch[] = [
    makeBatch(visitorBody, visitorsPlaced, "warmwat-people-visitors"),
    makeBatch(visitorShirt, visitorsPlaced, "warmwat-people-shirts"),
    makeBatch(monkGeometry(), monkCount, "warmwat-people-monks"),
  ];
  const shirtMesh = batches[1]?.mesh;
  if (shirtMesh) {
    const tint = new Color();
    let shirtIndex = 0;
    for (const look of looks) {
      if (look.monk) continue;
      tint.setHex(SHIRTS[look.shirt] ?? SHIRTS[0] ?? 0xc45c3e);
      shirtMesh.setColorAt(shirtIndex, tint);
      shirtIndex += 1;
    }
    if (shirtMesh.instanceColor) shirtMesh.instanceColor.needsUpdate = true;
  }

  const group = new Group();
  group.name = "warmwat-people";
  for (const batch of batches) group.add(batch.mesh);
  host.scene.add(group);

  const dummy = new Object3D();
  const hideMatrix = new Matrix4().makeScale(0, 0, 0);
  const quat = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const nextSlot = batches.map(() => 0);

  const inlandShelter = (index: number): PathPoint => {
    const col = index % 6;
    const row = Math.floor(index / 6);
    return dryPoint(
      host,
      WEST_GATE_X - 22 - col * 7.2,
      INNER_Z + (row - 1.5) * 2.25,
    );
  };
  const courtShelter = (index: number): PathPoint => {
    const col = index % 4;
    const row = Math.floor(index / 4);
    return dryPoint(
      host,
      TERRACE_X + 14 + col * 6.2,
      INNER_Z + (row - 1) * 2.1,
    );
  };

  const crowds: Crowd[] = [];
  const walkers: Walker[] = [];
  const groupSize = 3;
  const groupCount = Math.ceil(count / groupSize);

  for (let g = 0; g < groupCount; g += 1) {
    const onCauseway = g < Math.ceil(groupCount * 0.62);
    const lane = ((g % 3) - 1) * 1.7;
    const path = onCauseway ? causewayPath(lane) : forecourtPath(g % 2 === 0 ? 1 : -1);
    const { lengths, total } = polylineLengths(path);
    const distance = onCauseway
      ? total * (0.5 + ((g * 17) % 38) / 100)
      : (((g * 19) % 100) / 100) * total;
    crowds.push({
      path,
      lengths,
      total,
      distance,
      dir: g % 2 === 0 ? 1 : -1,
      wait: (g % 4) * 0.4,
      speed: 0.95 + (g % 3) * 0.08,
    });
  }

  for (let i = 0; i < count; i += 1) {
    const look = looks[i] ?? { shirt: 0, monk: false };
    const batchIndex = look.monk ? 2 : 0;
    const batch = batches[batchIndex];
    const slot = nextSlot[batchIndex] ?? 0;
    nextSlot[batchIndex] = slot + 1;
    if (!look.monk) nextSlot[1] = (nextSlot[1] ?? 0) + 1;
    const groupIndex = Math.floor(i / groupSize);
    const crowd = crowds[groupIndex] ?? crowds[0];
    if (!batch || !crowd) continue;
    const member = i % groupSize;
    const along = (member - 1) * 1.7;
    const side = (member - 1) * 0.72;
    const pose = samplePath(crowd.path, crowd.lengths, crowd.total, crowd.distance + along);
    const fromCauseway = Boolean(crowd.path[0] && crowd.path[0].x > 600);
    const shelter = fromCauseway ? inlandShelter(i) : courtShelter(i);
    walkers.push({
      batch: batchIndex,
      slot,
      group: groupIndex,
      path: crowd.path,
      lengths: crowd.lengths,
      total: crowd.total,
      along,
      side,
      speed: crowd.speed,
      shelter,
      fromCauseway,
      x: pose.x,
      z: pose.z + side,
      yaw: pose.yaw,
      sheltering: false,
      phase: i * 0.7,
      scale: look.monk ? 0.98 + (i % 3) * 0.03 : 0.9 + (i % 6) * 0.035,
    });
  }

  let stormHold = false;
  let separationFrame = 0;
  const stop = host.on((event) => {
    if (event === "storm" || event === "rain") stormHold = true;
    if (event === "clear" || event === "dawn" || event === "evening" || event === "rainbow") {
      stormHold = false;
    }
  });

  const writePose = (
    walker: Walker,
    x: number,
    z: number,
    yaw: number,
    bob: number,
    lean: number,
    crouch: number,
  ) => {
    const batch = batches[walker.batch];
    if (!batch) return;
    let grounded = dryPoint(host, x, z);
    if (host.groundAt(grounded.x, grounded.z) < host.groundY + 0.7) {
      const rescueZ = grounded.x > WEST_GATE_X ? CAUSEWAY_Z : INNER_Z;
      grounded = dryPoint(host, grounded.x, rescueZ);
    }
    dummy.position.set(grounded.x, host.groundAt(grounded.x, grounded.z) + bob, grounded.z);
    dummy.quaternion.copy(quat.setFromAxisAngle(up, yaw));
    dummy.rotateX(lean);
    dummy.scale.set(walker.scale, walker.scale * crouch, walker.scale);
    dummy.updateMatrix();
    batch.mesh.setMatrixAt(walker.slot, dummy.matrix);
    if (walker.batch === 0) {
      batches[1]?.mesh.setMatrixAt(walker.slot, dummy.matrix);
    }
  };

  const separate = (gap: number, hurry: boolean) => {
    for (let n = 0; n < 8; n += 1) {
      for (let i = 0; i < walkers.length; i += 1) {
        const a = walkers[i];
        if (!a) continue;
        for (let j = i + 1; j < walkers.length; j += 1) {
          const b = walkers[j];
          if (!b) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const dist = Math.hypot(dx, dz);
          if (dist >= gap || dist < 1e-4) continue;
          const push = (gap - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
    for (const walker of walkers) {
      const dry = dryPoint(host, walker.x, walker.z);
      walker.x = dry.x;
      walker.z = dry.z;
      const stayOnCauseway = walker.fromCauseway && (!hurry || walker.x > WEST_GATE_X + 1);
      if (stayOnCauseway) {
        walker.z = Math.max(CAUSEWAY_Z - 3.0, Math.min(CAUSEWAY_Z + 3.0, walker.z));
        walker.x = Math.max(WEST_GATE_X - 2, Math.min(800, walker.x));
      } else {
        walker.z = Math.max(INNER_Z - 4.4, Math.min(INNER_Z + 4.4, walker.z));
        walker.x = Math.max(GALLERY_WEST_X + 16, Math.min(WEST_GATE_X + 2, walker.x));
      }
      const again = dryPoint(host, walker.x, walker.z);
      walker.x = again.x;
      walker.z = again.z;
    }
  };

  return {
    update: (time, dt) => {
      if (!cameraNearAngkor(host)) {
        group.visible = false;
        return;
      }
      group.visible = true;
      const hurry = stormHold || storming(host);
      const gap = hurry ? STORM_GAP_M : MIN_GAP_M;

      if (!hurry) {
        for (const crowd of crowds) {
          if (crowd.wait > 0) {
            crowd.wait -= dt;
            continue;
          }
          crowd.distance += crowd.dir * crowd.speed * dt;
          if (crowd.distance >= crowd.total - 2.2 || crowd.distance <= 2.2) {
            crowd.distance = Math.max(2.2, Math.min(crowd.total - 2.2, crowd.distance));
            crowd.dir = crowd.dir === 1 ? -1 : 1;
            crowd.wait = 1.1 + (crowd.dir === 1 ? 0.3 : 0);
          }
        }
      }

      for (let i = 0; i < walkers.length; i += 1) {
        const walker = walkers[i];
        if (!walker) continue;

        if (hurry) {
          let targetX = walker.shelter.x;
          let targetZ = walker.shelter.z;
          if (walker.fromCauseway && walker.x > WEST_GATE_X + 3) {
            targetX = WEST_GATE_X - 2;
            targetZ = CAUSEWAY_Z + walker.side * 0.35;
          }
          const dx = targetX - walker.x;
          const dz = targetZ - walker.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 1.2) {
            const pace = onOpenCauseway(walker.x, walker.z)
              ? 11.2
              : walker.x > WEST_GATE_X
                ? 8.8
                : 5.6;
            const step = Math.min(dist, (pace + walker.speed * 0.2) * dt);
            walker.x += (dx / dist) * step;
            walker.z += (dz / dist) * step;
            walker.yaw = Math.atan2(dx, dz);
            walker.sheltering = false;
          } else {
            walker.sheltering = true;
            walker.x += (targetX - walker.x) * 0.35;
            walker.z += (targetZ - walker.z) * 0.35;
          }
          continue;
        }

        walker.sheltering = false;
        const crowd = crowds[walker.group];
        if (!crowd) continue;
        const pose = samplePath(
          crowd.path,
          crowd.lengths,
          crowd.total,
          crowd.distance + walker.along,
        );
        const side = walker.side * (crowd.dir === 1 ? 1 : -1);
        walker.x = pose.x;
        walker.z = pose.z + side;
        walker.yaw = crowd.dir === 1 ? pose.yaw : pose.yaw + Math.PI;
      }

      separationFrame += 1;
      if (separationFrame % SEPARATION_STRIDE === 1) separate(gap, hurry);

      for (let i = 0; i < walkers.length; i += 1) {
        const walker = walkers[i];
        if (!walker) continue;
        if (hurry && walker.sheltering) {
          writePose(walker, walker.x, walker.z, walker.yaw, 0, 0.05, 0.88);
        } else if (hurry) {
          const bob = Math.abs(Math.sin(time * 12 + walker.phase)) * 0.05;
          writePose(walker, walker.x, walker.z, walker.yaw, bob, 0.16, 1);
        } else {
          const crowd = crowds[walker.group];
          const moving = crowd ? crowd.wait <= 0 : true;
          const bob = moving ? Math.abs(Math.sin(time * 8.5 + walker.phase)) * 0.035 : 0;
          writePose(walker, walker.x, walker.z, walker.yaw, bob, moving ? 0.03 : 0, 1);
        }
      }

      for (const batch of batches) {
        if (batch.mesh.count === 0) {
          batch.mesh.setMatrixAt(0, hideMatrix);
        }
        batch.mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose: () => {
      stop();
      host.scene.remove(group);
      for (const batch of batches) {
        batch.geometry.dispose();
        const material = batch.mesh.material;
        if (!Array.isArray(material)) material.dispose();
        batch.mesh.dispose();
      }
    },
  };
}
