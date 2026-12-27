import {
  Box3,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Raycaster,
  Vector3,
  type Camera,
  type Object3D,
  type Scene,
  type WebGLRenderer,
} from "three";
import { ANGKOR_TEMPLES, ANGKOR_TEMPLE_COUNT } from "../data/angkorTemples";
import { ANGKOR_WAT_ANCHOR } from "../geo/landmarks";
import { wgs84ToScene } from "../geo/coordinates";
import type { LowPolyWorld } from "../lowpoly/world";
import type { ParkWorld } from "../park/parkWorld";
import type { ReconstructionLayer } from "../reconstruction/reconstructionLayer";

export interface SceneProbeHost {
  scene: Scene;
  camera: Camera;
  renderer: WebGLRenderer;
  reconstruction: ReconstructionLayer;
  getPark: () => ParkWorld | null;
  lowpoly: LowPolyWorld;
  canvas: HTMLCanvasElement;
}

function requirePark(host: SceneProbeHost): ParkWorld {
  const park = host.getPark();
  if (!park) throw new Error("Park world is not loaded yet");
  return park;
}

export interface TempleInstanceSample {
  id: string;
  name: string;
  archetype: string;
  latDeg: number;
  lonDeg: number;
  cataloguePosition: [number, number, number];
  instancePosition: [number, number, number];
}

export interface InstancedTempleSample {
  meshName: string;
  index: number;
  templeId: string | null;
  position: [number, number, number];
  scale: [number, number, number];
}

export interface BoundsSample {
  name: string;
  min: [number, number, number];
  max: [number, number, number];
}

export interface TerrainSample {
  x: number;
  z: number;
  y: number | null;
  hitName: string | null;
}

export interface CanvasStats {
  width: number;
  height: number;
  meanLuma: number;
  variance: number;
  nearBlackRatio: number;
  uniqueishColors: number;
}

export interface DisplacementHandle {
  templeId: string;
  meshName: string;
  index: number;
  previous: number[];
}

const TERRAIN_NAME = /terrain|hill|baray|srah|jayatataka|river|water|moat|pond|causeway|landscape/i;
const SKIP_MESH = /pin|label|sky|swift|grass|lotus|cloth|canopy|foliage|tree|palm/i;

function toTuple(v: Vector3): [number, number, number] {
  return [v.x, v.y, v.z];
}

function isInstancedMesh(object: Object3D): object is InstancedMesh {
  return (object as InstancedMesh).isInstancedMesh === true;
}

function expandInstancedBounds(mesh: InstancedMesh, target: Box3): void {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const local = mesh.geometry.boundingBox;
  if (!local) return;
  const matrix = new Matrix4();
  const world = new Matrix4();
  const box = new Box3();
  for (let i = 0; i < mesh.count; i += 1) {
    mesh.getMatrixAt(i, matrix);
    world.multiplyMatrices(mesh.matrixWorld, matrix);
    box.copy(local).applyMatrix4(world);
    target.union(box);
  }
}

function collectBounds(root: Object3D, skip?: (object: Object3D) => boolean): Box3 {
  const bounds = new Box3();
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (skip?.(object)) return;
    if (isInstancedMesh(object)) {
      if (object.count > 0 && object.visible) expandInstancedBounds(object, bounds);
      return;
    }
    const mesh = object as Object3D & {
      isMesh?: boolean;
      geometry?: { boundingBox: Box3 | null; computeBoundingBox: () => void };
    };
    if (!mesh.isMesh || !mesh.geometry || !object.visible) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox) return;
    bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(object.matrixWorld));
  });
  return bounds;
}

function sampleInstancedTemples(park: ParkWorld): InstancedTempleSample[] {
  const samples: InstancedTempleSample[] = [];
  const matrix = new Matrix4();
  const position = new Vector3();
  const quaternion = new Quaternion();
  const scale = new Vector3();
  const byKind = new Map<string, typeof park.temples.instances>();

  for (const instance of park.temples.instances) {
    const list = byKind.get(instance.temple.archetype) ?? [];
    list.push(instance);
    byKind.set(instance.temple.archetype, list);
  }

  park.temples.group.updateMatrixWorld(true);
  park.temples.group.traverse((object) => {
    if (!isInstancedMesh(object) || object.name === "temple-pins") return;
    const kind = object.name.replace(/-(stone|roof|accent)$/, "");
    const items = byKind.get(kind) ?? [];
    for (let i = 0; i < object.count; i += 1) {
      object.getMatrixAt(i, matrix);
      matrix.decompose(position, quaternion, scale);
      object.localToWorld(position);
      samples.push({
        meshName: object.name,
        index: i,
        templeId: items[i]?.temple.id ?? null,
        position: toTuple(position),
        scale: [scale.x, scale.y, scale.z],
      });
    }
  });
  return samples;
}

