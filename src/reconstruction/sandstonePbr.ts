import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";

const MAP_SIZE = 1024;

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const a = hash2(x0, y0);
  const b = hash2(x0 + 1, y0);
  const c = hash2(x0, y0 + 1);
  const d = hash2(x0 + 1, y0 + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm(x: number, y: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise(x * freq, y * freq) * amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

function makeCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  image: ImageData;
} {
  const canvas = document.createElement("canvas");
  canvas.width = MAP_SIZE;
  canvas.height = MAP_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to create PBR sandstone canvas");
  }
  return { canvas, ctx, image: ctx.createImageData(MAP_SIZE, MAP_SIZE) };
}

function finishTexture(canvas: HTMLCanvasElement, srgb: boolean): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  if (srgb) {
    texture.colorSpace = SRGBColorSpace;
  }
  texture.needsUpdate = true;
  return texture;
}

interface StoneSample {
  albedoR: number;
  albedoG: number;
  albedoB: number;
  height: number;
  roughness: number;
  ao: number;
  moss: number;
}

function sampleKhmerSandstone(x: number, y: number): StoneSample {
  const u = x / MAP_SIZE;
  const v = y / MAP_SIZE;

  const courseH = 0.086;
  const course = Math.floor(v / courseH);
  const courseV = v / courseH - course;
  const blockW = 0.27 + hash2(course * 3.1, 2.7) * 0.08;
  const offset = (course % 2) * blockW * 0.5;
  const blockU = (u + offset) / blockW;
  const block = Math.floor(blockU);
  const localU = blockU - block;

  const jointU = Math.min(localU, 1 - localU);
  const jointV = Math.min(courseV, 1 - courseV);
  const joint = Math.min(jointU * blockW * 36, jointV * 28);
  const inJoint = joint < 1;

  const grain = fbm(u * 38, v * 38, 5);
  const fine = fbm(u * 140 + 9, v * 140 - 4, 3);
  const pit = fbm(u * 22 + 3.2, v * 22 - 1.4, 4);
  const weather = fbm(u * 6.5, v * 6.5, 4);
  const lichen = fbm(u * 11 + 18, v * 11 - 7, 4);
  const mossPatch =
    Math.max(0, lichen - 0.58) * 1.8 * (0.35 + weather * 0.65) * (inJoint ? 1.25 : 0.55);

  const blockTone = 0.94 + hash2(block + course * 17.2, course * 4.4) * 0.1;
  let height =
    0.52 +
    grain * 0.16 +
    fine * 0.1 -
    (inJoint ? (1 - joint) * 0.22 : 0) -
    Math.max(0, pit - 0.62) * 0.16;
  height *= inJoint ? 0.86 : 1;

  const warmth = 0.94 + grain * 0.1 + weather * 0.05;
  let r = 158 * warmth * blockTone;
  let g = 138 * warmth * blockTone;
  let b = 112 * (0.92 + grain * 0.07) * blockTone;

  if (inJoint) {
    r *= 0.86;
    g *= 0.84;
    b *= 0.8;
  }

  r = r * (1 - mossPatch) + 78 * mossPatch;
  g = g * (1 - mossPatch) + 92 * mossPatch;
  b = b * (1 - mossPatch) + 58 * mossPatch;

  const cavity = inJoint ? 0.42 + joint * 0.3 : 0.78 + grain * 0.18;
  const ao = Math.min(1, cavity * (1 - Math.max(0, pit - 0.7) * 0.45));
  const roughness = Math.min(
    0.98,
    0.72 + weather * 0.16 + (inJoint ? 0.12 : 0) + mossPatch * 0.08 - fine * 0.05,
  );

  return {
    albedoR: Math.max(0, Math.min(255, r)),
    albedoG: Math.max(0, Math.min(255, g)),
    albedoB: Math.max(0, Math.min(255, b)),
    height,
    roughness,
    ao,
    moss: mossPatch,
  };
}

export interface SandstonePbrMaps {
  map: CanvasTexture;
  normalMap: CanvasTexture;
  roughnessMap: CanvasTexture;
  aoMap: CanvasTexture;
  reliefMap: CanvasTexture;
  reliefNormalMap: CanvasTexture;
  dispose: () => void;
}

