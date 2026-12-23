import {
  Group,
  Mesh,
  type BufferGeometry,
  type Material,
  type Object3D,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { assignMeterUvs, facetGeometry } from "../kit/geometry";

/**
 * Bake a mesh hierarchy into one Mesh per shared material so unique temple
 * masses (plinths, stairs, libraries) stay within the draw-call budget.
 */
export function mergeObjectByMaterial(root: Object3D, name: string): Group {
  root.updateMatrixWorld(true);
  const buckets = new Map<Material, BufferGeometry[]>();

  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const material = Array.isArray(mesh.material)
      ? mesh.material[0]
      : mesh.material;
    if (!material) return;
    const geometry = mesh.geometry.index
      ? mesh.geometry.toNonIndexed()
      : mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    assignMeterUvs(geometry);
    const list = buckets.get(material) ?? [];
    list.push(geometry);
    buckets.set(material, list);
  });

  const group = new Group();
  group.name = name;
  for (const [material, geometries] of buckets) {
    const merged = mergeGeometries(geometries, false);
    for (const geometry of geometries) geometry.dispose();
    if (!merged) continue;
    assignMeterUvs(merged);
    facetGeometry(merged);
    const mesh = new Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function disposeObjectGeometries(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh) mesh.geometry?.dispose();
  });
}