function terrainRoots(host: SceneProbeHost): Object3D[] {
  return [host.lowpoly.group, requirePark(host).landscape.group];
}

function sampleTerrain(host: SceneProbeHost, x: number, z: number): TerrainSample {
  const raycaster = new Raycaster();
  const origin = new Vector3(x, 8000, z);
  const direction = new Vector3(0, -1, 0);
  raycaster.set(origin, direction);
  raycaster.far = 16000;

  const roots = terrainRoots(host);
  const previous = roots.map((root) => root.visible);
  for (const root of roots) root.visible = true;
  host.scene.updateMatrixWorld(true);

  const hits = roots.flatMap((root) => raycaster.intersectObject(root, true));
  roots.forEach((root, index) => {
    root.visible = previous[index] ?? root.visible;
  });

  const hit = hits.find((item) => {
    const name = item.object.name || item.object.parent?.name || "";
    if (SKIP_MESH.test(name)) return false;
    return TERRAIN_NAME.test(name) || item.object.type === "Mesh";
  });

  return {
    x,
    z,
    y: hit?.point.y ?? null,
    hitName: hit ? hit.object.name || hit.object.parent?.name || hit.object.type : null,
  };
}

function canvasStats(host: SceneProbeHost): CanvasStats {
  host.renderer.render(host.scene, host.camera);
  const source = host.canvas;
  const width = source.width;
  const height = source.height;
  const copy = document.createElement("canvas");
  copy.width = width;
  copy.height = height;
  const ctx = copy.getContext("2d", { willReadFrequently: true });
  if (!ctx || width === 0 || height === 0) {
    return {
      width,
      height,
      meanLuma: 0,
      variance: 0,
      nearBlackRatio: 1,
      uniqueishColors: 0,
    };
  }
  ctx.drawImage(source, 0, 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  let sum = 0;
  let sumSq = 0;
  let nearBlack = 0;
  const colors = new Set<number>();
  const pixels = width * height;
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sum += luma;
    sumSq += luma * luma;
    if (luma < 8) nearBlack += 1;
    colors.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
  }
  const samples = Math.ceil(pixels / 4);
  const mean = sum / samples;
  return {
    width,
    height,
    meanLuma: mean,
    variance: sumSq / samples - mean * mean,
    nearBlackRatio: nearBlack / samples,
    uniqueishColors: colors.size,
  };
}

