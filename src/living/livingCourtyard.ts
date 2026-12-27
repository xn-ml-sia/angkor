import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Raycaster,
  Vector3,
} from "three";
import { landmarkScenePosition } from "../geo/coordinates";
import { courtyardDeckY } from "../geo/elevation";
import { createCloth, type LivingCloth } from "./cloth";
import { createGrassField } from "./grassField";
import type { WindField } from "./windField";

export interface LivingCourtyard {
  group: Group;
  origin: Vector3;
  update: (dt: number, wind: WindField) => void;
  reset: () => void;
  setGroundY: (groundY: number) => void;
  snapToTerrain: (terrainRoot: Object3D) => boolean;
  tryBeginPull: (point: Vector3) => boolean;
  dragPull: (point: Vector3) => void;
  endPull: () => void;
  dispose: () => void;
}

export function createLivingCourtyard(): LivingCourtyard {
  const causeway = landmarkScenePosition("westernCauseway");
  const westGate = landmarkScenePosition("westGate");
  const origin = causeway.clone().lerp(westGate, 0.42);
  origin.y = courtyardDeckY();

  const group = new Group();
  group.name = "living-courtyard";
  group.position.copy(origin);

  const localOrigin = new Vector3(0, 0, 0);
  const grass = createGrassField(localOrigin);
  group.add(grass.mesh);

  const soil = new Mesh(
    new PlaneGeometry(12.2, 9.0),
    new MeshStandardMaterial({
      color: "#8a7048",
      roughness: 0.95,
      metalness: 0,
      flatShading: true,
    }),
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.01;
  soil.receiveShadow = true;
  group.add(soil);

  const postMaterial = new MeshStandardMaterial({
    color: "#7a5a3c",
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const posts: Mesh[] = [];
  const postPositions = [
    new Vector3(-3.3, 1.35, -2.4),
    new Vector3(3.3, 1.35, -2.4),
    new Vector3(-2.4, 1.2, 2.5),
    new Vector3(2.5, 1.2, 2.55),
  ];
  for (const position of postPositions) {
    const post = new Mesh(new CylinderGeometry(0.07, 0.09, 2.7, 6), postMaterial);
    post.position.copy(position);
    post.castShadow = true;
    post.receiveShadow = true;
    posts.push(post);
    group.add(post);
  }

  const cloths: LivingCloth[] = [
    createCloth({
      width: 1.7,
      height: 1.35,
      cols: 12,
      rows: 10,
      color: "#f3ead7",
      origin: new Vector3(-1.7, 2.45, -2.4),
      worldOffset: origin,
    }),
    createCloth({
      width: 1.55,
      height: 1.28,
      cols: 12,
      rows: 10,
      color: "#e2a12a",
      origin: new Vector3(0.15, 2.42, -2.38),
      worldOffset: origin,
    }),
    createCloth({
      width: 1.45,
      height: 1.22,
      cols: 11,
      rows: 10,
      color: "#b4332a",
      origin: new Vector3(1.9, 2.4, -2.36),
      worldOffset: origin,
    }),
    createCloth({
      width: 4.6,
      height: 0.42,
      cols: 18,
      rows: 5,
      color: "#c9842a",
      origin: new Vector3(0.05, 2.28, 2.52),
      worldOffset: origin,
    }),
  ];

  for (const cloth of cloths) {
    group.add(cloth.mesh);
  }

  let activeCloth: LivingCloth | null = null;

  return {
    group,
    origin,
    update: (dt, wind) => {
      grass.update(wind);
      for (const cloth of cloths) {
        cloth.update(dt, wind);
      }
    },
    reset: () => {
      for (const cloth of cloths) {
        cloth.reset();
      }
    },
    setGroundY: (groundY) => {
      origin.y = courtyardDeckY(groundY);
      group.position.y = origin.y;
    },
    snapToTerrain: (terrainRoot) => {
      const raycaster = new Raycaster();
      const start = origin.clone();
      start.y = 420;
      const wasVisible = terrainRoot.visible;
      terrainRoot.visible = true;
      terrainRoot.updateMatrixWorld(true);
      raycaster.set(start, new Vector3(0, -1, 0));
      raycaster.far = 700;
      const hits = raycaster.intersectObject(terrainRoot, true);
      terrainRoot.visible = wasVisible;
      if (hits.length === 0) {
        return false;
      }

      return true;
    },
    tryBeginPull: (point) => {
      for (const cloth of cloths) {
        if (cloth.beginPull(point)) {
          activeCloth = cloth;
          return true;
        }
      }
      return false;
    },
    dragPull: (point) => {
      activeCloth?.dragPull(point);
    },
    endPull: () => {
      activeCloth?.endPull();
      activeCloth = null;
    },
    dispose: () => {
      grass.dispose();
      soil.geometry.dispose();
      (soil.material as MeshStandardMaterial).dispose();
      postMaterial.dispose();
      for (const post of posts) {
        post.geometry.dispose();
      }
      for (const cloth of cloths) {
        cloth.dispose();
      }
    },
  };
}
