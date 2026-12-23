import { MeshStandardMaterial } from "three";
import {
  createGalleryPbrMaterials,
  type GalleryPbrMaterials,
  type SandstonePbrMaps,
} from "../reconstruction/sandstonePbr";

/**
 * Unified weathered Khmer sandstone PBR library shared by every kit module.
 * Maps are the Step 3 procedural 1024 set: dressed turned stone, ashlar
 * masonry, worn flagstones, carved relief, and darker roof tile.
 */
export interface KitMaterials {
  carved: MeshStandardMaterial;
  ashlar: MeshStandardMaterial;
  flagstone: MeshStandardMaterial;
  roof: MeshStandardMaterial;
  relief: MeshStandardMaterial;
  dark: MeshStandardMaterial;
  laterite: MeshStandardMaterial;
  maps: SandstonePbrMaps;
  source: GalleryPbrMaterials;
  dispose: () => void;
}

export function createKitMaterials(): KitMaterials {
  const source = createGalleryPbrMaterials();
  source.roof.color.set(0xcbb089);
  source.roof.roughness = 0.9;
  source.stoneDark.color.set(0xd4c0a0);

  const laterite = new MeshStandardMaterial({
    color: 0xb56a4e,
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  laterite.map = source.stone.map;
  laterite.normalMap = source.stone.normalMap;
  laterite.roughnessMap = source.stone.roughnessMap;
  laterite.aoMap = source.stone.aoMap;
  laterite.normalScale.copy(source.stone.normalScale);
  laterite.aoMapIntensity = source.stone.aoMapIntensity;

  return {
    carved: source.dressed,
    ashlar: source.stone,
    flagstone: source.floor,
    roof: source.roof,
    relief: source.relief,
    dark: source.stoneDark,
    laterite,
    maps: source.maps,
    source,
    dispose: () => {
      laterite.dispose();
      source.dispose();
    },
  };
}
