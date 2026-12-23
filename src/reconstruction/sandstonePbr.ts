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
}

interface Grain {
  grain: number;
  fine: number;
  pit: number;
  weather: number;
  moss: number;
}

function sampleGrain(u: number, v: number): Grain {
  const grain = fbm(u * 46, v * 46, 5);
  const fine = fbm(u * 168 + 9, v * 168 - 4, 3);
  const pit = fbm(u * 18 + 3.2, v * 18 - 1.4, 4);
  const weather = fbm(u * 5.4, v * 5.4, 4);
  const lichen = fbm(u * 9.5 + 18, v * 9.5 - 7, 4);
  const moss =
    Math.max(0, lichen - 0.62) * 1.55 * (0.3 + weather * 0.7);
  return { grain, fine, pit, weather, moss };
}

function paintStone(
  grain: Grain,
  height: number,
  jointDarken: number,
  mossBoost: number,
): StoneSample {
  const moss = Math.min(1, grain.moss * mossBoost);
  const warmth = 0.96 + grain.grain * 0.07 + grain.weather * 0.04;
  let r = 168 * warmth;
  let g = 150 * warmth;
  let b = 124 * (0.94 + grain.grain * 0.05);
  r *= 1 - jointDarken;
  g *= 1 - jointDarken * 0.96;
  b *= 1 - jointDarken * 0.9;
  r = r * (1 - moss) + 86 * moss;
  g = g * (1 - moss) + 98 * moss;
  b = b * (1 - moss) + 64 * moss;
  const cavity = 0.82 + grain.grain * 0.14 - jointDarken * 0.55;
  const ao = Math.min(1, cavity * (1 - Math.max(0, grain.pit - 0.72) * 0.35));
  const roughness = Math.min(
    0.98,
    0.74 + grain.weather * 0.14 + jointDarken * 0.1 + moss * 0.06 - grain.fine * 0.04,
  );
  return {
    albedoR: Math.max(0, Math.min(255, r)),
    albedoG: Math.max(0, Math.min(255, g)),
    albedoB: Math.max(0, Math.min(255, b)),
    height,
    roughness,
    ao,
  };
}

function sampleDressed(x: number, y: number, metersPerTile: number): StoneSample {
  const u = (x / MAP_SIZE) * metersPerTile;
  const v = (y / MAP_SIZE) * metersPerTile;
  const grain = sampleGrain(u, v);
  const height =
    0.54 +
    grain.grain * 0.14 +
    grain.fine * 0.08 -
    Math.max(0, grain.pit - 0.66) * 0.12;
  return paintStone(grain, height, 0, 0.45);
}

function sampleAshlar(x: number, y: number, metersPerTile: number): StoneSample {
  const u = (x / MAP_SIZE) * metersPerTile;
  const v = (y / MAP_SIZE) * metersPerTile;
  const grain = sampleGrain(u * 1.15, v * 1.15);
  const courseH = 0.5;
  const course = Math.floor(v / courseH);
  const courseV = v / courseH - course;
  const blockW = 0.86 + hash2(course * 3.1, 2.7) * 0.16;
  const offset = (course % 2) * blockW * 0.5;
  const blockU = (u + offset) / blockW;
  const localU = blockU - Math.floor(blockU);
  const jointU = Math.min(localU, 1 - localU) * blockW;
  const jointV = Math.min(courseV, 1 - courseV) * courseH;
  const joint = Math.min(jointU / 0.012, jointV / 0.01);
  const inJoint = joint < 1;
  const jointDarken = inJoint ? (1 - joint) * 0.16 : 0;
  const height =
    0.56 +
    grain.grain * 0.12 +
    grain.fine * 0.07 -
    (inJoint ? (1 - joint) * 0.18 : 0) -
    Math.max(0, grain.pit - 0.66) * 0.1;
  return paintStone(grain, height, jointDarken, inJoint ? 0.9 : 0.4);
}

function sampleFloor(x: number, y: number, metersPerTile: number): StoneSample {
  const u = (x / MAP_SIZE) * metersPerTile;
  const v = (y / MAP_SIZE) * metersPerTile;
  const grain = sampleGrain(u * 1.3, v * 1.3);
  const wear = fbm(u * 3.2, v * 3.2, 4);
  const height =
    0.5 + grain.grain * 0.1 + grain.fine * 0.06 - wear * 0.08 - Math.max(0, grain.pit - 0.6) * 0.1;
  const sample = paintStone(grain, height, 0.04 + wear * 0.05, 0.55);
  sample.albedoR *= 0.92;
  sample.albedoG *= 0.91;
  sample.albedoB *= 0.88;
  sample.roughness = Math.min(0.99, sample.roughness + 0.04);
  return sample;
}

