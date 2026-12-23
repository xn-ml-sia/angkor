import {
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  Vector3,
  type Group,
} from "three";
import { ACT, CROWN_LOCK_TIME } from "./constants";
import { clamp01, hash01, smootherstep } from "./easing";
import { nearestBeat, reassemblyBeats } from "./scoreEvents";

export type RuinKind =
  | "crown"
  | "tier"
  | "roof"
  | "window"
  | "naga"
  | "gopura"
  | "gallery"
  | "balustrade"
  | "foundation"
  | "tower";

interface MeshPiece {
  type: "mesh";
  object: Mesh;
  restPosition: Vector3;
  restQuaternion: Quaternion;
  restScale: Vector3;
  restWorld: Vector3;
}

interface InstancePiece {
  type: "instance";
  mesh: InstancedMesh;
  index: number;
  restMatrix: Matrix4;
  restWorld: Vector3;
}

interface RuinPiece {
  kind: RuinKind;
  liftDelay: number;
  liftDuration: number;
  lockTime: number;
  lockDuration: number;
  orbitRadius: number;
  orbitHeight: number;
  phase: number;
  spin: number;
  isCentralCrown: boolean;
  mesh?: MeshPiece;
  instance?: InstancePiece;
}

const KIND_LIFT: Record<RuinKind, { delay: number; duration: number; order: number }> = {
  crown: { delay: 0.0, duration: 7.2, order: 0 },
  roof: { delay: 1.6, duration: 7.4, order: 1 },
  window: { delay: 3.2, duration: 7.6, order: 2 },
  naga: { delay: 4.0, duration: 7.8, order: 3 },
  gopura: { delay: 5.4, duration: 8.0, order: 4 },
  gallery: { delay: 7.0, duration: 8.2, order: 5 },
  tier: { delay: 8.6, duration: 8.4, order: 6 },
  tower: { delay: 9.4, duration: 8.4, order: 6 },
  balustrade: { delay: 11.0, duration: 8.0, order: 7 },
  foundation: { delay: 13.5, duration: 8.5, order: 8 },
};

const KIND_LOCK_ORDER: Record<RuinKind, number> = {
  foundation: 0,
  gallery: 1,
  roof: 1,
  balustrade: 2,
  naga: 2,
  window: 2,
  gopura: 3,
  tower: 4,
  tier: 4,
  crown: 5,
};

const scratchMatrix = new Matrix4();
const scratchPos = new Vector3();
const scratchQuat = new Quaternion();
const scratchScale = new Vector3();
const scratchOffset = new Vector3();
const scratchSpin = new Quaternion();
const Y_AXIS = new Vector3(0, 1, 0);

function classifyName(name: string, parentNames: string): RuinKind {
  const n = `${parentNames} ${name}`.toLowerCase();
  if (n.includes("finial") || n.includes("crown") || n.includes("tip")) return "crown";
  if (n.includes("window")) return "window";
  if (n.includes("naga-head") || n.includes("naga-terminal")) return "naga";
  if (n.includes("naga")) return "balustrade";
  if (n.includes("gopura")) return "gopura";
  if (n.includes("roof") || n.includes("bay-roof")) return "roof";
  if (n.includes("bay-") || n.includes("gallery") || n.includes("pavilion")) return "gallery";
  if (n.includes("prasat") || n.includes("tower") || n.includes("antefix")) return "tier";
  if (
    n.includes("paving") ||
    n.includes("plinth") ||
    n.includes("stair") ||
    n.includes("wall") ||
    n.includes("causeway") ||
    n.includes("terrace") ||
    n.includes("course") ||
    n.includes("basin") ||
    n.includes("library") ||
    n.includes("lion")
  ) {
    return "foundation";
  }
  return "gallery";
}

function collectParentNames(object: Object3D): string {
  const names: string[] = [];
  let current: Object3D | null = object;
  while (current) {
    if (current.name) names.push(current.name);
    current = current.parent;
  }
  return names.join(" ");
}

export class RuinRig {
  private readonly pieces: RuinPiece[] = [];
  private readonly sanctuary: Vector3;
  private captured = false;
  private readonly beats = reassemblyBeats();

  constructor(sanctuary: Vector3) {
    this.sanctuary = sanctuary.clone();
  }

