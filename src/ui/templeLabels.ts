import { Vector3, type PerspectiveCamera } from "three";
import type { ParkTempleInstance } from "../park/temples";

export interface TempleLabels {
  root: HTMLElement;
  update: (
    camera: PerspectiveCamera,
    instances: ParkTempleInstance[],
    opacity: number,
    groundY: number,
  ) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

export function mountTempleLabels(host: HTMLElement): TempleLabels {
  const root = document.createElement("div");
  root.className = "temple-labels";
  host.append(root);
  const nodes = new Map<string, HTMLButtonElement>();
  const projected = new Vector3();

  return {
    root,
    update: (camera, instances, opacity, groundY) => {
      root.style.opacity = String(opacity);
      root.hidden = opacity < 0.04;
      camera.updateMatrixWorld(true);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      camera.updateProjectionMatrix();
      const width = host.clientWidth || window.innerWidth;
      const height = host.clientHeight || window.innerHeight;
      const placed: Array<{ x: number; y: number }> = [];
      const ordered = [...instances].sort(
        (a, b) => Number(b.temple.featured) - Number(a.temple.featured),
      );
      for (const instance of ordered) {
        let node = nodes.get(instance.temple.id);
        if (!node) {
          node = document.createElement("button");
          node.type = "button";
          node.className = instance.temple.featured ? "temple-label is-featured" : "temple-label";
          node.textContent = instance.temple.name;
          node.dataset.templeId = instance.temple.id;
          root.append(node);
          nodes.set(instance.temple.id, node);
        }
        projected.set(
          instance.position.x,
          groundY + instance.visitHeight,
          instance.position.z,
        );
        projected.project(camera);
        const visible =
          projected.z >= -1.01 &&
          projected.z <= 1.01 &&
          Math.abs(projected.x) < 1.2 &&
          Math.abs(projected.y) < 1.2;
        node.hidden = !visible;
        if (!visible) continue;
        const x = (projected.x * 0.5 + 0.5) * width;
        const y = (-projected.y * 0.5 + 0.5) * height;
        const crowded = placed.some(
          (other) => Math.abs(other.x - x) < 78 && Math.abs(other.y - y) < 18,
        );
        if (crowded && !instance.temple.featured) {
          node.hidden = true;
          continue;
        }
        placed.push({ x, y });
        node.style.transform = `translate(-50%, -120%) translate(${x}px, ${y}px)`;
      }
    },
    setVisible: (visible) => {
      root.hidden = !visible;
    },
    dispose: () => {
      root.remove();
    },
  };
}
