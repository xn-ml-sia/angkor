import {
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
} from "three";
import type { WatQuality } from "../host";
import type { SkyPalette } from "./palette";

interface CloudCluster {
  group: Group;
  restY: number;
  phase: number;
  idle: boolean;
}

export interface PaintedClouds {
  group: Group;
  apply: (palette: SkyPalette, moodClouds: number, time: number) => void;
  dispose: () => void;
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function cloudBudget(quality: WatQuality): number {
  if (quality === "lite") return 6;
  if (quality === "balanced") return 8;
  return 10;
}

export function createPaintedClouds(quality: WatQuality, groundY: number): PaintedClouds {
  const group = new Group();
  group.name = "warmwat-painted-clouds";

  const material = new MeshBasicMaterial({
    color: 0xf4efe4,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    fog: true,
  });

  const geometry = new IcosahedronGeometry(1, 0);
  const clusters: CloudCluster[] = [];
  const count = cloudBudget(quality);

  for (let i = 0; i < count; i += 1) {
    const cluster = new Group();
    const blobs = 5 + Math.floor(hash(i + 2) * 3);
    const angle = hash(i + 11) * Math.PI * 2;
    const radius = 780 + hash(i + 19) * 860;
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    const cy = groundY + 78 + hash(i + 29) * 54;

    for (let k = 0; k < blobs; k += 1) {
      const mesh = new Mesh(geometry, material);
      const ox = (hash(i * 17 + k) - 0.5) * 86;
      const oy = (hash(i * 23 + k + 4) - 0.35) * 18;
      const oz = (hash(i * 31 + k + 8) - 0.5) * 48;
      const scale = 26 + hash(i * 41 + k) * 30;
      mesh.position.set(ox, oy, oz);
      mesh.scale.set(scale * 1.45, scale * 0.78, scale * 1.05);
      mesh.rotation.set(hash(k + i) * 0.6, hash(k + 9) * 3.0, hash(k + 3) * 0.4);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.raycast = () => {};
      cluster.add(mesh);
    }

    cluster.position.set(cx, cy, cz);
    group.add(cluster);
    clusters.push({
      group: cluster,
      restY: cy,
      phase: hash(i + 5) * Math.PI * 2,
      idle: i < 4,
    });
  }

  const painted = new Color();

  return {
    group,
    apply: (palette, moodClouds, time) => {
      const idle = moodClouds < 0.02;
      painted.copy(palette.cloudShade).lerp(palette.cloudLit, idle ? 0.72 : 0.58);
      material.color.copy(painted);
      const nightWash = palette.starAmount;
      material.opacity = idle ? 0.16 : nightWash > 0.45 ? 0 : 0.5 + moodClouds * 0.28;
      for (const cluster of clusters) {
        cluster.group.visible = nightWash > 0.45 ? false : idle ? cluster.idle : true;
        if (!cluster.group.visible) continue;
        cluster.group.position.y =
          cluster.restY + Math.sin(time * 0.18 + cluster.phase) * (idle ? 1.4 : 3.2);
        cluster.group.rotation.y = time * 0.012 + cluster.phase;
      }
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
