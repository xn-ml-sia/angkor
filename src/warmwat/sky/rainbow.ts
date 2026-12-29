import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from "three";

const BANDS = [
  0xe24b4b, 0xe08a32, 0xe6d24a, 0x4caf62, 0x3d7edb, 0x3b4ea8, 0x7a4db5,
];

export interface RainbowArc {
  group: Group;
  apply: (amount: number, groundY: number, cameraPosition: Vector3) => void;
  dispose: () => void;
}

function buildBand(inner: number, outer: number, color: number): Mesh {
  const segments = 48;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const angle = Math.PI * t;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    positions.push(c * inner, s * inner, 0, c * outer, s * outer, 0);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  const material = new MeshBasicMaterial({
    color: new Color(color),
    transparent: true,
    opacity: 0,
    side: DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.raycast = () => {};
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}

export function createRainbow(): RainbowArc {
  const group = new Group();
  group.name = "warmwat-rainbow";
  group.visible = false;

  const meshes: Mesh[] = [];
  const radius = 1680;
  for (let i = 0; i < BANDS.length; i += 1) {
    const inner = radius + i * 22;
    const mesh = buildBand(inner, inner + 20, BANDS[i] ?? 0xffffff);
    meshes.push(mesh);
    group.add(mesh);
  }

  return {
    group,
    apply: (amount, groundY, cameraPosition) => {
      group.visible = amount > 0.02;
      group.position.set(0, groundY + 18, 0);
      group.rotation.y = Math.atan2(cameraPosition.x, cameraPosition.z);
      for (const mesh of meshes) {
        const material = mesh.material as MeshBasicMaterial;
        material.opacity = amount * 0.28;
      }
    },
    dispose: () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicMaterial).dispose();
      }
    },
  };
}
