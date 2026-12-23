import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import {
  createBalusterWindowPrototype,
  disposeBalusterWindowPrototype,
  type BalusterCount,
} from "./balusterWindow";
import {
  createGalleryBayPrototype,
  disposeGalleryBayPrototype,
  GALLERY_BAY,
} from "./galleryBay";
import type { KitMaterials } from "./materials";
import {
  createGopuraPortalPrototype,
  disposeGopuraPortalPrototype,
} from "./gopuraPortal";
import {
  createLionPlinthPrototype,
  createNagaSegmentPrototype,
  createNagaTerminalPrototype,
  disposeLionPlinthPrototype,
  disposeNagaSegmentPrototype,
  disposeNagaTerminalPrototype,
  NAGA_SEGMENT_LENGTH_M,
} from "./nagaBalustrade";

export interface StampPose {
  position: Vector3;
  yaw: number;
}

export interface InstancedKitRun {
  group: Group;
  instanceCount: number;
  drawCalls: number;
  dispose: () => void;
}

const scratchMatrix = new Matrix4();
const scratchQuat = new Quaternion();
const scratchColor = new Color();
const UP = new Vector3(0, 1, 0);

function hash01(index: number, salt: number): number {
  const n = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function poseMatrix(pose: StampPose, target = new Matrix4()): Matrix4 {
  scratchQuat.setFromAxisAngle(UP, pose.yaw);
  return target.compose(pose.position, scratchQuat, new Vector3(1, 1, 1));
}

export function stampAlongPolyline(
  points: Vector3[],
  spacing: number,
  y: number,
  lateralOffset = 0,
): StampPose[] {
  const poses: StampPose[] = [];
  if (points.length < 2 || spacing <= 0) return poses;

  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < spacing * 0.35) continue;
    const yaw = Math.atan2(dx, dz);
    const nx = Math.cos(yaw);
    const nz = -Math.sin(yaw);
    const count = Math.max(1, Math.round(length / spacing));
    const step = length / count;
    for (let k = 0; k < count; k += 1) {
      const t = (k + 0.5) * step;
      poses.push({
        position: new Vector3(
          a.x + (dx / length) * t + nx * lateralOffset,
          y,
          a.z + (dz / length) * t + nz * lateralOffset,
        ),
        yaw,
      });
    }
  }
  return poses;
}

export function createInstancedMesh(
  geometry: BufferGeometry,
  material: Material,
  poses: StampPose[],
  name: string,
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, Math.max(poses.length, 1));
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  for (let i = 0; i < poses.length; i += 1) {
    const pose = poses[i];
    if (!pose) continue;
    mesh.setMatrixAt(i, poseMatrix(pose, scratchMatrix));
    const warmth = hash01(i, 3);
    const lift = 0.9 + hash01(i, 7) * 0.16;
    scratchColor.setRGB(
      lift * (0.96 + warmth * 0.08),
      lift * (0.94 + (1 - warmth) * 0.05),
      lift * (0.88 + (1 - warmth) * 0.1),
    );
    mesh.setColorAt(i, scratchColor);
  }
  mesh.count = poses.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

function addInstanced(
  group: Group,
  geometry: BufferGeometry,
  material: Material,
  poses: StampPose[],
  name: string,
): InstancedMesh | null {
  if (poses.length === 0) return null;
  const mesh = createInstancedMesh(geometry, material, poses, name);
  group.add(mesh);
  return mesh;
}

export function stampGalleryBays(
  materials: KitMaterials,
  poses: StampPose[],
  options: { balusterCount?: BalusterCount } = {},
): InstancedKitRun {
  const prototype = createGalleryBayPrototype({
    balusterCount: options.balusterCount ?? 7,
  });
  const group = new Group();
  group.name = "instanced-gallery-bays";

  addInstanced(group, prototype.flagstone, materials.flagstone, poses, "bay-flagstone");
  addInstanced(group, prototype.ashlar, materials.ashlar, poses, "bay-ashlar");
  addInstanced(group, prototype.carved, materials.carved, poses, "bay-carved");
  addInstanced(group, prototype.dark, materials.dark, poses, "bay-dark");
  addInstanced(group, prototype.roof, materials.roof, poses, "bay-roof");
  addInstanced(group, prototype.relief, materials.relief, poses, "bay-relief");

  const windowPoses = poses.map((pose) => {
    const offset = new Vector3(prototype.windowX, 0, 0).applyAxisAngle(UP, pose.yaw);
    return {
      position: pose.position.clone().add(offset),
      yaw: pose.yaw,
    };
  });
  addInstanced(group, prototype.window.ashlar, materials.ashlar, windowPoses, "window-ashlar");
  addInstanced(group, prototype.window.carved, materials.carved, windowPoses, "window-carved");
  addInstanced(group, prototype.window.dark, materials.dark, windowPoses, "window-dark");
  addInstanced(group, prototype.window.relief, materials.relief, windowPoses, "window-relief");

  return {
    group,
    instanceCount: poses.length,
    drawCalls: group.children.length,
    dispose: () => disposeGalleryBayPrototype(prototype),
  };
}

