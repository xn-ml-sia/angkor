import type { MeshStandardMaterial } from "three";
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
  maps: SandstonePbrMaps;
  source: GalleryPbrMaterials;
  dispose: () => void;
}

export function createKitMaterials(): KitMaterials {
  const source = createGalleryPbrMaterials();
  source.roof.color.set(0xcbb089);
  source.roof.roughness = 0.9;
  source.stoneDark.color.set(0xd4c0a0);

  return {
    carved: source.dressed,
    ashlar: source.stone,
    flagstone: source.floor,
    roof: source.roof,
    relief: source.relief,
    dark: source.stoneDark,
    maps: source.maps,
    source,
    dispose: () => source.dispose(),
  };
}
