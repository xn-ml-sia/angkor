import { Group, Mesh, Vector3 } from "three";
import {
  createBalusterWindowPrototype,
  disposeBalusterWindowPrototype,
  type BalusterCount,
  type BalusterWindowPrototype,
} from "./balusterWindow";
import {
  boxGeometry,
  chamferedPillarGeometry,
  latheGeometry,
  lotusCollarProfile,
  mergeParts,
  translatePart,
  type GeometryPart,
} from "./geometry";
import type { KitMaterials } from "./materials";

export const GALLERY_BAY = {
  pitchM: 3.15,
  corridorWidthM: 2.45,
  innerWallThicknessM: 0.7,
  wallHeightM: 3.55,
  floorOverlapM: 0.05,
  vaultOverlapM: 0.06,
} as const;

export interface GalleryBayOptions {
  pitchM?: number;
  corridorWidthM?: number;
  balusterCount?: BalusterCount;
  radialSegments?: number;
}

export interface GalleryBayPrototype {
  carved: ReturnType<typeof mergeParts>;
  ashlar: ReturnType<typeof mergeParts>;
  dark: ReturnType<typeof mergeParts>;
  flagstone: ReturnType<typeof mergeParts>;
  roof: ReturnType<typeof mergeParts>;
  relief: ReturnType<typeof mergeParts>;
  window: BalusterWindowPrototype;
  pitchM: number;
  corridorWidthM: number;
  windowX: number;
  vaultTopY: number;
}

function lotusBaseParts(x: number, z: number, half: number): GeometryPart[] {
  return [
    translatePart(boxGeometry(half * 2.45, 0.07, half * 2.45), x, 0.035, z),
    translatePart(boxGeometry(half * 2.18, 0.06, half * 2.18), x, 0.1, z),
    {
      geometry: latheGeometry(lotusCollarProfile(half * 1.15, 0.12), 14),
      position: new Vector3(x, 0.13, z),
    },
  ];
}

function lotusCapitalParts(
  x: number,
  y: number,
  z: number,
  half: number,
): GeometryPart[] {
  return [
    {
      geometry: latheGeometry(lotusCollarProfile(half * 1.12, 0.11), 14),
      position: new Vector3(x, y, z),
    },
    translatePart(boxGeometry(half * 2.2, 0.06, half * 2.2), x, y + 0.14, z),
    translatePart(boxGeometry(half * 2.48, 0.07, half * 2.48), x, y + 0.205, z),
  ];
}

function addCorbelVaultParts(
  carved: GeometryPart[],
  length: number,
  innerHalf: number,
  springY: number,
): number {
  const courses = 6;
  const thickness = 0.24;
  const projection = 0.175;
  let y = springY;
  for (let i = 0; i < courses; i += 1) {
    const reach = (i + 1) * projection;
    const leftOuter = -innerHalf - 0.12;
    const leftInner = -innerHalf + reach + 0.02;
    const leftWidth = leftInner - leftOuter;
    carved.push(
      translatePart(
        boxGeometry(leftWidth, thickness, length),
        (leftOuter + leftInner) * 0.5,
        y + thickness * 0.5,
        0,
      ),
    );
    carved.push(
      translatePart(
        boxGeometry(0.08, 0.06, length),
        leftInner - 0.02,
        y - 0.005,
        0,
      ),
    );
    const rightOuter = innerHalf + 0.12;
    const rightInner = innerHalf - reach - 0.02;
    const rightWidth = rightOuter - rightInner;
    carved.push(
      translatePart(
        boxGeometry(rightWidth, thickness, length),
        (rightOuter + rightInner) * 0.5,
        y + thickness * 0.5,
        0,
      ),
    );
    carved.push(
      translatePart(
        boxGeometry(0.08, 0.06, length),
        rightInner + 0.02,
        y - 0.005,
        0,
      ),
    );
    y += thickness * 0.92;
  }

  const remaining = Math.max(0.28, (innerHalf - courses * projection) * 2);
  const capWidth = remaining + 0.28;
  carved.push(translatePart(boxGeometry(capWidth, 0.22, length + 0.04), 0, y + 0.08, 0));
  carved.push(translatePart(boxGeometry(capWidth * 0.72, 0.12, length + 0.02), 0, y + 0.24, 0));
  return y + 0.32;
}

