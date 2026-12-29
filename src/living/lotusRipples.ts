import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
} from "three";
import { BAKED_ELEVATION } from "../geo/elevation";

export interface LotusRipples {
  group: Group;
  setWaterY: (waterY: number) => void;
  setRain: (rain: number) => void;
  update: (time: number) => void;
  dispose: () => void;
}

export function createLotusRipples(origins: Vector3[]): LotusRipples {
  const group = new Group();
  group.name = "lotus-ripples";
  const geometry = new RingGeometry(0.18, 0.28, 12);
  geometry.rotateX(-Math.PI / 2);
  const material = new MeshBasicMaterial({
    color: 0xd7efe8,
    transparent: true,
    opacity: 0.28,
    side: DoubleSide,
    depthWrite: false,
  });

  const rings: Mesh[] = [];
  const count = Math.min(origins.length, 36);
  for (let i = 0; i < count; i += 1) {
    const origin = origins[i];
    if (!origin) continue;
    const mesh = new Mesh(geometry, material);
    mesh.position.set(origin.x, BAKED_ELEVATION.waterY + 0.06, origin.z);
    mesh.renderOrder = 3;
    mesh.userData.phase = i * 0.37;
    rings.push(mesh);
    group.add(mesh);
  }

  let waterY = BAKED_ELEVATION.waterY;
  let rain = 0;

  return {
    group,
    setWaterY: (next) => {
      waterY = next;
      for (const ring of rings) {
        ring.position.y = waterY + 0.06;
      }
    },
    setRain: (next) => {
      rain = next;
      material.opacity = 0.28 + rain * 0.34;
    },
    update: (time) => {
      for (const ring of rings) {
        const phase = (time * (0.35 + rain * 0.85) + (ring.userData.phase as number)) % 1;
        const scale = 0.6 + phase * (3.4 + rain * 2.2);
        ring.scale.setScalar(scale);
        ring.position.y = waterY + 0.06;
      }
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