export interface SandstonePbrMaps {
  dressedMap: CanvasTexture;
  dressedNormalMap: CanvasTexture;
  dressedRoughnessMap: CanvasTexture;
  dressedAoMap: CanvasTexture;
  ashlarMap: CanvasTexture;
  ashlarNormalMap: CanvasTexture;
  ashlarRoughnessMap: CanvasTexture;
  ashlarAoMap: CanvasTexture;
  floorMap: CanvasTexture;
  floorNormalMap: CanvasTexture;
  floorRoughnessMap: CanvasTexture;
  floorAoMap: CanvasTexture;
  reliefMap: CanvasTexture;
  reliefNormalMap: CanvasTexture;
  dispose: () => void;
}

function writeMaps(
  sampleAt: (x: number, y: number) => StoneSample,
  albedo: ReturnType<typeof makeCanvas>,
  roughness: ReturnType<typeof makeCanvas>,
  ao: ReturnType<typeof makeCanvas>,
  heights: Float32Array,
): void {
  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const sample = sampleAt(x, y);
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
    }
  }
}

export function createSandstonePbrMaps(): SandstonePbrMaps {
  const dressedAlbedo = makeCanvas();
  const dressedNormal = makeCanvas();
  const dressedRough = makeCanvas();
  const dressedAo = makeCanvas();
  const ashlarAlbedo = makeCanvas();
  const ashlarNormal = makeCanvas();
  const ashlarRough = makeCanvas();
  const ashlarAo = makeCanvas();
  const floorAlbedo = makeCanvas();
  const floorNormal = makeCanvas();
  const floorRough = makeCanvas();
  const floorAo = makeCanvas();
  const relief = makeCanvas();
  const reliefNormal = makeCanvas();

  const dressedHeights = new Float32Array(MAP_SIZE * MAP_SIZE);
  const ashlarHeights = new Float32Array(MAP_SIZE * MAP_SIZE);
  const floorHeights = new Float32Array(MAP_SIZE * MAP_SIZE);
  const reliefHeights = new Float32Array(MAP_SIZE * MAP_SIZE);

  writeMaps(
    (x, y) => sampleDressed(x, y, 0.92),
    dressedAlbedo,
    dressedRough,
    dressedAo,
    dressedHeights,
  );
  writeMaps(
    (x, y) => sampleAshlar(x, y, 2.4),
    ashlarAlbedo,
    ashlarRough,
    ashlarAo,
    ashlarHeights,
  );
  writeMaps(
    (x, y) => sampleFloor(x, y, 1.8),
    floorAlbedo,
    floorRough,
    floorAo,
    floorHeights,
  );

  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const sample = sampleAshlar(x, y, 2.4);
      const i = (y * MAP_SIZE + x) * 4;
      const u = x / MAP_SIZE;
      const v = y / MAP_SIZE;
      const scroll = Math.sin(u * Math.PI * 10) * Math.sin(v * Math.PI * 6);
      const lotus =
        Math.max(0, 1 - Math.hypot((u * 7) % 1 - 0.5, (v * 5) % 1 - 0.5) * 2.2);
      const figureBand = v > 0.16 && v < 0.84 ? 1 : 0.28;
      const carve =
        sample.height * 0.4 +
        figureBand * (0.2 + lotus * 0.46 + Math.max(0, scroll) * 0.18);
      reliefHeights[y * MAP_SIZE + x] = carve;
      const shade = 0.7 + carve * 0.4;
      relief.image.data[i] = Math.round(sample.albedoR * shade * 0.94);
      relief.image.data[i + 1] = Math.round(sample.albedoG * shade * 0.92);
      relief.image.data[i + 2] = Math.round(sample.albedoB * shade * 0.88);
      relief.image.data[i + 3] = 255;
    }
  }

  writeNormalMap(dressedNormal.image, dressedHeights, 2.6);
  writeNormalMap(ashlarNormal.image, ashlarHeights, 3.1);
  writeNormalMap(floorNormal.image, floorHeights, 2.4);
  writeNormalMap(reliefNormal.image, reliefHeights, 5.4);

  for (const canvas of [
    dressedAlbedo,
    dressedNormal,
    dressedRough,
    dressedAo,
    ashlarAlbedo,
    ashlarNormal,
    ashlarRough,
    ashlarAo,
    floorAlbedo,
    floorNormal,
    floorRough,
    floorAo,
    relief,
    reliefNormal,
  ]) {
    canvas.ctx.putImageData(canvas.image, 0, 0);
  }

  const maps: SandstonePbrMaps = {
    dressedMap: finishTexture(dressedAlbedo.canvas, true),
    dressedNormalMap: finishTexture(dressedNormal.canvas, false),
    dressedRoughnessMap: finishTexture(dressedRough.canvas, false),
    dressedAoMap: finishTexture(dressedAo.canvas, false),
    ashlarMap: finishTexture(ashlarAlbedo.canvas, true),
    ashlarNormalMap: finishTexture(ashlarNormal.canvas, false),
    ashlarRoughnessMap: finishTexture(ashlarRough.canvas, false),
    ashlarAoMap: finishTexture(ashlarAo.canvas, false),
    floorMap: finishTexture(floorAlbedo.canvas, true),
    floorNormalMap: finishTexture(floorNormal.canvas, false),
    floorRoughnessMap: finishTexture(floorRough.canvas, false),
    floorAoMap: finishTexture(floorAo.canvas, false),
    reliefMap: finishTexture(relief.canvas, true),
    reliefNormalMap: finishTexture(reliefNormal.canvas, false),
    dispose: () => {
      maps.dressedMap.dispose();
      maps.dressedNormalMap.dispose();
      maps.dressedRoughnessMap.dispose();
      maps.dressedAoMap.dispose();
      maps.ashlarMap.dispose();
      maps.ashlarNormalMap.dispose();
      maps.ashlarRoughnessMap.dispose();
      maps.ashlarAoMap.dispose();
      maps.floorMap.dispose();
      maps.floorNormalMap.dispose();
      maps.floorRoughnessMap.dispose();
      maps.floorAoMap.dispose();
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
  dressed: MeshStandardMaterial;
  stoneDark: MeshStandardMaterial;
  floor: MeshStandardMaterial;
  relief: MeshStandardMaterial;
  roof: MeshStandardMaterial;
  maps: SandstonePbrMaps;
  dispose: () => void;
}

function applyMaps(
  material: MeshStandardMaterial,
  albedo: CanvasTexture,
  normal: CanvasTexture,
  rough: CanvasTexture,
  occ: CanvasTexture,
  repeat: number,
  normalScale: number,
): void {
  const map = albedo.clone();
  const nrm = normal.clone();
  const roughness = rough.clone();
  const ao = occ.clone();
  for (const texture of [map, nrm, roughness, ao]) {
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.needsUpdate = true;
  }
  material.map = map;
  material.normalMap = nrm;
  material.roughnessMap = roughness;
  material.aoMap = ao;
  material.normalScale.set(normalScale, normalScale);
  material.aoMapIntensity = 0.78;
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
  applyMaps(
    stone,
    maps.ashlarMap,
    maps.ashlarNormalMap,
    maps.ashlarRoughnessMap,
    maps.ashlarAoMap,
    1 / 2.4,
    0.95,
  );

  const dressed = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyMaps(
    dressed,
    maps.dressedMap,
    maps.dressedNormalMap,
    maps.dressedRoughnessMap,
    maps.dressedAoMap,
    1 / 0.92,
    1.15,
  );

  const stoneDark = new MeshStandardMaterial({
    color: 0xe2d0b4,
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyMaps(
    stoneDark,
    maps.ashlarMap,
    maps.ashlarNormalMap,
    maps.ashlarRoughnessMap,
    maps.ashlarAoMap,
    1 / 2.4,
    0.9,
  );

  const floor = new MeshStandardMaterial({
    color: 0xf0e2cc,
    roughness: 0.95,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyMaps(
    floor,
    maps.floorMap,
    maps.floorNormalMap,
    maps.floorRoughnessMap,
    maps.floorAoMap,
    1 / 1.8,
    0.85,
  );

  const relief = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyMaps(
    relief,
    maps.reliefMap,
    maps.reliefNormalMap,
    maps.ashlarRoughnessMap,
    maps.ashlarAoMap,
    1 / 2.4,
    1.4,
  );

  const roof = new MeshStandardMaterial({
    color: 0xead8ba,
    roughness: 0.84,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyMaps(
    roof,
    maps.dressedMap,
    maps.dressedNormalMap,
    maps.dressedRoughnessMap,
    maps.dressedAoMap,
    1 / 0.92,
    0.8,
  );

  return {
    stone,
    dressed,
    stoneDark,
    floor,
    relief,
    roof,
    maps,
    dispose: () => {
      const textures: Texture[] = [];
      for (const material of [stone, dressed, stoneDark, floor, relief, roof]) {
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
