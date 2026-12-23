import { InstancedMesh, Matrix4, Quaternion, Vector3, type Group } from "three";
import { hash01, smootherstep } from "./easing";

interface ParkRest {
  mesh: InstancedMesh;
  matrices: Matrix4[];
}

const dummyPos = new Vector3();
const dummyQuat = new Quaternion();
const dummyScale = new Vector3();
const next = new Matrix4();
const spin = new Quaternion();
const Y_AXIS = new Vector3(0, 1, 0);

export class ParkEchoRig {
  private rests: ParkRest[] = [];
  private captured = false;

  capture(root: Group): void {
    this.rests = [];
    root.traverse((object) => {
      const mesh = object as InstancedMesh;
      if (!mesh.isInstancedMesh) return;
      if (mesh.name === "temple-pins") return;
      const matrices: Matrix4[] = [];
      for (let i = 0; i < mesh.count; i += 1) {
        const matrix = new Matrix4();
        mesh.getMatrixAt(i, matrix);
        matrices.push(matrix);
      }
      mesh.frustumCulled = false;
      this.rests.push({ mesh, matrices });
    });
    this.captured = true;
  }

  apply(timeSec: number, amount: number): void {
    if (!this.captured) return;
    const lift = smootherstep(0, 1, amount);
    for (const rest of this.rests) {
      for (let i = 0; i < rest.matrices.length; i += 1) {
        const matrix = rest.matrices[i]!;
        if (lift <= 1e-5) {
          rest.mesh.setMatrixAt(i, matrix);
          continue;
        }
        matrix.decompose(dummyPos, dummyQuat, dummyScale);
        const rise = (140 + hash01(i, 3) * 260) * lift;
        dummyPos.y += rise;
        dummyPos.x += Math.cos(timeSec * 0.08 + i) * 6 * lift;
        dummyPos.z += Math.sin(timeSec * 0.07 + i * 0.6) * 6 * lift;
        spin.setFromAxisAngle(Y_AXIS, lift * (hash01(i, 8) - 0.5) * 0.8);
        dummyQuat.multiply(spin);
        next.compose(dummyPos, dummyQuat, dummyScale);
        rest.mesh.setMatrixAt(i, next);
      }
      rest.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  restore(): void {
    this.apply(0, 0);
  }
}
