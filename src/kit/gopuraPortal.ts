import { Group, Mesh, Vector2, Vector3 } from "three";
import {
  boxGeometry,
  flameAntefixGeometry,
  latheGeometry,
  lotusCollarProfile,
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

function addPedimentTier(
  ashlar: GeometryPart[],
  relief: GeometryPart[],
  roof: GeometryPart[],
  y: number,
  width: number,
  depth: number,
  height: number,
  x: number,
): void {
  ashlar.push(translatePart(boxGeometry(depth, height, width), x, y, 0));
  relief.push(
    translatePart(boxGeometry(depth * 0.22, height * 0.42, width * 0.86), x + depth * 0.42, y, 0),
  );
  const flames = Math.max(3, Math.round(width / 1.15));
  for (let i = 0; i < flames; i += 1) {
    const t = flames === 1 ? 0.5 : i / (flames - 1);
    const z = -width * 0.46 + t * width * 0.92;
    roof.push({
      geometry: flameAntefixGeometry(0.48 + (1 - Math.abs(t - 0.5) * 1.4) * 0.18, 0.16),
      position: new Vector3(x + depth * 0.38, y + height * 0.42, z),
    });
  }
}

export function createGopuraPortalPrototype(): GopuraPortalPrototype {
  const width = 11.2;
  const depth = 3.4;
  const pier = 1.85;
  const opening = 3.15;
  const pierHeight = 3.55;
  const lintelY = 3.72;

  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(depth, 0.42, width + 0.8), 0, 0.21, 0),
    translatePart(boxGeometry(depth * 0.92, 0.28, width + 0.4), 0.04, 0.56, 0),
    translatePart(
      boxGeometry(depth * 0.78, pierHeight, pier),
      0,
      0.7 + pierHeight * 0.5,
      -(opening * 0.5 + pier * 0.5),
    ),
    translatePart(
      boxGeometry(depth * 0.78, pierHeight, pier),
      0,
      0.7 + pierHeight * 0.5,
      opening * 0.5 + pier * 0.5,
    ),
    translatePart(boxGeometry(0.42, 3.05, 0.28), 0.55, 1.92, -opening * 0.5 + 0.08),
    translatePart(boxGeometry(0.42, 3.05, 0.28), 0.55, 1.92, opening * 0.5 - 0.08),
    translatePart(boxGeometry(depth * 0.82, 0.42, opening + pier * 2 + 0.35), 0.04, lintelY, 0),
    translatePart(boxGeometry(depth * 0.74, 0.22, opening + pier * 2 + 0.7), 0.08, lintelY + 0.3, 0),
  ];

  const dark: GeometryPart[] = [
    translatePart(boxGeometry(0.18, 2.95, opening - 0.2), 0.72, 1.88, 0),
    translatePart(boxGeometry(depth * 0.5, 0.16, opening + 0.7), 0.12, 3.28, 0),
  ];

  const relief: GeometryPart[] = [
    translatePart(boxGeometry(0.16, 0.38, opening + 1.15), 0.62, lintelY - 0.08, 0),
  ];

  const carved: GeometryPart[] = [
    colonnette(0.62, -opening * 0.5 - 0.22, 2.85),
    colonnette(0.62, opening * 0.5 + 0.22, 2.85),
    colonnette(0.48, -opening * 0.5 - 0.48, 2.85),
    colonnette(0.48, opening * 0.5 + 0.48, 2.85),
  ];

  const roof: GeometryPart[] = [];
  const pedimentBase = lintelY + 0.48;
  addPedimentTier(ashlar, relief, roof, pedimentBase, width * 0.92, depth * 0.62, 0.42, 0.12);
  addPedimentTier(ashlar, relief, roof, pedimentBase + 0.46, width * 0.76, depth * 0.54, 0.38, 0.18);
  addPedimentTier(ashlar, relief, roof, pedimentBase + 0.88, width * 0.58, depth * 0.46, 0.34, 0.24);
  addPedimentTier(ashlar, relief, roof, pedimentBase + 1.26, width * 0.4, depth * 0.38, 0.3, 0.3);
  addPedimentTier(ashlar, relief, roof, pedimentBase + 1.6, width * 0.24, depth * 0.3, 0.26, 0.36);

  const crownY = pedimentBase + 1.92;
  ashlar.push(translatePart(boxGeometry(0.72, 0.28, 0.72), 0.28, crownY, 0));
  carved.push({
    geometry: latheGeometry(lotusCollarProfile(0.42, 0.28), 14),
    position: new Vector3(0.28, crownY + 0.12, 0),
  });
  carved.push({
    geometry: latheGeometry(
      [
        new Vector2(0.28, 0),
        new Vector2(0.34, 0.12),
        new Vector2(0.3, 0.28),
        new Vector2(0.18, 0.48),
        new Vector2(0.08, 0.68),
        new Vector2(0.03, 0.82),
      ],
      14,
    ),
    position: new Vector3(0.28, crownY + 0.28, 0),
  });
  roof.push({
    geometry: flameAntefixGeometry(0.72, 0.24),
    position: new Vector3(0.34, crownY + 1.02, 0),
  });

  return {
    carved: mergeParts(carved),
    ashlar: mergeParts(ashlar),
    dark: mergeParts(dark),
    relief: mergeParts(relief),
    roof: mergeParts(roof),
    widthM: width,
    heightM: crownY + 1.8,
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
