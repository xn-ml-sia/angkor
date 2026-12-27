import {
  ConeGeometry,
  Group,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from "three";
import { BAKED_ELEVATION } from "../geo/elevation";
import { facetGeometry } from "../kit/geometry";
import type { WindField } from "./windField";

export interface SwiftFlock {
  group: Group;
  setCenter: (center: Vector3, groundY: number) => void;
  update: (time: number, wind: WindField) => void;
  dispose: () => void;
}

export function createSwiftFlock(count = 18): SwiftFlock {
  const geometry = new ConeGeometry(0.18, 0.85, 4);
  geometry.rotateX(Math.PI * 0.5);
  facetGeometry(geometry);
  const material = new MeshStandardMaterial({
    color: 0x2c2a28,
    roughness: 0.7,
    metalness: 0.04,
    flatShading: true,
  });
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.name = "bakan-swifts";
  mesh.castShadow = false;
  mesh.frustumCulled = false;

  const group = new Group();
  group.name = "swift-flock";
  group.add(mesh);

  const center = new Vector3();
  const dummy = new Object3D();
  let groundY = BAKED_ELEVATION.groundY;

  return {
    group,
    setCenter: (next, nextGround) => {
      center.copy(next);
      groundY = nextGround;
    },
    update: (time, wind) => {
      const breeze = wind.ambientStrength;
      for (let i = 0; i < count; i += 1) {
        const radius = 16 + (i % 5) * 3.4;
        const height = groundY + 46 + (i % 7) * 2.1;
        const speed = 0.55 + (i % 4) * 0.08 + breeze * 0.05;
        const angle = time * speed + i * 0.7;
        const bank = Math.sin(angle * 1.4) * 0.45;
        dummy.position.set(
          center.x + Math.cos(angle) * radius,
          height + Math.sin(angle * 2.1) * 1.4,
          center.z + Math.sin(angle) * radius * 0.86,
        );
        dummy.rotation.set(bank * 0.25, -angle + Math.PI * 0.5, bank);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