function addHalfVaultEaveParts(
  ashlar: GeometryPart[],
  roof: GeometryPart[],
  length: number,
  startX: number,
  springY: number,
): void {
  const courses = 5;
  for (let i = 0; i < courses; i += 1) {
    const reach = 0.32 + i * 0.22;
    const y = springY - i * 0.1;
    ashlar.push(
      translatePart(boxGeometry(reach, 0.16, length), startX + reach * 0.5, y, 0),
    );
  }
  const eaveX = startX + 1.32;
  roof.push(translatePart(boxGeometry(0.24, 0.12, length + 0.08), eaveX, springY - 0.54, 0));

  const ridgeCount = 8;
  for (let i = 0; i < ridgeCount; i += 1) {
    const z = -length * 0.5 + (i + 0.5) * (length / ridgeCount);
    roof.push(
      translatePart(boxGeometry(1.46, 0.07, 0.08), startX + 0.74, springY - 0.16, z),
    );
  }
}

export function createGalleryBayPrototype(
  options: GalleryBayOptions = {},
): GalleryBayPrototype {
  const pitch = options.pitchM ?? GALLERY_BAY.pitchM;
  const corridor = options.corridorWidthM ?? GALLERY_BAY.corridorWidthM;
  const innerWallT = GALLERY_BAY.innerWallThicknessM;
  const wallH = GALLERY_BAY.wallHeightM;
  const length = pitch + GALLERY_BAY.floorOverlapM;
  const vaultLength = pitch + GALLERY_BAY.vaultOverlapM;
  const innerX = -(corridor * 0.5 + innerWallT * 0.5);
  const windowX = corridor * 0.5 + 0.18;
  const pillarX = corridor * 0.5 - 0.08;
  const verandaX = windowX + 1.15;
  const window = createBalusterWindowPrototype({
    balusterCount: options.balusterCount ?? 7,
    radialSegments: options.radialSegments,
  });

  const flagstone: GeometryPart[] = [
    translatePart(
      boxGeometry(corridor + 0.42, 0.12, length),
      0,
      0.0,
      0,
    ),
    translatePart(boxGeometry(1.78, 0.12, length), verandaX, -0.01, 0),
    translatePart(
      boxGeometry(corridor + verandaX + 1.4, 0.08, length),
      0.55,
      -0.08,
      0,
    ),
  ];

  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(innerWallT, 3.85, length), innerX, 1.925, 0),
    translatePart(boxGeometry(0.38, 0.94, length), windowX, 0.47, 0),
    translatePart(boxGeometry(0.38, 0.72, length), windowX, wallH - 0.18, 0),
    translatePart(
      boxGeometry(0.38, wallH - 0.92, Math.max(0.42, pitch - 1.72)),
      windowX,
      0.94 + (wallH - 0.92) * 0.5,
      pitch * 0.5,
    ),
    translatePart(boxGeometry(0.52, wallH, 0.18), windowX, wallH * 0.5, -pitch * 0.5),
    translatePart(boxGeometry(0.52, wallH, 0.18), windowX, wallH * 0.5, pitch * 0.5),
  ];

  const carved: GeometryPart[] = [
    translatePart(boxGeometry(0.34, 0.16, vaultLength), innerX + 0.22, 3.5, 0),
    translatePart(boxGeometry(0.34, 0.16, vaultLength), windowX - 0.04, 3.5, 0),
    ...lotusBaseParts(pillarX, -pitch * 0.5, 0.24),
    {
      geometry: chamferedPillarGeometry(0.21, 2.95, 0.045),
      position: new Vector3(pillarX, 0.22, -pitch * 0.5),
    },
    ...lotusCapitalParts(pillarX, 3.17, -pitch * 0.5, 0.24),
    ...lotusBaseParts(verandaX, -pitch * 0.5, 0.18),
    {
      geometry: chamferedPillarGeometry(0.16, 2.35, 0.035),
      position: new Vector3(verandaX, 0.18, -pitch * 0.5),
    },
    ...lotusCapitalParts(verandaX, 2.53, -pitch * 0.5, 0.18),
  ];

  const vaultTop = addCorbelVaultParts(carved, vaultLength, corridor * 0.5, 3.58);

  const roof: GeometryPart[] = [];
  addHalfVaultEaveParts(ashlar, roof, vaultLength, windowX + 0.2, 3.48);
  const roofY = vaultTop + 0.16;
  roof.push(translatePart(boxGeometry(corridor + 1.5, 0.22, vaultLength + 0.04), 0.12, roofY, 0));
  roof.push(translatePart(boxGeometry(0.34, 0.24, vaultLength + 0.08), 0.12, roofY + 0.18, 0));
  carved.push(translatePart(boxGeometry(corridor + 0.2, 0.16, vaultLength + 0.04), 0, vaultTop - 0.04, 0));
  for (let i = 0; i < 7; i += 1) {
    const z = -pitch * 0.5 + (i + 0.5) * (pitch / 7);
    roof.push(translatePart(boxGeometry(corridor + 1.22, 0.06, 0.08), 0.12, roofY + 0.1, z));
  }

  const dark: GeometryPart[] = [
    translatePart(boxGeometry(0.08, 2.56, length - 0.08), innerX + innerWallT * 0.5 + 0.01, 1.48, 0),
  ];
  const relief: GeometryPart[] = [
    translatePart(boxGeometry(0.06, 2.4, length - 0.16), innerX + innerWallT * 0.5 + 0.06, 1.5, 0),
    translatePart(boxGeometry(0.16, 0.12, length - 0.1), innerX + innerWallT * 0.5 + 0.05, 0.2, 0),
    translatePart(boxGeometry(0.16, 0.12, length - 0.1), innerX + innerWallT * 0.5 + 0.05, 2.78, 0),
  ];

  return {
    carved: mergeParts(carved),
    ashlar: mergeParts(ashlar),
    dark: mergeParts(dark),
    flagstone: mergeParts(flagstone),
    roof: mergeParts(roof),
    relief: mergeParts(relief),
    window,
    pitchM: pitch,
    corridorWidthM: corridor,
    windowX,
    vaultTopY: vaultTop,
  };
}