  capture(root: Group): void {
    this.pieces.length = 0;
    root.updateMatrixWorld(true);
    let serial = 0;

    root.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const parentNames = collectParentNames(mesh);
      if (parentNames.includes("reflection-water")) return;

      const instanced = mesh as InstancedMesh;
      if (instanced.isInstancedMesh) {
        instanced.frustumCulled = false;
        const kind = classifyName(mesh.name, parentNames);
        for (let i = 0; i < instanced.count; i += 1) {
          const restMatrix = new Matrix4();
          instanced.getMatrixAt(i, restMatrix);
          const restWorld = new Vector3().setFromMatrixPosition(restMatrix);
          mesh.localToWorld(restWorld);
          this.pieces.push(this.makePiece(kind, serial, restWorld, parentNames, undefined, {
            type: "instance",
            mesh: instanced,
            index: i,
            restMatrix,
            restWorld,
          }));
          serial += 1;
        }
        return;
      }

      mesh.updateMatrixWorld(true);
      const restWorld = new Vector3();
      mesh.getWorldPosition(restWorld);
      const kind = classifyName(mesh.name, parentNames);
      this.pieces.push(
        this.makePiece(kind, serial, restWorld, parentNames, {
          type: "mesh",
          object: mesh,
          restPosition: mesh.position.clone(),
          restQuaternion: mesh.quaternion.clone(),
          restScale: mesh.scale.clone(),
          restWorld,
        }),
      );
      serial += 1;
    });

    this.captured = true;
    this.apply(0);
  }

  get ready(): boolean {
    return this.captured;
  }

  apply(timeSec: number): void {
    if (!this.captured) return;
    const touched = new Set<InstancedMesh>();

    for (const piece of this.pieces) {
      const lift = this.liftAmount(piece, timeSec);
      this.offsetFor(piece, timeSec, lift, scratchOffset);
      const spinAngle = lift * piece.spin * (0.35 + 0.65 * Math.sin(timeSec * 0.17 + piece.phase));

      if (piece.mesh) {
        const { object, restPosition, restQuaternion, restScale } = piece.mesh;
        if (lift <= 1e-6) {
          object.position.copy(restPosition);
          object.quaternion.copy(restQuaternion);
          object.scale.copy(restScale);
        } else {
          object.position.copy(restPosition).add(scratchOffset);
          scratchSpin.setFromAxisAngle(Y_AXIS, spinAngle);
          object.quaternion.copy(restQuaternion).multiply(scratchSpin);
          object.scale.copy(restScale);
        }
        object.updateMatrix();
        continue;
      }

      if (piece.instance) {
        const { mesh, index, restMatrix } = piece.instance;
        if (lift <= 1e-6) {
          mesh.setMatrixAt(index, restMatrix);
        } else {
          restMatrix.decompose(scratchPos, scratchQuat, scratchScale);
          scratchPos.add(scratchOffset);
          scratchSpin.setFromAxisAngle(Y_AXIS, spinAngle);
          scratchQuat.multiply(scratchSpin);
          scratchMatrix.compose(scratchPos, scratchQuat, scratchScale);
          mesh.setMatrixAt(index, scratchMatrix);
        }
        touched.add(mesh);
      }
    }

    for (const mesh of touched) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  restore(): void {
    this.apply(0);
  }

  private makePiece(
    kind: RuinKind,
    serial: number,
    restWorld: Vector3,
    parentNames: string,
    mesh?: MeshPiece,
    instance?: InstancePiece,
  ): RuinPiece {
    const radial = Math.hypot(restWorld.x - this.sanctuary.x, restWorld.z - this.sanctuary.z);
    const outer = clamp01(radial / 280);
    const lift = KIND_LIFT[kind];
    const lockOrder = KIND_LOCK_ORDER[kind];
    const lockWindowStart = ACT.constellationEnd + lockOrder * 2.15;
    const lockTime = nearestBeat(lockWindowStart + outer * 0.8 + hash01(serial, 4) * 0.35, this.beats);
    const isCentralCrown =
      kind === "crown" && parentNames.toLowerCase().includes("central-prasat");

    return {
      kind,
      liftDelay: lift.delay + (1 - outer) * 1.8 + hash01(serial, 2) * 0.7,
      liftDuration: lift.duration,
      lockTime: isCentralCrown ? CROWN_LOCK_TIME : lockTime,
      lockDuration: isCentralCrown ? 0.12 : 0.55 + hash01(serial, 9) * 0.25,
      orbitRadius: 1.12 + hash01(serial, 11) * 0.16,
      orbitHeight: 22 + lift.order * 5.5 + hash01(serial, 13) * 10,
      phase: hash01(serial, 17) * Math.PI * 2,
      spin: (hash01(serial, 19) - 0.5) * 1.8,
      isCentralCrown,
      mesh,
      instance,
    };
  }

  private liftAmount(piece: RuinPiece, timeSec: number): number {
    if (timeSec <= ACT.stillMirrorEnd) return 0;
    if (piece.isCentralCrown && timeSec >= CROWN_LOCK_TIME) {
      return 1 - smootherstep(CROWN_LOCK_TIME, CROWN_LOCK_TIME + 0.12, timeSec);
    }
    if (timeSec < ACT.reverseRuinEnd) {
      const start = ACT.stillMirrorEnd + piece.liftDelay;
      return smootherstep(start, start + piece.liftDuration, timeSec);
    }
    if (timeSec < ACT.constellationEnd) return 1;
    if (timeSec < ACT.reassemblyEnd) {
      if (piece.isCentralCrown) return 1;
      return 1 - smootherstep(piece.lockTime, piece.lockTime + piece.lockDuration, timeSec);
    }
    return 0;
  }

  private offsetFor(piece: RuinPiece, timeSec: number, lift: number, target: Vector3): Vector3 {
    if (lift <= 1e-6) return target.set(0, 0, 0);
    const rest = piece.mesh?.restWorld ?? piece.instance!.restWorld;
    const relX = rest.x - this.sanctuary.x;
    const relZ = rest.z - this.sanctuary.z;
    const spin = timeSec * 0.045;
    const cos = Math.cos(spin);
    const sin = Math.sin(spin);
    const explodedX = this.sanctuary.x + (relX * cos - relZ * sin) * piece.orbitRadius;
    const explodedZ = this.sanctuary.z + (relX * sin + relZ * cos) * piece.orbitRadius;
    const explodedY = rest.y + piece.orbitHeight;
    target.set((explodedX - rest.x) * lift, (explodedY - rest.y) * lift, (explodedZ - rest.z) * lift);
    target.y += Math.sin(timeSec * 0.7 + piece.phase) * 1.1 * lift;
    return target;
  }
}

export function namePrasatMeshes(tower: Group): void {
  let i = 0;
  tower.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const color = material && "color" in material ? (material as { color?: { getHex?: () => number } }).color?.getHex?.() : 0;
    if (mesh.name) return;
    if (color === 0xa85a38) mesh.name = `${tower.name}-finial-${i}`;
    else mesh.name = `${tower.name}-tier-${i}`;
    i += 1;
  });
}
