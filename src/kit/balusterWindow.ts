import { Group, Mesh, Vector2, Vector3 } from "three";
import {
  boxGeometry,
  latheGeometry,
  khmerBalusterProfile,
  mergeParts,
  translatePart,
  type GeometryPart,
} from "./geometry";
import type { KitMaterials } from "./materials";

export type BalusterCount = 5 | 7;

export interface BalusterWindowOptions {
  balusterCount?: BalusterCount;
  openingHeightM?: number;
  openingHalfZM?: number;
  radialSegments?: number;
}

export interface BalusterWindowPrototype {
  carved: ReturnType<typeof mergeParts>;
  ashlar: ReturnType<typeof mergeParts>;
  dark: ReturnType<typeof mergeParts>;
  relief: ReturnType<typeof mergeParts>;
  sillY: number;
  openingHeightM: number;
  openingHalfZM: number;
}

const DEFAULT_OPENING_H = 1.72;
const DEFAULT_OPENING_HALF_Z = 0.78;
const SILL_Y = 0.98;

function colonnetteProfile(height: number): Vector2[] {
  return [
    new Vector2(0.055, 0),
    new Vector2(0.07, 0.04),
    new Vector2(0.048, 0.1),
    new Vector2(0.042, height - 0.12),
    new Vector2(0.068, height - 0.04),
    new Vector2(0.05, height),
  ];
}

export function createBalusterWindowPrototype(
  options: BalusterWindowOptions = {},
): BalusterWindowPrototype {
  const count = options.balusterCount ?? 7;
  const openingH = options.openingHeightM ?? DEFAULT_OPENING_H;
  const openingHalfZ = options.openingHalfZM ?? DEFAULT_OPENING_HALF_Z;
  const radial = options.radialSegments ?? 22;
  const colonnetteSegments = Math.max(8, Math.round(radial * 0.55));
  const recess = 0.22;
  const jamb = 0.16;

  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(0.34, 0.06, openingHalfZ * 2 + 0.36), -0.04, SILL_Y + 0.02, 0),
    translatePart(
      boxGeometry(0.22, openingH + 0.16, jamb),
      -0.02,
      SILL_Y + openingH * 0.5,
      -openingHalfZ - jamb * 0.5,
    ),
    translatePart(
      boxGeometry(0.22, openingH + 0.16, jamb),
      -0.02,
      SILL_Y + openingH * 0.5,
      openingHalfZ + jamb * 0.5,
    ),
    translatePart(boxGeometry(0.4, 0.2, openingHalfZ * 2 + 0.62), 0, SILL_Y + openingH + 0.1, 0),
    translatePart(boxGeometry(0.18, 0.08, 0.22), -0.08, SILL_Y + openingH + 0.12, 0),
    translatePart(boxGeometry(0.3, 0.15, 1.62), 0.02, SILL_Y + openingH + 0.4, 0),
    translatePart(boxGeometry(0.26, 0.13, 1.24), 0.03, SILL_Y + openingH + 0.54, 0),
    translatePart(boxGeometry(0.22, 0.12, 0.88), 0.04, SILL_Y + openingH + 0.665, 0),
    translatePart(boxGeometry(0.14, 0.1, 0.24), 0.06, SILL_Y + openingH + 0.885, 0),
  ];

  const dark: GeometryPart[] = [
    translatePart(boxGeometry(0.46, 0.14, openingHalfZ * 2 + 0.48), 0, SILL_Y - 0.07, 0),
    translatePart(
      boxGeometry(0.12, openingH + 0.04, 0.08),
      -0.12,
      SILL_Y + openingH * 0.5,
      -openingHalfZ - 0.02,
    ),
    translatePart(
      boxGeometry(0.12, openingH + 0.04, 0.08),
      -0.12,
      SILL_Y + openingH * 0.5,
      openingHalfZ + 0.02,
    ),
    translatePart(boxGeometry(0.46, 0.07, openingHalfZ * 2 + 0.78), 0, SILL_Y + openingH + 0.235, 0),
    translatePart(boxGeometry(0.18, 0.11, 0.52), 0.05, SILL_Y + openingH + 0.78, 0),
  ];

  const carved: GeometryPart[] = [
    {
      geometry: latheGeometry(colonnetteProfile(openingH), colonnetteSegments),
      position: new Vector3(0.02, SILL_Y, -openingHalfZ - 0.2),
    },
    {
      geometry: latheGeometry(colonnetteProfile(openingH), colonnetteSegments),
      position: new Vector3(0.02, SILL_Y, openingHalfZ + 0.2),
    },
  ];

  const balusterH = openingH - 0.08;
  const span = openingHalfZ * 2 - 0.12;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const bz = -span * 0.5 + span * t;
    carved.push({
      geometry: latheGeometry(khmerBalusterProfile(balusterH), radial),
      position: new Vector3(-recess * 0.15, SILL_Y + 0.04, bz),
    });
  }

  const relief: GeometryPart[] = [
    translatePart(boxGeometry(0.08, 0.12, openingHalfZ * 2 + 0.5), -0.16, SILL_Y + openingH + 0.1, 0),
  ];

  return {
    carved: mergeParts(carved),
    ashlar: mergeParts(ashlar),
    dark: mergeParts(dark),
    relief: mergeParts(relief),
    sillY: SILL_Y,
    openingHeightM: openingH,
    openingHalfZM: openingHalfZ,
  };
}

export function createBalusterWindow(
  materials: KitMaterials,
  options: BalusterWindowOptions = {},
): Group {
  const prototype = createBalusterWindowPrototype(options);
  const group = new Group();
  group.name = "baluster-window";

  const add = (geometry: typeof prototype.carved, material: Mesh["material"]) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  add(prototype.ashlar, materials.ashlar);
  add(prototype.carved, materials.carved);
  add(prototype.dark, materials.dark);
  add(prototype.relief, materials.relief);
  return group;
}

export function disposeBalusterWindowPrototype(
  prototype: BalusterWindowPrototype,
): void {
  prototype.carved.dispose();
  prototype.ashlar.dispose();
  prototype.dark.dispose();
  prototype.relief.dispose();
}