export function createSandstonePbrMaps(): SandstonePbrMaps {
  const albedo = makeCanvas();
  const normal = makeCanvas();
  const roughness = makeCanvas();
  const ao = makeCanvas();
  const relief = makeCanvas();
  const reliefNormal = makeCanvas();

  const heights = new Float32Array(MAP_SIZE * MAP_SIZE);
  const reliefHeights = new Float32Array(MAP_SIZE * MAP_SIZE);

  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const sample = sampleKhmerSandstone(x, y);
      const i = (y * MAP_SIZE + x) * 4;
      heights[y * MAP_SIZE + x] = sample.height;

      albedo.image.data[i] = Math.round(sample.albedoR);
      albedo.image.data[i + 1] = Math.round(sample.albedoG);
      albedo.image.data[i + 2] = Math.round(sample.albedoB);
      albedo.image.data[i + 3] = 255;

      const rough = Math.round(sample.roughness * 255);
      roughness.image.data[i] = rough;
      roughness.image.data[i + 1] = rough;
      roughness.image.data[i + 2] = rough;
      roughness.image.data[i + 3] = 255;

      const occ = Math.round(sample.ao * 255);
      ao.image.data[i] = occ;
      ao.image.data[i + 1] = occ;
      ao.image.data[i + 2] = occ;
      ao.image.data[i + 3] = 255;

      const u = x / MAP_SIZE;
      const v = y / MAP_SIZE;
      const scroll = Math.sin(u * Math.PI * 8) * Math.sin(v * Math.PI * 5);
      const lotus =
        Math.max(0, 1 - Math.hypot((u * 6) % 1 - 0.5, (v * 4) % 1 - 0.5) * 2.4);
      const figureBand = v > 0.18 && v < 0.82 ? 1 : 0.25;
      const carve =
        sample.height * 0.45 +
        figureBand * (0.18 + lotus * 0.42 + Math.max(0, scroll) * 0.16);
      reliefHeights[y * MAP_SIZE + x] = carve;

      const shade = 0.72 + carve * 0.38;
      relief.image.data[i] = Math.round(sample.albedoR * shade * 0.92);
      relief.image.data[i + 1] = Math.round(sample.albedoG * shade * 0.9);
      relief.image.data[i + 2] = Math.round(sample.albedoB * shade * 0.86);
      relief.image.data[i + 3] = 255;
    }
  }

  writeNormalMap(normal.image, heights, 3.4);
  writeNormalMap(reliefNormal.image, reliefHeights, 5.2);

  albedo.ctx.putImageData(albedo.image, 0, 0);
  normal.ctx.putImageData(normal.image, 0, 0);
  roughness.ctx.putImageData(roughness.image, 0, 0);
  ao.ctx.putImageData(ao.image, 0, 0);
  relief.ctx.putImageData(relief.image, 0, 0);
  reliefNormal.ctx.putImageData(reliefNormal.image, 0, 0);

  const maps: SandstonePbrMaps = {
    map: finishTexture(albedo.canvas, true),
    normalMap: finishTexture(normal.canvas, false),
    roughnessMap: finishTexture(roughness.canvas, false),
    aoMap: finishTexture(ao.canvas, false),
    reliefMap: finishTexture(relief.canvas, true),
    reliefNormalMap: finishTexture(reliefNormal.canvas, false),
    dispose: () => {
      maps.map.dispose();
      maps.normalMap.dispose();
      maps.roughnessMap.dispose();
      maps.aoMap.dispose();
      maps.reliefMap.dispose();
      maps.reliefNormalMap.dispose();
    },
  };
  return maps;
}

function writeNormalMap(
  image: ImageData,
  heights: Float32Array,
  strength: number,
): void {
  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const xm = heights[y * MAP_SIZE + ((x - 1 + MAP_SIZE) % MAP_SIZE)] ?? 0;
      const xp = heights[y * MAP_SIZE + ((x + 1) % MAP_SIZE)] ?? 0;
      const ym = heights[((y - 1 + MAP_SIZE) % MAP_SIZE) * MAP_SIZE + x] ?? 0;
      const yp = heights[((y + 1) % MAP_SIZE) * MAP_SIZE + x] ?? 0;
      const dx = (xm - xp) * strength;
      const dy = (ym - yp) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * MAP_SIZE + x) * 4;
      image.data[i] = Math.round((dx * inv * 0.5 + 0.5) * 255);
      image.data[i + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      image.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      image.data[i + 3] = 255;
    }
  }
}

export interface GalleryPbrMaterials {
  stone: MeshStandardMaterial;
  stoneDark: MeshStandardMaterial;
  relief: MeshStandardMaterial;
  roof: MeshStandardMaterial;
  maps: SandstonePbrMaps;
  dispose: () => void;
}

function applyMaps(
  material: MeshStandardMaterial,
  maps: SandstonePbrMaps,
  repeat: number,
  relief = false,
): void {
  const albedo = (relief ? maps.reliefMap : maps.map).clone();
  const normal = (relief ? maps.reliefNormalMap : maps.normalMap).clone();
  const rough = maps.roughnessMap.clone();
  const occ = maps.aoMap.clone();
  for (const texture of [albedo, normal, rough, occ]) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.needsUpdate = true;
  }
  material.map = albedo;
  material.normalMap = normal;
  material.roughnessMap = rough;
  material.aoMap = occ;
  material.normalScale.set(relief ? 1.35 : 1.05, relief ? 1.35 : 1.05);
  material.aoMapIntensity = 0.85;
}

export function createGalleryPbrMaterials(): GalleryPbrMaterials {
  const maps = createSandstonePbrMaps();

  const stone = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyMaps(stone, maps, 1.6);

  const stoneDark = new MeshStandardMaterial({
    color: 0xd8c4a4,
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyMaps(stoneDark, maps, 1.8);

  const relief = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyMaps(relief, maps, 1.15, true);

  const roof = new MeshStandardMaterial({
    color: 0xe6d3b0,
    roughness: 0.82,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyMaps(roof, maps, 2.2);

  return {
    stone,
    stoneDark,
    relief,
    roof,
    maps,
    dispose: () => {
      const textures: Texture[] = [];
      for (const material of [stone, stoneDark, relief, roof]) {
        if (material.map) textures.push(material.map);
        if (material.normalMap) textures.push(material.normalMap);
        if (material.roughnessMap) textures.push(material.roughnessMap);
        if (material.aoMap) textures.push(material.aoMap);
        material.dispose();
      }
      for (const texture of textures) texture.dispose();
      maps.dispose();
    },
  };
}
