import {
  AmbientLight,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  Scene,
} from "three";

export const SKY_COLOR = 0xb9c6c4;
export const FOG_DENSITY = 0.000085;

export interface SceneLights {
  sun: DirectionalLight;
  courtyardBacklight: DirectionalLight;
  hemisphere: HemisphereLight;
  ambient: AmbientLight;
}

export function applyAtmosphere(scene: Scene): void {
  scene.background = new Color(SKY_COLOR);
  scene.fog = new FogExp2(SKY_COLOR, FOG_DENSITY);
}

export function addSceneLights(scene: Scene): SceneLights {
  const hemisphere = new HemisphereLight(0xe7f0ea, 0x6d5a43, 0.72);
  hemisphere.position.set(0, 1, 0);
  scene.add(hemisphere);

  const ambient = new AmbientLight(0xf2eadc, 0.22);
  scene.add(ambient);

  const sun = new DirectionalLight(0xfff1d6, 1.85);
  sun.position.set(-420, 680, 260);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 900;
  sun.shadow.camera.left = -260;
  sun.shadow.camera.right = 260;
  sun.shadow.camera.top = 260;
  sun.shadow.camera.bottom = -260;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new DirectionalLight(0xd5e4ef, 0.38);
  fill.position.set(380, 220, -300);
  scene.add(fill);

  const courtyardBacklight = new DirectionalLight(0xffd7a1, 1.15);
  courtyardBacklight.position.set(8, 10, -12);
  scene.add(courtyardBacklight);
  scene.add(courtyardBacklight.target);

  return { sun, courtyardBacklight, hemisphere, ambient };
}

export function setTempleShadowFrustum(sun: DirectionalLight): void {
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 900;
  sun.shadow.camera.left = -260;
  sun.shadow.camera.right = 260;
  sun.shadow.camera.top = 260;
  sun.shadow.camera.bottom = -260;
  sun.shadow.bias = -0.00035;
  sun.shadow.camera.updateProjectionMatrix();
}

export function setGalleryShadowFrustum(sun: DirectionalLight): void {
  sun.color.set(0xffd7a0);
  sun.intensity = 3.15;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 48;
  sun.shadow.camera.left = -11;
  sun.shadow.camera.right = 11;
  sun.shadow.camera.top = 11;
  sun.shadow.camera.bottom = -11;
  sun.shadow.bias = -0.00018;
  sun.shadow.normalBias = 0.02;
  sun.shadow.camera.updateProjectionMatrix();
}

export function setTempleSunAppearance(sun: DirectionalLight): void {
  sun.color.set(0xfff1d6);
  sun.intensity = 1.85;
  sun.shadow.normalBias = 0.035;
}

export function setTempleFill(lights: SceneLights): void {
  lights.hemisphere.intensity = 0.72;
  lights.ambient.intensity = 0.22;
}

export function setGalleryFill(lights: SceneLights): void {
  lights.hemisphere.intensity = 0.34;
  lights.ambient.intensity = 0.08;
  lights.courtyardBacklight.intensity = 0.55;
}
