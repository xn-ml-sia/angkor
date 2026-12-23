import { Color, MeshStandardMaterial } from "three";

/**
 * Stylized low-poly Khmer sandstone library.
 * Flat-shaded, map-free facets catch directional sunlight without muddy
 * photo textures: warm ochre ashlar, cream carved stone, mossy laterite,
 * and terracotta-umber roofs.
 */
export interface KitMaterials {
  carved: MeshStandardMaterial;
  ashlar: MeshStandardMaterial;
  flagstone: MeshStandardMaterial;
  roof: MeshStandardMaterial;
  relief: MeshStandardMaterial;
  dark: MeshStandardMaterial;
  laterite: MeshStandardMaterial;
  dispose: () => void;
}

function stoneMaterial(
  color: number,
  roughness: number,
  polygonOffset = -1,
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: new Color(color),
    roughness,
    metalness: 0.02,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: polygonOffset,
    polygonOffsetUnits: polygonOffset,
  });
}

export function createKitMaterials(): KitMaterials {
  const carved = stoneMaterial(0xe6d0a4, 0.78);
  const ashlar = stoneMaterial(0xd4ae74, 0.84);
  const flagstone = stoneMaterial(0xc9a36c, 0.88);
  const roof = stoneMaterial(0xa85a38, 0.8, -2);
  const relief = stoneMaterial(0xcfa56a, 0.8, -2);
  const dark = stoneMaterial(0x8d6a45, 0.9);
  const laterite = stoneMaterial(0x8a5340, 0.92);
  laterite.color.offsetHSL(0.02, -0.04, -0.02);

  return {
    carved,
    ashlar,
    flagstone,
    roof,
    relief,
    dark,
    laterite,
    dispose: () => {
      carved.dispose();
      ashlar.dispose();
      flagstone.dispose();
      roof.dispose();
      relief.dispose();
      dark.dispose();
      laterite.dispose();
    },
  };
}
