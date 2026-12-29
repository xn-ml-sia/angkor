import {
  ACESFilmicToneMapping,
  AmbientLight,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";
import {
  DAY_MOOD,
  type LandDisc,
  type MoodDials,
  type SurfaceKind,
  type WarmLook,
  type WarmQuality,
} from "../contract";
import { PaintedMaterials } from "./materials";
import { blendMood, cloneDials, createMoodPaint } from "./mood";
import { createWarmPost } from "./post";
import { LOOK_QUALITY } from "./quality";
import { createWarmRain } from "./rain";
import { createWarmSky } from "./sky";
import { createFoamTexture, createNoiseTexture, createStrokeTexture } from "./textures";
import { createWarmWater } from "./water";
import { createWarmWords } from "./words";

export function createWarmLook(
  canvas: HTMLCanvasElement,
  quality: WarmQuality,
): WarmLook {
  const settings = LOOK_QUALITY[quality];
  const renderer = new WebGLRenderer({
    canvas,
    antialias: quality !== "lite",
    alpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = settings.shadows;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x87b7d4, 1);

  const scene = new Scene();
  scene.fog = new FogExp2(0xc8d4cc, 0.0035);

  const camera = new PerspectiveCamera(32, 1, 0.12, 12000);
  camera.position.set(20, 7.6, 26);
  camera.lookAt(0, 6.4, 0);

  const stroke = createStrokeTexture(settings.strokeSize, settings.anisotropy);
  const noise = createNoiseTexture(quality === "lite" ? 128 : 256);
  const foam = createFoamTexture(quality === "lite" ? 256 : 512);
  const paint = createMoodPaint();
  const materials = new PaintedMaterials();
  const sky = createWarmSky(noise, stroke, quality === "lite");
  const water = createWarmWater(noise, stroke, foam, settings.waterSegments);
  const words = createWarmWords(stroke);
  const rain = createWarmRain(settings.rainCount);
  rain.mesh.geometry.setDrawRange(0, settings.rainCount * 2);
  const post = createWarmPost(settings.bloomLevels);

  const hemi = new HemisphereLight(0x8eb4d4, 0x6a4a32, 0.7);
  const ambient = new AmbientLight(0x8ea0b0, 0.22);
  const sun = new DirectionalLight(0xffe0b0, 1.5);
  sun.castShadow = settings.shadows;
  sun.shadow.mapSize.set(settings.shadowMapSize, settings.shadowMapSize);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 80;
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 28;
  sun.shadow.camera.bottom = -28;
  sun.shadow.bias = -0.0004;
  const fill = new DirectionalLight(0x88aacc, 0.28);
  fill.position.set(18, 14, -16);
  scene.add(hemi, ambient, sun, sun.target, fill, sky.mesh, water.mesh, rain.mesh);

  let mood = cloneDials(DAY_MOOD);
  let width = 1;
  let height = 1;
  let time = 0;
  let frame = 0;
  const drawing = new Vector2();

  const applyMood = () => {
    blendMood(mood, paint);
    materials.setMood(mood, paint);
    sky.setMood(mood, paint);
    water.setMood(mood, paint);
    words.setMood(mood.night, mood.storm);
    rain.setMood(mood.rain, mood.storm, mood.flash, paint.fog);
    hemi.color.copy(paint.hemiSky);
    hemi.groundColor.copy(paint.hemiGround);
    hemi.intensity = paint.hemiIntensity;
    ambient.color.copy(paint.ambient);
    ambient.intensity = paint.ambientIntensity;
    sun.color.copy(paint.sunColor);
    sun.intensity = paint.sunIntensity;
    sun.position.copy(paint.sunDir).multiplyScalar(36);
    fill.color.copy(paint.fillColor);
    fill.intensity = paint.fillIntensity;
    if (scene.fog instanceof FogExp2) {
      scene.fog.color.copy(paint.fog);
      scene.fog.density = paint.fogDensity;
    }
    renderer.setClearColor(paint.skyHorizon, 1);
    renderer.toneMappingExposure = 1.02 + mood.flash * 0.35 - mood.night * 0.08;
  };

  const resizeInternal = (nextWidth: number, nextHeight: number) => {
    width = Math.max(1, Math.floor(nextWidth));
    height = Math.max(1, Math.floor(nextHeight));
    const ratio = Math.min(settings.pixelRatio, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(drawing);
    water.setLandMapSize(settings.landMapSize);
    water.resize(drawing.x, drawing.y, settings.reflectionScale);
    post.resize(drawing.x, drawing.y);
    words.setSize(drawing.x, drawing.y);
  };

  const hideForCapture = [sky.mesh, water.mesh, rain.mesh];

  const renderFrame = () => {
    sky.follow(camera.position);
    sky.setTime(time);
    water.follow(camera.position);
    water.setTime(time);
    words.setTime(time);
    rain.setTime(time, camera.position);

    if (frame % Math.max(1, settings.reflectionEvery * 2) === 0) {
      water.captureLand(renderer, scene, hideForCapture);
    }
    if (frame % settings.reflectionEvery === 0) {
      water.captureReflection(renderer, scene, camera, [water.mesh, rain.mesh]);
    }

    renderer.setRenderTarget(post.sceneTarget);
    renderer.clear();
    renderer.render(scene, camera);
    post.draw(renderer, mood, paint);
    if (words.scene.children.length > 0) {
      renderer.autoClear = false;
      renderer.render(words.scene, words.camera);
      renderer.autoClear = true;
    }
    renderer.setRenderTarget(null);
    frame += 1;
  };

  applyMood();
  const startW = canvas.clientWidth || canvas.width || 1280;
  const startH = canvas.clientHeight || canvas.height || 720;
  resizeInternal(startW, startH);

  const look: WarmLook = {
    scene,
    camera,
    renderer,
    quality,
    material(kind: SurfaceKind, color: number) {
      return materials.material(kind, color);
    },
    setMood(next: MoodDials) {
      mood = cloneDials(next);
      applyMood();
    },
    setLand(discs: LandDisc[]) {
      water.setLand(discs);
    },
    ripple(x: number, z: number, strength: number) {
      water.ripple(x, z, strength, time);
    },
    waterHeight(x: number, z: number) {
      return water.waterHeight(x, z, time);
    },
    setWords(next: HTMLCanvasElement | null) {
      words.setCanvas(next);
    },
    resize(nextWidth: number, nextHeight: number) {
      resizeInternal(nextWidth, nextHeight);
    },
    render(nextTime: number, dt: number) {
      time = nextTime;
      void dt;
      renderFrame();
    },
    snapshot(snapWidth: number, snapHeight: number) {
      const prevW = width;
      const prevH = height;
      const prevRatio = renderer.getPixelRatio();
      words.setHidden(true);
      renderer.setPixelRatio(1);
      resizeInternal(snapWidth, snapHeight);
      renderFrame();
      const copy = document.createElement("canvas");
      copy.width = Math.max(1, Math.floor(snapWidth));
      copy.height = Math.max(1, Math.floor(snapHeight));
      const ctx = copy.getContext("2d");
      if (ctx) ctx.drawImage(renderer.domElement, 0, 0, copy.width, copy.height);
      words.setHidden(false);
      renderer.setPixelRatio(prevRatio);
      resizeInternal(prevW, prevH);
      renderFrame();
      return copy;
    },
    dispose() {
      materials.dispose();
      sky.dispose();
      water.dispose();
      words.dispose();
      rain.dispose();
      post.dispose();
      stroke.dispose();
      noise.dispose();
      foam.dispose();
      renderer.dispose();
    },
  };

  return look;
}