export function createGalleryBay(
  materials: KitMaterials,
  options: GalleryBayOptions = {},
): Group {
  const prototype = createGalleryBayPrototype(options);
  const group = new Group();
  group.name = "gallery-bay";

  const add = (geometry: Mesh["geometry"], material: Mesh["material"]) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  add(prototype.flagstone, materials.flagstone);
  add(prototype.ashlar, materials.ashlar);
  add(prototype.carved, materials.carved);
  add(prototype.dark, materials.dark);
  add(prototype.roof, materials.roof);
  add(prototype.relief, materials.relief);

  const window = new Group();
  window.position.set(prototype.windowX, 0, 0);
  const addWindow = (geometry: Mesh["geometry"], material: Mesh["material"]) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    window.add(mesh);
  };
  addWindow(prototype.window.ashlar, materials.ashlar);
  addWindow(prototype.window.carved, materials.carved);
  addWindow(prototype.window.dark, materials.dark);
  addWindow(prototype.window.relief, materials.relief);
  group.add(window);
  return group;
}

export function disposeGalleryBayPrototype(prototype: GalleryBayPrototype): void {
  prototype.carved.dispose();
  prototype.ashlar.dispose();
  prototype.dark.dispose();
  prototype.flagstone.dispose();
  prototype.roof.dispose();
  prototype.relief.dispose();
  disposeBalusterWindowPrototype(prototype.window);
}
