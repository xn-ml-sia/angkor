import { Group, Mesh, type Material } from "three";
import { facetedBox, facetedCone, facetedCylinder, woodMaterial } from "./geom";

export interface BoatHull {
  group: Group;
  lengthM: number;
  beamM: number;
  dispose: () => void;
}

function mesh(geometry: ReturnType<typeof facetedBox>, material: Material): Mesh {
  const item = new Mesh(geometry, material);
  item.castShadow = true;
  item.receiveShadow = true;
  return item;
}

/** Faceted long wooden boat. Local +Z is the bow. Length is 8–12 m. */
export function createBoatHull(lengthM: number, tint: number): BoatHull {
  const length = Math.min(12, Math.max(8, lengthM));
  const beam = 1.55 + (length - 8) * 0.12;
  const group = new Group();
  group.name = "warmwat-boat-hull";

  const hullMat = woodMaterial(tint, 0.84);
  const trimMat = woodMaterial(0xc4a36a, 0.8);
  const darkMat = woodMaterial(0x5a3420, 0.9);
  const clothMat = woodMaterial(0xb55238, 0.78);

  const keel = mesh(facetedBox(beam * 0.42, 0.28, length * 0.78), darkMat);
  keel.position.set(0, 0.08, 0);
  group.add(keel);

  const body = mesh(facetedBox(beam, 0.62, length * 0.72), hullMat);
  body.position.set(0, 0.42, 0);
  group.add(body);

  const floor = mesh(facetedBox(beam * 0.72, 0.1, length * 0.58), trimMat);
  floor.position.set(0, 0.68, -0.1);
  group.add(floor);

  const bow = mesh(facetedCone(beam * 0.52, length * 0.22, 5), hullMat);
  bow.rotation.x = Math.PI * 0.5;
  bow.position.set(0, 0.5, length * 0.42);
  group.add(bow);

  const stern = mesh(facetedBox(beam * 0.78, 0.7, length * 0.12), hullMat);
  stern.position.set(0, 0.5, -length * 0.4);
  group.add(stern);

  const prow = mesh(facetedBox(0.16, 0.85, 0.16), trimMat);
  prow.position.set(0, 0.95, length * 0.48);
  group.add(prow);

  for (const z of [-length * 0.18, length * 0.12]) {
    const thwart = mesh(facetedBox(beam * 0.78, 0.1, 0.28), trimMat);
    thwart.position.set(0, 0.78, z);
    group.add(thwart);
  }

  const mast = mesh(facetedCylinder(0.06, 0.08, 2.4, 5), darkMat);
  mast.position.set(0, 1.85, -0.2);
  group.add(mast);

  const cloth = mesh(facetedBox(0.08, 1.15, 1.55), clothMat);
  cloth.position.set(0.12, 1.95, 0.35);
  group.add(cloth);

  return {
    group,
    lengthM: length,
    beamM: beam,
    dispose: () => {
      group.traverse((object) => {
        const item = object as Mesh;
        if (item.isMesh) item.geometry.dispose();
      });
      hullMat.dispose();
      trimMat.dispose();
      darkMat.dispose();
      clothMat.dispose();
    },
  };
}
