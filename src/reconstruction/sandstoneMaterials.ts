import {
  CanvasTexture,
  Color,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeSandstoneTexture(): CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to create sandstone texture canvas");
  }

  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const n =
        hash2(x * 0.07, y * 0.07) * 0.55 +
        hash2(x * 0.21, y * 0.19) * 0.3 +
        hash2(x * 0.63, y * 0.57) * 0.15;
      const cavity = hash2(x * 0.11 + 8, y * 0.11) > 0.82 ? 0.78 : 1;
      const warmth = 0.9 + n * 0.18;
      const i = (y * size + x) * 4;
      image.data[i] = Math.round(168 * warmth * cavity);
      image.data[i + 1] = Math.round(132 * warmth * cavity);
      image.data[i + 2] = Math.round(92 * (0.92 + n * 0.1) * cavity);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.anisotropy = 4;
  return texture;
}

export interface SandstoneMaterials {
  sandstone: MeshStandardMaterial;
  sandstoneDark: MeshStandardMaterial;
  laterite: MeshStandardMaterial;
  roof: MeshStandardMaterial;
  dispose: () => void;
}

export function createSandstoneMaterials(): SandstoneMaterials {
  const map = makeSandstoneTexture();

  const sandstone = new MeshStandardMaterial({
    color: new Color("#c4a06a"),
    map,
    roughness: 0.88,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const sandstoneDark = new MeshStandardMaterial({
    color: new Color("#9a7548"),
    map,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const laterite = new MeshStandardMaterial({
    color: new Color("#8a5340"),
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roof = new MeshStandardMaterial({
    color: new Color("#b08958"),
    map,
    roughness: 0.8,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  return {
    sandstone,
    sandstoneDark,
    laterite,
    roof,
    dispose: () => {
      map.dispose();
      sandstone.dispose();
      sandstoneDark.dispose();
      laterite.dispose();
      roof.dispose();
    },
  };
}
