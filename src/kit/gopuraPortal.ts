import { Group, Mesh, Vector2, Vector3 } from "three";
import {
  boxGeometry,
  flameAntefixGeometry,
  latheGeometry,
  mergeParts,
  translatePart,
  type GeometryPart,
} from "./geometry";
import type { KitMaterials } from "./materials";

export interface GopuraPortalPrototype {
  carved: ReturnType<typeof mergeParts>;
  ashlar: ReturnType<typeof mergeParts>;
  dark: ReturnType<typeof mergeParts>;
  relief: ReturnType<typeof mergeParts>;
  roof: ReturnType<typeof mergeParts>;
  widthM: number;
  heightM: number;
}

function colonnette(x: number, z: number, height: number): GeometryPart {
  return {
    geometry: latheGeometry(
      [
        new Vector2(0.09, 0),
        new Vector2(0.12, 0.08),
        new Vector2(0.08, 0.18),
        new Vector2(0.07, height - 0.2),
        new Vector2(0.11, height - 0.08),
        new Vector2(0.08, height),
      ],
      12,
    ),
    position: new Vector3(x, 0.42, z),
  };
}

export function createGopuraPortalPrototype(): GopuraPortalPrototype {
  const width = 11.2;
  const depth = 3.4;
  const pier = 1.85;
  const opening = 3.15;
  const height = 10.8;

  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(depth, 0.42, width + 0.8), 0, 0.21, 0),
    translatePart(boxGeometry(depth * 0.92, 0.28, width + 0.4), 0.04, 0.56, 0),
    translatePart(boxGeometry(depth * 0.78, height, pier), 0, height * 0.5 + 0.4, -(opening * 0.5 + pier * 0.5)),
    translatePart(boxGeometry(depth * 0.78, height, pier), 0, height * 0.5 + 0.4, opening * 0.5 + pier * 0.5),
    translatePart(boxGeometry(depth * 0.7, 0.55, opening + 0.4), 0.08, 3.55, 0),
    translatePart(boxGeometry(0.42, 3.15, 0.28), 0.55, 1.95, -opening * 0.5 + 0.08),
    translatePart(boxGeometry(0.42, 3.15, 0.28), 0.55, 1.95, opening * 0.5 - 0.08),
    translatePart(boxGeometry(depth * 0.55, 0.38, width * 0.92), 0.1, 4.05, 0),
    translatePart(boxGeometry(depth * 0.48, 0.32, width * 0.78), 0.16, 4.55, 0),
    translatePart(boxGeometry(depth * 0.4, 0.28, width * 0.62), 0.22, 5.05, 0),
    translatePart(boxGeometry(depth * 0.32, 0.26, width * 0.46), 0.28, 5.52, 0),
    translatePart(boxGeometry(depth * 0.24, 0.24, width * 0.3), 0.34, 5.96, 0),
    translatePart(boxGeometry(0.55, 1.15, 0.55), 0.2, 6.7, 0),
  ];

  const dark: GeometryPart[] = [
    translatePart(boxGeometry(0.18, 3.05, opening - 0.2), 0.72, 1.92, 0),
    translatePart(boxGeometry(depth * 0.5, 0.16, opening + 0.7), 0.12, 3.28, 0),
  ];

  const relief: GeometryPart[] = [
    translatePart(boxGeometry(0.16, 0.42, opening + 1.15), 0.62, 3.42, 0),
    translatePart(boxGeometry(0.12, 0.55, width * 0.7), 0.48, 4.28, 0),
    translatePart(boxGeometry(0.1, 0.38, width * 0.52), 0.52, 4.82, 0),
  ];

  const carved: GeometryPart[] = [
    colonnette(0.62, -opening * 0.5 - 0.22, 2.85),
    colonnette(0.62, opening * 0.5 + 0.22, 2.85),
    colonnette(0.48, -opening * 0.5 - 0.48, 2.85),
    colonnette(0.48, opening * 0.5 + 0.48, 2.85),
  ];

  const roof: GeometryPart[] = [];
  const crestCount = 9;
  for (let i = 0; i < crestCount; i += 1) {
    const t = i / (crestCount - 1);
    const z = -width * 0.38 + t * width * 0.76;
    const y = 6.15 + Math.sin(t * Math.PI) * 0.55;
    roof.push({
      geometry: flameAntefixGeometry(0.62, 0.22),
      position: new Vector3(0.42, y, z),
    });
  }
  roof.push({
    geometry: flameAntefixGeometry(0.95, 0.3),
    position: new Vector3(0.46, 7.15, 0),
  });

  return {
    carved: mergeParts(carved),
    ashlar: mergeParts(ashlar),
    dark: mergeParts(dark),
    relief: mergeParts(relief),
    roof: mergeParts(roof),
    widthM: width,
    heightM: height,
  };
}

export function createGopuraPortal(materials: KitMaterials): Group {
  const prototype = createGopuraPortalPrototype();
  const group = new Group();
  group.name = "gopura-portal";
  const add = (geometry: Mesh["geometry"], material: Mesh["material"]) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(prototype.ashlar, materials.ashlar);
  add(prototype.carved, materials.carved);
  add(prototype.dark, materials.dark);
  add(prototype.relief, materials.relief);
  add(prototype.roof, materials.roof);
  return group;
}

export function disposeGopuraPortalPrototype(
  prototype: GopuraPortalPrototype,
): void {
  prototype.carved.dispose();
  prototype.ashlar.dispose();
  prototype.dark.dispose();
  prototype.relief.dispose();
  prototype.roof.dispose();
}