export function attachSceneProbe(host: SceneProbeHost): void {
  let displacement: DisplacementHandle | null = null;

  const api = {
    catalogueCount: ANGKOR_TEMPLE_COUNT,
    anchor: { ...ANGKOR_WAT_ANCHOR },
    getTempleInstances: (): TempleInstanceSample[] =>
      requirePark(host).temples.instances.map((instance) => {
        const catalogue = wgs84ToScene({
          latDeg: instance.temple.latDeg,
          lonDeg: instance.temple.lonDeg,
        });
        return {
          id: instance.temple.id,
          name: instance.temple.name,
          archetype: instance.temple.archetype,
          latDeg: instance.temple.latDeg,
          lonDeg: instance.temple.lonDeg,
          cataloguePosition: toTuple(catalogue),
          instancePosition: toTuple(instance.position),
        };
      }),
    getCatalogue: () =>
      ANGKOR_TEMPLES.map((temple) => ({
        id: temple.id,
        name: temple.name,
        latDeg: temple.latDeg,
        lonDeg: temple.lonDeg,
        archetype: temple.archetype,
      })),
    getInstancedTemples: () => sampleInstancedTemples(requirePark(host)),
    getHeroBounds: (): BoundsSample => {
      const bounds = collectBounds(host.reconstruction.temple.group);
      return {
        name: "full-temple-complex",
        min: toTuple(bounds.min),
        max: toTuple(bounds.max),
      };
    },
    getMassingBounds: (): BoundsSample => {
      const bounds = collectBounds(host.reconstruction.massing.group);
      return {
        name: "temple-massing",
        min: toTuple(bounds.min),
        max: toTuple(bounds.max),
      };
    },
    getParkTempleBounds: (): BoundsSample[] => {
      const samples: BoundsSample[] = [];
      const matrix = new Matrix4();
      const world = new Matrix4();
      const park = requirePark(host);
      park.temples.group.updateMatrixWorld(true);
      const stoneMeshes: InstancedMesh[] = [];
      park.temples.group.traverse((object) => {
        if (isInstancedMesh(object) && object.name.endsWith("-stone")) {
          stoneMeshes.push(object);
        }
      });
      const byKind = new Map<string, typeof park.temples.instances>();
      for (const instance of park.temples.instances) {
        const list = byKind.get(instance.temple.archetype) ?? [];
        list.push(instance);
        byKind.set(instance.temple.archetype, list);
      }
      for (const mesh of stoneMeshes) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const local = mesh.geometry.boundingBox;
        if (!local) continue;
        const kind = mesh.name.replace(/-stone$/, "");
        const items = byKind.get(kind) ?? [];
        for (let i = 0; i < mesh.count; i += 1) {
          mesh.getMatrixAt(i, matrix);
          world.multiplyMatrices(mesh.matrixWorld, matrix);
          const box = local.clone().applyMatrix4(world);
          samples.push({
            name: items[i]?.temple.id ?? `${mesh.name}#${i}`,
            min: toTuple(box.min),
            max: toTuple(box.max),
          });
        }
      }
      return samples;
    },
    sampleTerrain: (x: number, z: number) => sampleTerrain(host, x, z),
    debugTerrainHits: (x: number, z: number) => {
      const raycaster = new Raycaster();
      raycaster.set(new Vector3(x, 8000, z), new Vector3(0, -1, 0));
      raycaster.far = 16000;
      const roots = terrainRoots(host);
      const previous = roots.map((root) => root.visible);
      for (const root of roots) root.visible = true;
      host.scene.updateMatrixWorld(true);
      const hits = roots.flatMap((root) => raycaster.intersectObject(root, true)).map((hit) => ({
        name: hit.object.name || hit.object.parent?.name || hit.object.type,
        y: hit.point.y,
        visible: hit.object.visible,
      }));
      roots.forEach((root, index) => {
        root.visible = previous[index] ?? root.visible;
      });
      return hits;
    },
    getGroundY: () => host.reconstruction.groundY,
    getLayerMode: () => host.reconstruction.getMode(),
    massingVisible: () => host.reconstruction.massing.group.visible,
    heroVisible: () => host.reconstruction.temple.group.visible,
    canvasStats: () => canvasStats(host),
    displaceTempleForSelfTest: (templeId: string, dy: number): DisplacementHandle => {
      api.restoreSelfTestDisplacement();
      const instanced = sampleInstancedTemples(requirePark(host)).find(
        (sample) => sample.templeId === templeId && sample.meshName.endsWith("-stone"),
      );
      if (!instanced) {
        throw new Error(`No instanced stone mesh found for ${templeId}`);
      }
      const mesh = requirePark(host).temples.group.getObjectByName(instanced.meshName);
      if (!mesh || !isInstancedMesh(mesh)) {
        throw new Error(`Mesh ${instanced.meshName} is missing`);
      }
      const matrix = new Matrix4();
      mesh.getMatrixAt(instanced.index, matrix);
      const previous = Array.from(matrix.elements);
      const position = new Vector3();
      const quaternion = new Quaternion();
      const scale = new Vector3();
      matrix.decompose(position, quaternion, scale);
      position.y += dy;
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(instanced.index, matrix);
      mesh.instanceMatrix.needsUpdate = true;
      displacement = {
        templeId,
        meshName: instanced.meshName,
        index: instanced.index,
        previous,
      };
      return displacement;
    },
    restoreSelfTestDisplacement: () => {
      if (!displacement) return;
      const mesh = requirePark(host).temples.group.getObjectByName(displacement.meshName);
      if (mesh && isInstancedMesh(mesh)) {
        const matrix = new Matrix4();
        matrix.fromArray(displacement.previous);
        mesh.setMatrixAt(displacement.index, matrix);
        mesh.instanceMatrix.needsUpdate = true;
      }
      displacement = null;
    },
  };

  (window as Window & { __ANGKOR_QA__?: typeof api }).__ANGKOR_QA__ = api;
}
