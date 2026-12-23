import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
} from "three";

export interface CrownRipple {
  group: Group;
  setCenter: (center: Vector3, waterY: number) => void;
  apply: (amount: number) => void;
  dispose: () => void;
}

export function createCrownRipple(): CrownRipple {
  const group = new Group();
  group.name = "film-crown-ripple";
  const geometry = new RingGeometry(0.8, 1.35, 24);
  geometry.rotateX(-Math.PI / 2);
  const material = new MeshBasicMaterial({
    color: 0xf0d3a0,
    transparent: true,
    opacity: 0,
    side: DoubleSide,
    depthWrite: false,
  });
  const ring = new Mesh(geometry, material);
  ring.renderOrder = 4;
  group.add(ring);
  group.visible = false;

  return {
    group,
    setCenter: (center, waterY) => {
      group.position.set(center.x, waterY + 0.08, center.z);
    },
    apply: (amount) => {
      const a = Math.max(0, Math.min(1, amount));
      group.visible = a > 0.01;
      const scale = 8 + (1 - a) * 86;
      ring.scale.setScalar(scale);
      material.opacity = a * 0.55;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
