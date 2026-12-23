import {
  BasicShadowMap,
  Color,
  DoubleSide,
  Fog,
  MeshStandardMaterial,
  PCFShadowMap,
  Vector3,
  type Mesh,
  type ShadowMapType,
  type DirectionalLight,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from "three";
import type { SkyDome } from "../atmosphere/skyDome";
import type { TimeOfDayPreset } from "../atmosphere/timeOfDay";
import { TIME_OF_DAY } from "../atmosphere/timeOfDay";
import type { LivingCourtyard } from "../living/livingCourtyard";
import type { WindField } from "../living/windField";
import type { ParkWorld } from "../park/parkWorld";
import type { ReconstructionLayer } from "../reconstruction/reconstructionLayer";
import type { SceneLights } from "../scene/lighting";
import { setTempleFill, setTempleShadowFrustum, setTempleSunAppearance } from "../scene/lighting";
import { landmarkScenePosition } from "../geo/coordinates";
import { NORTH_REFLECTION_POND } from "../geo/footprints";
import { ringToScene } from "../reconstruction/footprintGeometry";
import { clampFilmTime, FILM_DURATION, FILM_FPS } from "./constants";
import { evaluateFilm, type FilmWorldContext } from "./timeline";
import { ParkEchoRig } from "./parkEcho";
import { createCrownRipple, type CrownRipple } from "./ripple";
import { namePrasatMeshes, RuinRig } from "./ruinRig";
import type { FilmHudHandles } from "./filmHud";
import type { FilmScore } from "./score";

export interface FilmDirectorOptions {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  reconstruction: ReconstructionLayer;
  park: ParkWorld;
  courtyard: LivingCourtyard;
  wind: WindField;
  lights: SceneLights;
  sky: SkyDome;
  hud: FilmHudHandles;
  score: FilmScore;
  headless: boolean;
  preview: boolean;
}

export class FilmDirector {
  readonly duration = FILM_DURATION;
  readonly fps = FILM_FPS;
  timeSec = 0;
  playing = false;
  ready = false;

  private readonly opts: FilmDirectorOptions;
  private readonly ruin: RuinRig;
  private readonly parkEcho = new ParkEchoRig();
  private readonly ripple: CrownRipple;
  private world: FilmWorldContext;
  private lastClothTime = 0;
  private previousShadow: ShadowMapType = PCFShadowMap;

  constructor(opts: FilmDirectorOptions) {
    this.opts = opts;
    this.world = this.readWorld();
    this.ruin = new RuinRig(this.world.sanctuary);
    this.ripple = createCrownRipple();
    opts.scene.add(this.ripple.group);
    opts.reconstruction.group.traverse((object) => {
      if (object.name.includes("prasat") || object.name.includes("tower")) {
        namePrasatMeshes(object as never);
      }
    });
  }

  enter(startTime = 0): void {
    const { renderer, camera, hud, reconstruction, park } = this.opts;
    this.previousShadow = renderer.shadowMap.type;
    renderer.shadowMap.type = BasicShadowMap;
    renderer.shadowMap.needsUpdate = true;
    if (this.opts.headless) {
      this.opts.lights.sun.shadow.mapSize.set(512, 512);
      this.opts.reconstruction.water.setHeadlessQuality();
    }
    if (this.opts.preview) {
      this.opts.lights.sun.shadow.mapSize.set(256, 256);
      this.opts.reconstruction.water.setPreviewQuality();
      this.opts.renderer.shadowMap.enabled = false;
      const grass = this.opts.courtyard.group.getObjectByName("living-grass");
      if (grass) grass.visible = false;
      this.opts.courtyard.group.traverse((object) => {
        const mesh = object as Mesh;
        const material = mesh.material as { isMeshPhysicalMaterial?: boolean; color?: Color } | undefined;
        if (!mesh.isMesh || !material?.isMeshPhysicalMaterial) return;
        mesh.material = new MeshStandardMaterial({
          color: material.color ?? new Color("#d8b48a"),
          roughness: 0.78,
          metalness: 0,
          flatShading: true,
          side: DoubleSide,
        });
      });
    }
    camera.near = 0.18;
    camera.far = 72000;
    camera.updateProjectionMatrix();
    reconstruction.group.traverse((object) => {
      object.frustumCulled = false;
    });
    this.world = this.readWorld();
    this.ruin.capture(reconstruction.group);
    this.parkEcho.capture(park.temples.group);
    this.ripple.setCenter(this.world.pondCenter, this.world.waterY);
    hud.setVisible(true);
    hud.setHeadless(this.opts.headless);
    this.seek(startTime);
    this.ready = true;
  }

  restoreRest(): void {
    this.ruin.restore();
    this.parkEcho.restore();
    this.ripple.apply(0);
  }

  exit(): void {
    this.playing = false;
    this.restoreRest();
    this.opts.hud.setVisible(false);
    this.opts.hud.setTitle(0, 0);
    this.opts.renderer.shadowMap.type = this.previousShadow;
    this.opts.score.sync(this.timeSec, false);
  }

  play(): void {
    this.playing = true;
    this.opts.hud.setPlaying(true);
  }

  pause(): void {
    this.playing = false;
    this.opts.hud.setPlaying(false);
    this.opts.score.sync(this.timeSec, false);
  }

  seek(timeSec: number): void {
    const next = clampFilmTime(timeSec);
    this.simulateClothTo(next);
    this.timeSec = next;
    this.applyVisuals();
  }

  tick(dt: number): void {
    if (this.playing) {
      const next = clampFilmTime(this.timeSec + dt);
      this.simulateClothTo(next);
      this.timeSec = next;
      if (this.timeSec >= FILM_DURATION) this.pause();
    }
    this.applyVisuals();
  }

  private readWorld(): FilmWorldContext {
    const sanctuary = landmarkScenePosition("centralSanctuary");
    const northPond = ringToScene(NORTH_REFLECTION_POND.outer);
    const pond = northPond
      .reduce((sum, point) => sum.add(point), sanctuary.clone().set(0, 0, 0))
      .multiplyScalar(1 / Math.max(1, northPond.length));
    const pondWest = Math.max(...northPond.map((point) => point.x));
    return {
      groundY: this.opts.reconstruction.groundY,
      waterY: this.opts.reconstruction.waterY,
      sanctuary: sanctuary.setY(this.opts.reconstruction.groundY),
      pondCenter: pond,
      pondWest,
    };
  }

  private simulateClothTo(timeSec: number): void {
    const { courtyard, wind } = this.opts;
    if (timeSec + 1e-4 < this.lastClothTime) {
      courtyard.reset();
      this.lastClothTime = 0;
      wind.setTime(0);
    }
    const step = 1 / FILM_FPS;
    while (this.lastClothTime + step <= timeSec + 1e-6) {
      this.lastClothTime += step;
      wind.setTime(this.lastClothTime);
      courtyard.update(step, wind);
    }
    wind.setTime(timeSec);
  }

  private applyVisuals(): void {
    this.world = this.readWorld();
    const state = evaluateFilm(this.timeSec, this.world);
    const { camera, sky, scene, reconstruction, park, hud, score } = this.opts;

    camera.position.copy(state.camera.position);
    camera.lookAt(state.camera.target);
    camera.fov = state.camera.fov;
    camera.updateProjectionMatrix();

    this.applySun(state.sun, this.opts.lights.sun);
    reconstruction.water.setAtmosphere(state.sun.waterColor, state.sun.skyHorizon);
    reconstruction.water.update(this.timeSec);
    this.ruin.apply(this.timeSec);
    this.parkEcho.restore();
    park.setLod(camera.position.y - this.world.groundY);
    this.parkEcho.capture(park.temples.group);
    this.parkEcho.apply(this.timeSec, state.parkEcho);
    this.ripple.setCenter(this.world.pondCenter, this.world.waterY);
    this.ripple.apply(state.ripple);
    hud.setTime(this.timeSec);
    hud.setTitle(state.titleOpacity, state.fadeToBlack);
    score.sync(this.timeSec, this.playing && !this.opts.headless);

    const fog = scene.fog;
    if (fog instanceof Fog) {
      fog.color.set(state.sun.fogColor);
      fog.near = camera.position.y > 400 ? 1800 : 420;
      fog.far = camera.position.y > 400 ? 28000 : 5200;
    }
    scene.background = new Color(state.sun.skyHorizon);
    sky.setTimeOfDay(this.filmTod(state.sun), this.sunDirection(state.sun));
  }

  private filmTod(sun: ReturnType<typeof evaluateFilm>["sun"]): TimeOfDayPreset {
    return {
      ...TIME_OF_DAY.dusk,
      sunColor: sun.color,
      sunIntensity: sun.intensity,
      sunElevation: sun.elevation,
      sunAzimuth: sun.azimuth,
      skyZenith: sun.skyZenith,
      skyHorizon: sun.skyHorizon,
      skyLow: sun.skyLow,
      fogColor: sun.fogColor,
      waterColor: sun.waterColor,
    };
  }

  private sunDirection(sun: ReturnType<typeof evaluateFilm>["sun"]): Vector3 {
    const horiz = Math.cos(sun.elevation);
    return new Vector3(
      Math.cos(sun.azimuth) * horiz,
      Math.sin(sun.elevation),
      Math.sin(sun.azimuth) * horiz,
    ).normalize();
  }

  private applySun(sun: ReturnType<typeof evaluateFilm>["sun"], light: DirectionalLight): void {
    const { lights } = this.opts;
    setTempleSunAppearance(light);
    setTempleShadowFrustum(light);
    setTempleFill(lights);
    light.color.set(sun.color);
    light.intensity = sun.intensity;
    const dir = this.sunDirection(sun);
    const target = this.world.sanctuary;
    light.target.position.set(target.x, this.world.groundY, target.z);
    light.position.set(target.x + dir.x * 420, this.world.groundY + dir.y * 420, target.z + dir.z * 420);
    lights.courtyardBacklight.intensity = 0.85;
    lights.hemisphere.intensity = 0.52;
  }
}
