import { Group, Mesh, Vector2, Vector3 } from "three";
import {
  boxGeometry,
  cylinderGeometry,
  flameAntefixGeometry,
  latheGeometry,
  lotusCollarProfile,
  mergeParts,
  sphereGeometry,
  translatePart,
  type GeometryPart,
} from "./geometry";
import type { KitMaterials } from "./materials";

export const NAGA_SEGMENT_LENGTH_M = 2.4;

export interface NagaSegmentPrototype {
  carved: ReturnType<typeof mergeParts>;
  ashlar: ReturnType<typeof mergeParts>;
  dark: ReturnType<typeof mergeParts>;
  lengthM: number;
}

export interface NagaTerminalPrototype {
  carved: ReturnType<typeof mergeParts>;
  ashlar: ReturnType<typeof mergeParts>;
  dark: ReturnType<typeof mergeParts>;
}

export interface LionPlinthPrototype {
  carved: ReturnType<typeof mergeParts>;
  ashlar: ReturnType<typeof mergeParts>;
  dark: ReturnType<typeof mergeParts>;
}

export function createNagaSegmentPrototype(
  lengthM = NAGA_SEGMENT_LENGTH_M,
): NagaSegmentPrototype {
  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(0.78, 0.32, lengthM + 0.06), 0, 0.16, 0),
    translatePart(boxGeometry(0.62, 0.2, lengthM + 0.04), 0, 0.4, 0),
    translatePart(boxGeometry(0.28, 0.78, 0.28), 0, 0.86, -lengthM * 0.5 + 0.18),
    translatePart(boxGeometry(0.28, 0.78, 0.28), 0, 0.86, lengthM * 0.5 - 0.18),
    translatePart(boxGeometry(0.46, 0.22, lengthM + 0.08), 0, 1.28, 0),
    translatePart(boxGeometry(0.34, 0.12, lengthM + 0.08), 0, 1.44, 0),
  ];

  const carved: GeometryPart[] = [
    {
      geometry: latheGeometry(lotusCollarProfile(0.16, 0.12), 10),
      position: new Vector3(0, 0.42, -lengthM * 0.5 + 0.16),
    },
    {
      geometry: latheGeometry(lotusCollarProfile(0.16, 0.12), 10),
      position: new Vector3(0, 0.42, lengthM * 0.5 - 0.16),
    },
    {
      geometry: latheGeometry(lotusCollarProfile(0.15, 0.1), 10),
      position: new Vector3(0, 1.08, -lengthM * 0.5 + 0.16),
    },
    {
      geometry: latheGeometry(lotusCollarProfile(0.15, 0.1), 10),
      position: new Vector3(0, 1.08, lengthM * 0.5 - 0.16),
    },
  ];

  const bulbCount = 5;
  for (let i = 0; i < bulbCount; i += 1) {
    const z = -lengthM * 0.5 + (i + 0.5) * (lengthM / bulbCount);
    carved.push({
      geometry: latheGeometry(lotusCollarProfile(0.11, 0.16), 10),
      position: new Vector3(0, 1.22, z),
    });
  }

  const dark: GeometryPart[] = [
    translatePart(boxGeometry(0.18, 0.08, lengthM), 0, 1.3, 0),
  ];

  return {
    carved: mergeParts(carved),
    ashlar: mergeParts(ashlar),
    dark: mergeParts(dark),
    lengthM,
  };
}

export function createNagaTerminalPrototype(): NagaTerminalPrototype {
  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(1.85, 0.48, 2.35), 0, 0.24, 0.15),
    translatePart(boxGeometry(1.45, 0.32, 1.85), 0, 0.62, 0.12),
    translatePart(boxGeometry(0.85, 1.15, 1.05), 0, 1.28, -0.18),
  ];

  const carved: GeometryPart[] = [
    {
      geometry: latheGeometry(
        [
          new Vector2(0.38, 0),
          new Vector2(0.48, 0.22),
          new Vector2(0.34, 0.55),
          new Vector2(0.44, 0.92),
          new Vector2(0.3, 1.25),
        ],
        14,
      ),
      position: new Vector3(0, 0.78, -0.08),
    },
    {
      geometry: sphereGeometry(0.52, 14),
      position: new Vector3(0, 2.15, 0.42),
      scale: new Vector3(1.35, 0.95, 1.55),
    },
    {
      geometry: cylinderGeometry(0.16, 0.28, 0.95, 12),
      position: new Vector3(0, 1.62, 0.08),
      rotationX: 0.62,
    },
  ];

  const heads = 7;
  for (let i = 0; i < heads; i += 1) {
    const t = i / (heads - 1);
    const angle = (t - 0.5) * 1.55;
    const radius = 1.15;
    const x = Math.sin(angle) * radius;
    const y = 2.55 + Math.cos(angle) * 0.28;
    const z = 0.62 + Math.cos(angle) * 0.32;
    carved.push({
      geometry: sphereGeometry(0.32, 12),
      position: new Vector3(x, y, z),
      scale: new Vector3(0.78, 1.35, 1.55),
    });
    carved.push({
      geometry: sphereGeometry(0.18, 10),
      position: new Vector3(x * 1.05, y + 0.32, z + 0.28),
      scale: new Vector3(0.75, 0.9, 1.25),
    });
    carved.push(
      translatePart(boxGeometry(0.08, 0.08, 0.16), x, y + 0.04, z + 0.38),
    );
    carved.push({
      geometry: flameAntefixGeometry(0.42, 0.16),
      position: new Vector3(x, y + 0.48, z + 0.05),
    });
  }

  const dark: GeometryPart[] = [
    translatePart(boxGeometry(1.05, 0.1, 1.25), 0, 0.82, 0.28),
    translatePart(boxGeometry(0.22, 0.12, 0.18), 0, 2.18, 0.92),
  ];

  return {
    carved: mergeParts(carved),
    ashlar: mergeParts(ashlar),
    dark: mergeParts(dark),
  };
}