export function stampBalusterWindows(
  materials: KitMaterials,
  poses: StampPose[],
  balusterCount: BalusterCount = 7,
): InstancedKitRun {
  const prototype = createBalusterWindowPrototype({ balusterCount });
  const group = new Group();
  group.name = "instanced-baluster-windows";
  addInstanced(group, prototype.ashlar, materials.ashlar, poses, "window-ashlar");
  addInstanced(group, prototype.carved, materials.carved, poses, "window-carved");
  addInstanced(group, prototype.dark, materials.dark, poses, "window-dark");
  addInstanced(group, prototype.relief, materials.relief, poses, "window-relief");
  return {
    group,
    instanceCount: poses.length,
    drawCalls: group.children.length,
    dispose: () => disposeBalusterWindowPrototype(prototype),
  };
}

export function stampNagaBalustrade(
  materials: KitMaterials,
  poses: StampPose[],
): InstancedKitRun {
  const prototype = createNagaSegmentPrototype(NAGA_SEGMENT_LENGTH_M);
  const group = new Group();
  group.name = "instanced-naga-balustrade";
  addInstanced(group, prototype.ashlar, materials.ashlar, poses, "naga-ashlar");
  addInstanced(group, prototype.carved, materials.carved, poses, "naga-carved");
  addInstanced(group, prototype.dark, materials.dark, poses, "naga-dark");
  return {
    group,
    instanceCount: poses.length,
    drawCalls: group.children.length,
    dispose: () => disposeNagaSegmentPrototype(prototype),
  };
}

export function stampNagaTerminals(
  materials: KitMaterials,
  poses: StampPose[],
): InstancedKitRun {
  const prototype = createNagaTerminalPrototype();
  const group = new Group();
  group.name = "instanced-naga-terminals";
  addInstanced(group, prototype.ashlar, materials.ashlar, poses, "naga-head-ashlar");
  addInstanced(group, prototype.carved, materials.carved, poses, "naga-head-carved");
  addInstanced(group, prototype.dark, materials.dark, poses, "naga-head-dark");
  return {
    group,
    instanceCount: poses.length,
    drawCalls: group.children.length,
    dispose: () => disposeNagaTerminalPrototype(prototype),
  };
}

export function stampGopuraPortals(
  materials: KitMaterials,
  poses: StampPose[],
): InstancedKitRun {
  const prototype = createGopuraPortalPrototype();
  const group = new Group();
  group.name = "instanced-gopura-portals";
  addInstanced(group, prototype.ashlar, materials.ashlar, poses, "gopura-ashlar");
  addInstanced(group, prototype.carved, materials.carved, poses, "gopura-carved");
  addInstanced(group, prototype.dark, materials.dark, poses, "gopura-dark");
  addInstanced(group, prototype.relief, materials.relief, poses, "gopura-relief");
  addInstanced(group, prototype.roof, materials.roof, poses, "gopura-roof");
  return {
    group,
    instanceCount: poses.length,
    drawCalls: group.children.length,
    dispose: () => disposeGopuraPortalPrototype(prototype),
  };
}

export function stampLionPlinths(
  materials: KitMaterials,
  poses: StampPose[],
): InstancedKitRun {
  const prototype = createLionPlinthPrototype();
  const group = new Group();
  group.name = "instanced-lion-plinths";
  addInstanced(group, prototype.ashlar, materials.ashlar, poses, "lion-ashlar");
  addInstanced(group, prototype.carved, materials.carved, poses, "lion-carved");
  addInstanced(group, prototype.dark, materials.dark, poses, "lion-dark");
  return {
    group,
    instanceCount: poses.length,
    drawCalls: group.children.length,
    dispose: () => disposeLionPlinthPrototype(prototype),
  };
}

export function galleryBayPoses(
  origin: Vector3,
  bayCount: number,
  yaw = 0,
  pitch = GALLERY_BAY.pitchM,
): StampPose[] {
  const poses: StampPose[] = [];
  const start = -((bayCount - 1) * pitch) * 0.5;
  for (let i = 0; i < bayCount; i += 1) {
    const local = new Vector3(0, 0, start + i * pitch).applyAxisAngle(UP, yaw);
    poses.push({
      position: origin.clone().add(local),
      yaw,
    });
  }
  return poses;
}
