import {
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Scene,
} from "three";

export const SKY_COLOR = 0xf0b15e;
export const FOG_DENSITY = 0.000085;

export interface SceneLights {
  sun: DirectionalLight;
  fill: DirectionalLight;
  courtyardBacklight: DirectionalLight;
  hemisphere: HemisphereLight;
  ambient: AmbientLight;
}

export function applyAtmosphere(scene: Scene): void {
  scene.background = new Color(SKY_COLOR);
  scene.fog = new Fog(SKY_COLOR, 900, 7200);
}

export function addSceneLights(scene: Scene): SceneLights {
  const hemisphere = new HemisphereLight(0x7ea0b8, 0x7a5438, 0.58);
  hemisphere.position.set(0, 1, 0);
  scene.add(hemisphere);

  const ambient = new AmbientLight(0x6d7f92, 0.16);
  scene.add(ambient);

  const sun = new DirectionalLight(0xffb15a, 2.35);
  sun.position.set(-420, 180, 80);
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

  const fill = new DirectionalLight(0x6f8eaa, 0.28);
  fill.position.set(380, 220, -300);
  scene.add(fill);

  const courtyardBacklight = new DirectionalLight(0xffd7a1, 1.15);
  courtyardBacklight.position.set(8, 10, -12);
  scene.add(courtyardBacklight);
  scene.add(courtyardBacklight.target);

  return { sun, fill, courtyardBacklight, hemisphere, ambient };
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
  sun.shadow.normalBias = 0.035;
}

export function setTempleFill(lights: SceneLights): void {
  lights.hemisphere.intensity = Math.max(lights.hemisphere.intensity, 0.5);
}

export function setGalleryFill(lights: SceneLights): void {
  lights.hemisphere.intensity = 0.4;
  lights.ambient.intensity = 0.1;
  lights.courtyardBacklight.intensity = 0.48;
}