export function createLionPlinthPrototype(): LionPlinthPrototype {
  const ashlar: GeometryPart[] = [
    translatePart(boxGeometry(1.15, 0.28, 1.15), 0, 0.14, 0),
    translatePart(boxGeometry(0.95, 0.22, 0.95), 0, 0.38, 0),
    translatePart(boxGeometry(0.78, 0.18, 0.78), 0, 0.57, 0),
  ];

  const carved: GeometryPart[] = [
    {
      geometry: sphereGeometry(0.28, 12),
      position: new Vector3(0, 1.12, -0.04),
      scale: new Vector3(1.25, 1.15, 1.55),
    },
    {
      geometry: sphereGeometry(0.28, 10),
      position: new Vector3(0, 1.48, 0.34),
      scale: new Vector3(0.95, 1.05, 0.95),
    },
    {
      geometry: latheGeometry(lotusCollarProfile(0.22, 0.16), 12),
      position: new Vector3(0, 1.08, 0.22),
    },
    translatePart(boxGeometry(0.12, 0.28, 0.16), -0.16, 0.78, 0.22),
    translatePart(boxGeometry(0.12, 0.28, 0.16), 0.16, 0.78, 0.22),
    translatePart(boxGeometry(0.12, 0.26, 0.16), -0.16, 0.76, -0.22),
    translatePart(boxGeometry(0.12, 0.26, 0.16), 0.16, 0.76, -0.22),
    {
      geometry: sphereGeometry(0.07, 8),
      position: new Vector3(-0.08, 1.22, 0.42),
    },
    {
      geometry: sphereGeometry(0.07, 8),
      position: new Vector3(0.08, 1.22, 0.42),
    },
  ];

  const dark: GeometryPart[] = [
    translatePart(boxGeometry(0.16, 0.08, 0.1), 0, 1.12, 0.46),
  ];

  return {
    carved: mergeParts(carved),
    ashlar: mergeParts(ashlar),
    dark: mergeParts(dark),
  };
}

function addMerged(
  group: Group,
  geometry: Mesh["geometry"],
  material: Mesh["material"],
): void {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

export function createNagaSegment(
  materials: KitMaterials,
  lengthM = NAGA_SEGMENT_LENGTH_M,
): Group {
  const prototype = createNagaSegmentPrototype(lengthM);
  const group = new Group();
  group.name = "naga-balustrade-segment";
  addMerged(group, prototype.ashlar, materials.ashlar);
  addMerged(group, prototype.carved, materials.carved);
  addMerged(group, prototype.dark, materials.dark);
  return group;
}

export function createNagaTerminal(materials: KitMaterials): Group {
  const prototype = createNagaTerminalPrototype();
  const group = new Group();
  group.name = "naga-terminal";
  addMerged(group, prototype.ashlar, materials.ashlar);
  addMerged(group, prototype.carved, materials.carved);
  addMerged(group, prototype.dark, materials.dark);
  return group;
}

export function createLionPlinth(materials: KitMaterials): Group {
  const prototype = createLionPlinthPrototype();
  const group = new Group();
  group.name = "lion-plinth";
  addMerged(group, prototype.ashlar, materials.ashlar);
  addMerged(group, prototype.carved, materials.carved);
  addMerged(group, prototype.dark, materials.dark);
  return group;
}

export function disposeNagaSegmentPrototype(prototype: NagaSegmentPrototype): void {
  prototype.carved.dispose();
  prototype.ashlar.dispose();
  prototype.dark.dispose();
}

export function disposeNagaTerminalPrototype(
  prototype: NagaTerminalPrototype,
): void {
  prototype.carved.dispose();
  prototype.ashlar.dispose();
  prototype.dark.dispose();
}

export function disposeLionPlinthPrototype(prototype: LionPlinthPrototype): void {
  prototype.carved.dispose();
  prototype.ashlar.dispose();
  prototype.dark.dispose();
}
