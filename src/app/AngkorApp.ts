import {
  Color,
  Fog,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { applyTimeOfDay } from "../atmosphere/applyAtmosphere";
import { createSkyDome, type SkyDome } from "../atmosphere/skyDome";
import { TIME_OF_DAY, type TimeOfDayId } from "../atmosphere/timeOfDay";
import { createSpatialSoundscape, type SpatialSoundscape } from "../audio/spatialSound";
import { WalkFlyControls } from "../controls/walkFly";
import { applyContinuousZoom } from "../controls/continuousZoom";
import { ANGKOR_TEMPLE_COUNT, type AngkorTemple } from "../data/angkorTemples";
import { assertBakedFrame } from "../geo/bakedPoints";
import { landmarkScenePosition } from "../geo/coordinates";
import {
  assertBakedElevation,
  BAKED_ELEVATION,
} from "../geo/elevation";
import {
  createGalleryAtmosphere,
  type GalleryAtmosphere,
} from "../living/galleryAtmosphere";
import { createLivingCourtyard, type LivingCourtyard } from "../living/livingCourtyard";
import { createLotusRipples, type LotusRipples } from "../living/lotusRipples";
import { createSwiftFlock, type SwiftFlock } from "../living/swifts";
import { WindField } from "../living/windField";
import { createLowPolyWorld, type LowPolyWorld } from "../lowpoly/world";
import { createParkWorld, type ParkWorld } from "../park/parkWorld";
import {
  createReconstructionLayer,
  type ReconstructionLayer,
  type ReconstructionLayerMode,
} from "../reconstruction/reconstructionLayer";
import { attachSceneProbe } from "../qa/sceneProbe";
import { syncPresetElevations, type CameraPresetId } from "../scene/cameraPresets";
import { addSceneLights, applyAtmosphere } from "../scene/lighting";
import { CAMERA_FAR, CAMERA_NEAR } from "../tiles/tilesetInspection";
import { TilesetHost } from "../tiles/tilesetHost";
import { mountHud, type HudHandles } from "../ui/hud";
import { mountTempleDrawer } from "../ui/templeDrawer";
import { mountTempleLabels, type TempleLabels } from "../ui/templeLabels";
import { FilmDirector } from "../film/director";
import {
  createWeatherSystem,
  mountWeatherHud,
  type WeatherHudHandles,
  type WeatherId,
  type WeatherSystem,
} from "../weather";
import { moodIsClear } from "../weather/mood";
import { mountFilmHud, type FilmHudHandles } from "../film/filmHud";
import { createFilmScore, type FilmScore } from "../film/score";
import { RenderRuntime } from "../render";
import { CameraRig } from "./cameraRig";
import { CourtyardInput } from "./courtyardInput";
import { exposeFilmApi } from "./filmApi";
import { aimActiveLights } from "./lightingAim";
import { mountWarmWatHud, type WarmWatHudHandles } from "../warmwat/hud";
import { moodPalette } from "../warmwat/mood";
import { createWarmWatRuntime, type WarmWatRuntime } from "../warmwat/runtime";
import type { WatEvent } from "../warmwat/host";
import { LoadQueue } from "./loadQueue";
import { applyTerrainSnap, type TerrainSnapState } from "./terrainSnap";
import { PointCloudRuntime, type LookMode } from "../pointcloud/runtime";
import type { Segment } from "../pointcloud/contract";

export class AngkorApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly hudRootEl: HTMLElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene: Scene;
  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly walkFly: WalkFlyControls;
  private readonly tileset = new TilesetHost();
  private readonly hud: HudHandles;
  private readonly wind = new WindField();
  private readonly courtyard: LivingCourtyard;
  private readonly reconstruction: ReconstructionLayer;
  private readonly galleryAir: GalleryAtmosphere;
  private readonly lights: ReturnType<typeof addSceneLights>;
  private readonly sky: SkyDome;
  private readonly lowpoly: LowPolyWorld;
  private park: ParkWorld | null = null;
  private labels: TempleLabels | null = null;
  private readonly swifts: SwiftFlock;
  private readonly ripples: LotusRipples;
  private readonly sound: SpatialSoundscape;
  private readonly cameraRig: CameraRig;
  private readonly courtyardInput: CourtyardInput;
  private readonly loadQueue = new LoadQueue();
  private readonly sanctuary = landmarkScenePosition("centralSanctuary");
  private readonly snap: TerrainSnapState = {
    courtyardSnapped: false,
    reconstructionSnapped: false,
    lastSnapLoadedTiles: 0,
    lastSnapActiveTiles: 0,
  };
  private timeOfDay: TimeOfDayId = "golden";
  private running = false;
  private lastTime = 0;
  private worldReady = false;
  private deferredRenderDirty = false;
  private layerMode: ReconstructionLayerMode = "lowpoly";
  private readonly filmHud: FilmHudHandles;
  private readonly filmScore: FilmScore;
  private film: FilmDirector | null = null;
  private filmMode = false;
  private filmHeadless = false;
  private filmPreview = false;
  private filmBootTime = 0;
  private filmEnterQueued = false;
  private filmAutoplay = false;
  private filmApiReady = false;
  private readonly renderRuntime: RenderRuntime;
  private readonly weather: WeatherSystem;
  private readonly weatherHud: WeatherHudHandles;
  private weatherWasActive = false;
  private readonly warmwat: WarmWatRuntime;
  private readonly warmwatHud: WarmWatHudHandles;
  private weatherSyncFromHost = false;
  private warmwatReady = false;
  private typingBound = false;
  private rebuildActive = false;
  private revealProgress = 1;
  private lastNagaRipple = 0;
  private nagaWasVisible = false;
  private warmwatPeople: Object3D | null = null;
  private warmwatNaga: Object3D | null = null;
  private readonly soundWaterCenters: Vector3[] = [];
  private readonly soundSanctuary = new Vector3();
  private readonly points: PointCloudRuntime;
  private pendingPointsLook = false;

  constructor(canvas: HTMLCanvasElement, hudRoot: HTMLElement) {
    assertBakedFrame();
    assertBakedElevation();
    this.canvas = canvas;
    this.hudRootEl = hudRoot;
    const params = new URLSearchParams(window.location.search);
    this.filmHeadless = params.get("headless") === "1";
    this.filmPreview = params.get("preview") === "1";
    this.filmBootTime = Number(params.get("t") ?? "0") || 0;
    this.filmMode = params.get("mode") === "film";
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: !this.filmHeadless,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: this.filmHeadless,
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = PCFShadowMap;

    this.scene = new Scene();
    applyAtmosphere(this.scene);
    this.lights = addSceneLights(this.scene);
    this.sky = createSkyDome();
    this.camera = new PerspectiveCamera(50, 1, CAMERA_NEAR, CAMERA_FAR);
    this.camera.layers.enable(1);
    this.camera.add(this.sky.mesh);
    this.scene.add(this.camera);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.minDistance = 0.55;
    this.controls.maxDistance = 22000;
    this.controls.screenSpacePanning = false;
    this.walkFly = new WalkFlyControls(this.camera, this.controls);
    this.cameraRig = new CameraRig(this.camera, this.controls);

    this.scene.add(this.tileset.group);

    this.courtyard = createLivingCourtyard();
    this.scene.add(this.courtyard.group);
    this.reconstruction = createReconstructionLayer();
    this.scene.add(this.reconstruction.group);
    this.galleryAir = createGalleryAtmosphere(this.reconstruction.gallery.origin);
    this.scene.add(this.galleryAir.group);

    this.lowpoly = createLowPolyWorld({ deferFoliage: true });
    this.lowpoly.setHeights(this.reconstruction.groundY, this.reconstruction.waterY);
    this.scene.add(this.lowpoly.group);
    this.swifts = createSwiftFlock();
    this.swifts.setCenter(this.sanctuary, this.reconstruction.groundY);
    this.scene.add(this.swifts.group);
    this.ripples = createLotusRipples(this.lowpoly.lotusPositions);
    this.ripples.setWaterY(this.reconstruction.waterY);
    this.scene.add(this.ripples.group);
    this.courtyard.setGroundY(this.reconstruction.groundY);
    syncPresetElevations(this.reconstruction.groundY, this.reconstruction.waterY);
    this.cameraRig.syncCourtyardPreset(this.courtyard.origin, false);
    this.sound = createSpatialSoundscape();
    this.courtyardInput = new CourtyardInput(
      this.canvas,
      this.camera,
      this.controls,
      this.courtyard,
      this.wind,
    );
    this.courtyardInput.groundPlane.constant = -this.courtyard.origin.y;

    this.hud = mountHud(hudRoot, {
      onPreset: (id) => this.applyPreset(id, true),
      onDebugToggle: (enabled) => this.tileset.setDebugVisible(enabled),
      onGustToggle: (enabled) => {
        this.courtyardInput.gustMode = enabled;
      },
      onReverseWind: () => this.wind.reverse(),
      onLayerMode: (mode) => this.setLayerMode(mode),
      onLook: (look) => this.setLook(look),
      onTimeOfDay: (id) => this.setTimeOfDay(id),
      onSoundToggle: (enabled) => {
        void this.sound.setEnabled(enabled).then(() => {
          this.hud.setSoundEnabled(this.sound.enabled);
          this.warmwat.setSoundEnabled(this.sound.enabled);
        });
      },
      onFilmMode: () => this.enterFilmMode(0, true),
    });
    this.filmHud = mountFilmHud(hudRoot, {
      onPlayToggle: () => {
        if (!this.film) return;
        if (this.film.playing) this.film.pause();
        else this.film.play();
      },
      onSeek: (timeSec) => this.film?.seek(timeSec),
      onSoundToggle: (enabled) => {
        void this.filmScore.setEnabled(enabled).then(() => {
          this.filmHud.setSoundEnabled(this.filmScore.enabled);
        });
      },
      onExit: () => this.exitFilmMode(),
    });
    this.filmScore = createFilmScore();
    this.weather = createWeatherSystem({
      scene: this.scene,
      camera: this.camera,
      lights: this.lights,
      sky: this.sky,
      water: this.reconstruction.water,
      wind: this.wind,
      ripples: this.ripples,
    });
    this.weather.setHeights(this.reconstruction.groundY, this.reconstruction.waterY);
    this.weatherHud = mountWeatherHud(hudRoot, (id) => this.setWeather(id));
    this.warmwat = createWarmWatRuntime({
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      sound: this.sound,
      groundY: this.reconstruction.groundY,
      waterY: this.reconstruction.waterY,
      quality: "high",
    });
    this.warmwat.host.on((event) => this.onWarmWatEvent(event));
    this.warmwatHud = mountWarmWatHud(hudRoot, {
      onWrite: () => this.openWarmWatTyping(),
      onRebuild: () => this.startWarmWatRebuild(),
      onNaga: () => this.warmwat.host.emit("naga"),
      onPostcard: () => {
        void this.downloadWarmWatPostcard();
      },
    });
    this.soundWaterCenters.push(
      ...this.reconstruction.water.pondCenters,
      this.reconstruction.water.moatCenter,
    );
    this.warmwat.setSoundEnabled(this.sound.enabled);
    this.points = new PointCloudRuntime({
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      hudRoot,
      getQuality: () => this.renderRuntime.getSettings().tier,
      ensureWorld: () => this.ensurePark(),
    });
    this.pendingPointsLook = params.get("look") === "points";
    this.hud.setLook("lowpoly");
    this.hud.setLookEnabled(!this.filmMode);
    if (this.filmMode) {
      this.weather.setEnabled(false);
      this.weatherHud.setVisible(false);
      this.warmwatHud.setVisible(false);
      this.points.setAllowed(false);
    }
    mountTempleDrawer(hudRoot, (temple) => {
      this.ensurePark();
      this.labels?.setSelected(temple.id);
      this.flyToTemple(temple);
    });

    this.queueWorldLoad();
    this.renderRuntime = new RenderRuntime({
      canvas: this.canvas,
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      hudRoot,
      sun: this.lights.sun,
      water: this.reconstruction.water,
      filmHeadless: this.filmHeadless,
      filmPreview: this.filmPreview,
      onContextRestored: () => {
        void this.handleContextRestored();
      },
    });
    this.setLayerMode("lowpoly");
    this.setTimeOfDay("golden");
    this.weather.setQuality(this.renderRuntime.getSettings().tier);
    this.warmwat.setQuality(this.renderRuntime.getSettings().tier);
    this.warmwatReady = true;
    this.syncWarmWatActivity();
    this.applyPreset("overview", false);
    this.exposeFilmApi();
    this.hud.setStatus("Loading Angkor Wat…");
    if (this.filmMode) {
      this.queueFilmEnter(this.filmBootTime, !this.filmHeadless);
      this.loadQueue.flush();
      this.finishWorldLoad();
    }
    this.resize();
    window.addEventListener("resize", this.resize);
    this.exposeDebugApi();
    attachSceneProbe({
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      reconstruction: this.reconstruction,
      getPark: () => this.park,
      lowpoly: this.lowpoly,
      canvas: this.canvas,
    });
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.canvas.style.visibility = "hidden";
    await this.renderRuntime.prepareFirstFrame();
    this.canvas.style.visibility = "visible";
    this.running = true;
    this.lastTime = performance.now();
    this.renderer.setAnimationLoop(this.tick);
  }

  private queueWorldLoad(): void {
    this.loadQueue.enqueue("surroundings-foliage", () => {
      this.lowpoly.attachFoliage();
      this.noteDeferredContent();
    });
    this.loadQueue.enqueue("park", () => {
      this.attachPark();
      this.noteDeferredContent();
    });
    this.loadQueue.enqueue("park-canopy", () => {
      this.park?.attachCanopy();
      this.finishWorldLoad();
      this.noteDeferredContent();
    });
  }

  private attachPark(): void {
    if (this.park) return;
    this.park = createParkWorld({ deferCanopy: true });
    this.park.setHeights(this.reconstruction.groundY, this.reconstruction.waterY);
    this.scene.add(this.park.group);
    this.park.setVisible(this.layerMode !== "tiles");
    this.labels = mountTempleLabels(this.hudRootEl);
    this.labels.setVisible(this.layerMode !== "tiles" && !this.filmMode);
    this.labels.root.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        "[data-temple-id]",
      );
      const id = button?.dataset.templeId;
      if (!id || !this.park) return;
      const temple = this.park.findTemple(id)?.temple;
      if (temple) {
        this.labels?.setSelected(temple.id);
        this.flyToTemple(temple);
      }
    });
  }

  private finishWorldLoad(): void {
    if (this.worldReady) return;
    this.lowpoly.attachFoliage();
    this.attachPark();
    this.park?.attachCanopy();
    this.worldReady = true;
    this.noteDeferredContent();
    if (!this.filmMode) {
      this.hud.setStatus("Stylized low-poly Angkor Wat");
    }
    this.applyPendingPointsLook();
  }

  private ensurePark(): void {
    if (this.park?.canopyReady && this.lowpoly.foliageReady) return;
    this.loadQueue.flush();
    this.finishWorldLoad();
    this.noteDeferredContent();
  }

  private async handleContextRestored(): Promise<void> {
    await this.renderRuntime.prepareFirstFrame();
    this.lastTime = performance.now();
    if (this.running) this.renderer.setAnimationLoop(this.tick);
  }

  private noteDeferredContent(): void {
    this.deferredRenderDirty = true;
    this.renderRuntime.markWorldChanged();
  }

  private refreshDeferredRender(): void {
    if (!this.deferredRenderDirty) return;
    this.deferredRenderDirty = false;
    void this.renderRuntime.prepareModeChange();
  }

  private readonly tick = (time: number) => {
    if (this.renderRuntime.contextLost) return;
    const frameDt = Math.max(0, (time - this.lastTime) / 1000);
    const dt = Math.min(0.05, frameDt);
    this.lastTime = time;
    this.loadQueue.pump(this.filmMode ? 16 : 8);
    if (this.loadQueue.idle) this.finishWorldLoad();
    this.refreshDeferredRender();

    if (this.filmMode) {
      this.tickFilm(dt);
      return;
    }

    this.cameraRig.updateTween();
    this.walkFly.enabled = !this.warmwat.typing()?.isOpen();
    this.walkFly.update(dt, this.reconstruction.groundY, this.courtyardInput.shiftHeld);
    this.controls.update();
    const zoom = this.syncZoom();
    const showPark = this.reconstruction.getMode() !== "tiles";
    this.wind.update(dt);
    this.weather.setQuality(this.renderRuntime.getSettings().tier);
    this.weather.setLanternsEnabled(!this.warmwat.isActive());
    this.weather.update(Math.min(0.35, frameDt), time / 1000, TIME_OF_DAY[this.timeOfDay]);
    this.warmwat.setQuality(this.renderRuntime.getSettings().tier);
    this.warmwat.update(time / 1000, Math.min(0.35, frameDt));
    this.points.update(time / 1000, Math.min(0.35, frameDt));
    this.syncWarmWatRevealAndPeople();
    this.rippleNagaIfVisible(time / 1000);
    this.courtyard.update(dt, this.wind);
    this.reconstruction.update(time / 1000);
    this.lowpoly.update(this.wind);
    this.swifts.update(time / 1000, this.wind);
    this.ripples.update(time / 1000);
    this.galleryAir.setOrigin(this.reconstruction.gallery.origin);
    this.galleryAir.update(dt, this.wind, time / 1000);
    this.galleryAir.group.visible = this.reconstruction.gallery.group.visible;
    this.soundSanctuary.copy(this.sanctuary).setY(this.reconstruction.groundY + 28);
    this.sound.update(
      this.camera.position,
      this.wind,
      this.soundWaterCenters,
      this.soundSanctuary,
    );
    this.tileset.update(this.camera, this.renderer);
    this.reassertExplorationAtmosphere();
    this.points.applyPointsAtmosphere();
    if (this.warmwat.isActive() && this.revealProgress < 0.999) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderRuntime.beginFrame({
      filmActive: false,
      courtyardLive:
        this.courtyard.group.visible &&
        this.camera.position.distanceTo(this.courtyard.origin) < 90,
      foliageLive: this.lowpoly.group.visible,
      windTime: this.wind.time,
      shadowsWanted: zoom.altitudeM < 1800 && !this.points.isActive(),
      galleryShadows:
        this.cameraRig.activePreset === "baluster-gallery" ||
        this.cameraRig.activePreset === "baluster-detail",
    });
    this.renderer.render(this.scene, this.camera);
    if (this.park && this.labels) {
      this.labels.update(
        this.camera,
        this.park.temples.instances,
        showPark ? zoom.labelOpacity : 0,
        this.reconstruction.groundY,
      );
    }

    this.handleTerrainSnap(false);
    this.updateTilesetStatus();
  };

  private queueFilmEnter(startTime: number, autoplay: boolean): void {
    this.filmMode = true;
    this.filmBootTime = startTime;
    this.filmAutoplay = autoplay;
    this.filmEnterQueued = true;
    this.filmApiReady = false;
    this.pendingPointsLook = false;
    this.hud.setFilmMode(true);
    this.weather.setEnabled(false);
    this.weatherHud.setVisible(false);
    this.weatherWasActive = false;
    this.closeWarmWatTyping(true);
    this.warmwat.setActive(false);
    this.warmwatHud.setVisible(false);
    this.warmwatHud.setPostcardVisible(false);
    this.points.setAllowed(false);
    this.hud.setLook("lowpoly");
    this.hud.setLookEnabled(false);
    this.filmHud.setVisible(true);
    this.filmHud.setHeadless(this.filmHeadless);
    this.renderRuntime.setFilmLocked(true);
    this.renderRuntime.setFilmActive(true);
    this.controls.enabled = false;
    this.setLayerMode("lowpoly");
    this.labels?.setVisible(false);
    if (autoplay && !this.filmHeadless) {
      this.filmHud.setPlaying(true);
    }
  }

  private enterFilmMode(startTime: number, autoplay: boolean): void {
    this.queueFilmEnter(startTime, autoplay);
    this.tryStartFilm(autoplay);
  }

  private tryStartFilm(autoplay: boolean): void {
    if (!this.filmEnterQueued) return;
    this.ensurePark();
    if (!this.park) return;
    this.filmEnterQueued = false;
    this.film = new FilmDirector({
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      reconstruction: this.reconstruction,
      park: this.park,
      courtyard: this.courtyard,
      wind: this.wind,
      lights: this.lights,
      sky: this.sky,
      hud: this.filmHud,
      score: this.filmScore,
      headless: this.filmHeadless,
      preview: this.filmPreview,
    });
    this.film.enter(this.filmBootTime);
    this.noteDeferredContent();
    this.refreshDeferredRender();
    if (autoplay && !this.filmHeadless) this.film.play();
    else this.film.pause();
    this.filmApiReady = true;
    this.exposeFilmApi();
    if (this.filmHeadless) {
      this.renderer.setAnimationLoop(null);
      this.renderer.render(this.scene, this.camera);
    }
  }

  private exitFilmMode(): void {
    this.film?.exit();
    this.film = null;
    this.filmMode = false;
    this.filmEnterQueued = false;
    this.hud.setFilmMode(false);
    this.weather.setEnabled(true);
    this.weatherHud.setVisible(true);
    this.weatherHud.setWeather(this.weather.getWeather());
    this.warmwat.setActive(this.layerMode !== "tiles");
    this.warmwatHud.setVisible(this.layerMode !== "tiles");
    this.points.setAllowed(this.layerMode === "lowpoly");
    this.hud.setLookEnabled(this.layerMode === "lowpoly");
    this.hud.setLook(this.points.getLook());
    this.filmHud.setVisible(false);
    this.renderRuntime.setFilmActive(false);
    this.renderRuntime.setFilmLocked(this.filmHeadless);
    this.controls.enabled = true;
    this.labels?.setVisible(this.reconstruction.getMode() !== "tiles");
    this.setTimeOfDay(this.timeOfDay);
    this.applyPreset("overview", false);
    const url = new URL(window.location.href);
    url.searchParams.delete("mode");
    url.searchParams.delete("headless");
    url.searchParams.delete("preview");
    url.searchParams.delete("t");
    window.history.replaceState({}, "", url);
  }

  private tickFilm(dt: number): void {
    this.handleTerrainSnap(true);
    this.tryStartFilm(this.filmAutoplay);
    const playDt = this.filmHeadless ? 0 : dt;
    if (this.film) {
      this.film.tick(this.film.playing ? playDt : 0);
    }
    this.lowpoly.update(this.wind);
    this.swifts.update(this.film?.timeSec ?? 0, this.wind);
    this.ripples.update(this.film?.timeSec ?? 0);
    this.galleryAir.group.visible = false;
    if (this.tileset.loaded && (!this.filmHeadless || !this.snap.reconstructionSnapped)) {
      this.tileset.update(this.camera, this.renderer);
    }
    this.renderRuntime.beginFrame({
      filmActive: true,
      courtyardLive: true,
      foliageLive: true,
      windTime: this.film?.timeSec ?? 0,
      shadowsWanted: !this.filmPreview,
      galleryShadows: false,
    });
    this.renderer.render(this.scene, this.camera);
  }

  private handleTerrainSnap(filmMode: boolean): void {
    const telemetry = this.tileset.getTelemetry();
    this.hud.setTelemetry(telemetry, this.camera.position.y);
    if (filmMode || this.layerMode === "lowpoly") return;
    const shouldSnap =
      this.tileset.loaded &&
      telemetry.loadedTiles > 4 &&
      telemetry.loadedTiles !== this.snap.lastSnapLoadedTiles;
    if (filmMode && shouldSnap) this.film?.restoreRest();
    const result = applyTerrainSnap(this.snap, {
      tileset: this.tileset,
      courtyard: this.courtyard,
      reconstruction: this.reconstruction,
      lowpoly: this.lowpoly,
      park: this.park,
      swifts: this.swifts,
      ripples: this.ripples,
      sanctuary: this.sanctuary,
    });
    if (result.courtyardApplied || result.reconstructionApplied) {
      this.cameraRig.syncCourtyardPreset(this.courtyard.origin, result.courtyardFirst);
      this.courtyardInput.groundPlane.constant = -this.courtyard.origin.y;
      this.weather.setHeights(this.reconstruction.groundY, this.reconstruction.waterY);
      this.warmwat.setHeights(this.reconstruction.groundY, this.reconstruction.waterY);
      this.warmwat.reveal()?.restore();
      this.revealProgress = 1;
      this.renderRuntime.markWorldChanged();
    }
    if (!result.reconstructionApplied) return;
    if (!filmMode) {
      this.cameraRig.syncActivePresetElevation(
        result.reconstructionFirst ||
          this.cameraRig.activePreset === "baluster-gallery" ||
          this.cameraRig.activePreset === "baluster-detail",
        this.courtyard.origin,
      );
      this.aimActiveLights();
    } else if (this.film) {
      this.film.enter(this.film.timeSec);
    }
  }

  private updateTilesetStatus(): void {
    if (this.layerMode === "lowpoly") {
      if (this.worldReady) {
        this.hud.setStatus(
          this.points.isActive() ? "Point-cloud Angkor Wat" : "Stylized low-poly Angkor Wat",
        );
      }
      return;
    }
    const telemetry = this.tileset.getTelemetry();
    if (telemetry.loadedTiles > 0 && telemetry.downloadingTiles > 0) {
      this.hud.setStatus("Streaming higher-detail tiles…");
    } else if (telemetry.loadedTiles > 0) {
      this.hud.setStatus("Live Planet / Geofox 3D Tiles");
    } else {
      this.hud.setStatus("Loading live 3D Tiles…");
    }
  }

  private exposeFilmApi(): void {
    const app = this;
    exposeFilmApi({
      get film() {
        return app.film;
      },
      get filmApiReady() {
        return app.filmApiReady;
      },
      beforeRender: () => {
        app.renderRuntime.markWorldChanged();
        app.renderer.shadowMap.needsUpdate = true;
      },
      get reconstructionSnapped() {
        return app.snap.reconstructionSnapped;
      },
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      canvas: this.canvas,
      reconstruction: this.reconstruction,
    });
  }

  private syncZoom() {
    const zoom = applyContinuousZoom(
      this.camera,
      this.controls,
      this.scene,
      TIME_OF_DAY[this.timeOfDay],
      this.reconstruction.groundY,
    );
    this.park?.setLod(zoom.altitudeM);
    this.ensureWarmWatSkyFar();
    return zoom;
  }

  private ensureWarmWatSkyFar(): void {
    if (!this.warmwat.isActive() || this.camera.far >= CAMERA_FAR) return;
    this.camera.far = CAMERA_FAR;
    this.camera.updateProjectionMatrix();
  }

  private applyPreset(id: CameraPresetId, animate: boolean): void {
    if (id === "park-atlas") this.ensurePark();
    this.cameraRig.applyPreset(id, animate, () => {
      this.labels?.setSelected(null);
      this.hud.setActivePreset(id);
      if (id === "living-courtyard") {
        this.courtyardInput.gustMode = true;
        this.hud.setGustMode(true);
      }
      this.aimActiveLights();
      this.applyWeatherAtmosphere();
    });
    if (!animate) this.syncZoom();
  }

  private flyToTemple(temple: AngkorTemple, animate = true): void {
    this.ensurePark();
    if (!this.park) return;
    if (temple.id === "angkor-wat") {
      this.applyPreset("overview", animate);
      return;
    }
    this.hud.setActivePreset("park-atlas");
    this.aimActiveLights();
    const flew = this.cameraRig.flyToTemple(
      temple,
      this.park,
      this.reconstruction.groundY,
      animate,
    );
    if (flew && !animate) this.syncZoom();
  }

  private applyPendingPointsLook(): void {
    if (!this.pendingPointsLook || this.filmMode || !this.worldReady) return;
    this.pendingPointsLook = false;
    this.setLook("points");
  }

  private setLook(look: LookMode): void {
    if (look === "points" && (this.filmMode || this.layerMode !== "lowpoly")) {
      this.hud.setLook(this.points.getLook());
      return;
    }
    this.points.setLook(look);
    this.hud.setLook(this.points.getLook());
    if (this.points.isActive()) {
      this.hud.setStatus("Point-cloud Angkor Wat");
    } else if (this.layerMode === "lowpoly" && this.worldReady) {
      this.hud.setStatus("Stylized low-poly Angkor Wat");
    }
    this.renderRuntime.markWorldChanged();
  }

  private syncPointsLook(): void {
    const allowed = !this.filmMode && this.layerMode === "lowpoly";
    this.points.setAllowed(allowed);
    this.hud.setLookEnabled(allowed);
    this.hud.setLook(this.points.getLook());
  }

  private setLayerMode(mode: ReconstructionLayerMode): void {
    this.layerMode = mode;
    if (mode !== "lowpoly") {
      this.tileset.ensure(this.camera, (message) => this.hud.setStatus(message));
    }
    this.reconstruction.setMode(mode, this.tileset.tilesRoot);
    this.tileset.group.visible = mode !== "lowpoly";
    const showWorld = mode === "lowpoly";
    this.lowpoly.setVisible(showWorld);
    this.park?.setVisible(mode !== "tiles");
    this.labels?.setVisible(mode !== "tiles" && !this.filmMode);
    this.swifts.group.visible = mode !== "tiles";
    this.ripples.group.visible = mode !== "tiles";
    this.courtyard.group.visible = mode !== "tiles";
    this.hud.setLayerMode(mode);
    this.syncWarmWatActivity();
    this.syncPointsLook();
    if (mode === "lowpoly") {
      this.restoreBakedElevation();
      this.hud.setStatus(
        this.worldReady ? "Stylized low-poly Angkor Wat" : "Loading Angkor Wat…",
      );
    }
    this.renderRuntime.markWorldChanged();
    void this.renderRuntime.prepareModeChange();
  }

  private restoreBakedElevation(): void {
    this.reconstruction.applyElevation(BAKED_ELEVATION.groundY, BAKED_ELEVATION.waterY);
    this.lowpoly.setHeights(BAKED_ELEVATION.groundY, BAKED_ELEVATION.waterY);
    this.park?.setHeights(BAKED_ELEVATION.groundY, BAKED_ELEVATION.waterY);
    this.swifts.setCenter(this.sanctuary, BAKED_ELEVATION.groundY);
    this.ripples.setWaterY(BAKED_ELEVATION.waterY);
    this.weather.setHeights(BAKED_ELEVATION.groundY, BAKED_ELEVATION.waterY);
    this.warmwat.setHeights(BAKED_ELEVATION.groundY, BAKED_ELEVATION.waterY);
    this.warmwat.reveal()?.restore();
    this.revealProgress = 1;
    this.courtyard.setGroundY(BAKED_ELEVATION.groundY);
    this.courtyardInput.groundPlane.constant = -this.courtyard.origin.y;
    syncPresetElevations(BAKED_ELEVATION.groundY, BAKED_ELEVATION.waterY);
    this.cameraRig.syncCourtyardPreset(this.courtyard.origin, false);
    this.snap.reconstructionSnapped = false;
    this.snap.courtyardSnapped = false;
    this.snap.lastSnapLoadedTiles = 0;
    this.snap.lastSnapActiveTiles = 0;
  }

  private setTimeOfDay(id: TimeOfDayId): void {
    this.timeOfDay = id;
    const preset = TIME_OF_DAY[id];
    applyTimeOfDay(this.scene, this.lights, preset);
    this.reconstruction.water.setAtmosphere(preset.waterColor, preset.skyHorizon);
    this.hud.setTimeOfDay(id);
    this.aimActiveLights();
    this.applyWeatherAtmosphere();
    this.renderRuntime.markWorldChanged();
  }

  private setWeather(id: WeatherId): void {
    if (this.filmMode) return;
    this.weather.setWeather(id);
    this.weatherHud.setWeather(id);
    if (!this.weatherSyncFromHost && this.warmwat.isActive()) {
      const event: WatEvent = id === "monsoon" ? "storm" : id === "night" ? "night" : "clear";
      this.warmwat.host.emit(event);
    }
    this.renderRuntime.markWorldChanged();
  }

  private onWarmWatEvent(event: WatEvent): void {
    if (this.filmMode || !this.warmwat.isActive()) return;
    if (this.rebuildActive) this.finishWarmWatReveal();
    if (event === "dawn") this.setTimeOfDay("dawn");
    if (event === "evening") {
      this.setTimeOfDay("dusk");
      if (this.warmwat.typing()?.isOpen()) this.offerWarmWatPostcard();
    }
    const next: WeatherId | null =
      event === "storm" || event === "rain"
        ? "monsoon"
        : event === "night"
          ? "night"
          : event === "clear" || event === "rainbow"
            ? "clear"
            : null;
    if (!next || this.weather.getWeather() === next) return;
    this.weatherSyncFromHost = true;
    this.setWeather(next);
    this.weatherSyncFromHost = false;
  }

  private syncWarmWatActivity(): void {
    if (!this.warmwatReady) return;
    const active = !this.filmMode && this.layerMode !== "tiles";
    if (!active) this.closeWarmWatTyping(true);
    this.warmwat.setActive(active);
    this.warmwat.setSoundEnabled(this.sound.enabled);
    this.weather.setLanternsEnabled(!active);
    this.warmwatHud.setVisible(active);
    this.warmwatPeople = active ? this.scene.getObjectByName("warmwat-people") ?? null : null;
    this.warmwatNaga = active ? this.scene.getObjectByName("warmwat-naga") ?? null : null;
    if (!active) {
      this.typingBound = false;
      this.rebuildActive = false;
      this.warmwatHud.setPostcardVisible(false);
      this.revealProgress = 1;
      this.setPresetBarVisible(true);
      this.walkFly.enabled = true;
    } else {
      this.bindWarmWatTyping();
    }
  }

  private bindWarmWatTyping(): void {
    const typing = this.warmwat.typing();
    if (!typing || this.typingBound) return;
    this.typingBound = true;
    typing.onText((text) => this.onWarmWatTyped(text));
    typing.onClose(() => this.closeWarmWatTyping(true));
  }

  private openWarmWatTyping(): void {
    const typing = this.warmwat.typing();
    if (!typing || this.filmMode || this.layerMode === "tiles") return;
    this.bindWarmWatTyping();
    if (typing.isOpen()) {
      this.closeWarmWatTyping(true);
      return;
    }
    this.showWarmWatTyping();
  }

  private startWarmWatRebuild(): void {
    const typing = this.warmwat.typing();
    if (!typing || this.filmMode || this.layerMode === "tiles") return;
    this.bindWarmWatTyping();
    this.showWarmWatTyping();
    this.rebuildActive = true;
    this.revealProgress = 0;
    this.warmwat.reveal()?.setProgress(0);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private showWarmWatTyping(): void {
    const typing = this.warmwat.typing();
    if (!typing) return;
    typing.open();
    this.setPresetBarVisible(false);
    this.setWalkHintVisible(false);
    this.hudRootEl.classList.add("is-warmwat-typing");
    this.walkFly.enabled = false;
  }

  private closeWarmWatTyping(restoreReveal: boolean): void {
    const typing = this.warmwat.typing();
    typing?.close();
    this.setPresetBarVisible(true);
    this.setWalkHintVisible(true);
    this.hudRootEl.classList.remove("is-warmwat-typing");
    this.walkFly.enabled = true;
    this.rebuildActive = false;
    if (restoreReveal) {
      this.warmwat.reveal()?.restore();
      this.revealProgress = 1;
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private onWarmWatTyped(text: string): void {
    if (!this.warmwat.typing()?.isOpen() || !this.rebuildActive) return;
    const progress = Math.min(1, text.length / 40);
    this.revealProgress = progress;
    this.warmwat.reveal()?.setProgress(progress);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private finishWarmWatReveal(): void {
    this.rebuildActive = false;
    this.revealProgress = 1;
    this.warmwat.reveal()?.restore();
    this.renderer.shadowMap.needsUpdate = true;
  }

  private offerWarmWatPostcard(): void {
    this.revealProgress = 1;
    this.warmwat.reveal()?.setProgress(1);
    this.warmwatHud.setPostcardVisible(true);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private async downloadWarmWatPostcard(): Promise<void> {
    const extras = this.warmwat.extras();
    const typing = this.warmwat.typing();
    if (!extras || !typing) return;
    const canvas = await extras.postcard(typing.text());
    const link = document.createElement("a");
    link.download = "angkor-wat-postcard.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  private setPresetBarVisible(visible: boolean): void {
    const bar = this.hudRootEl.querySelector<HTMLElement>(".hud-presets");
    if (!bar) return;
    bar.hidden = !visible;
    bar.style.display = visible ? "" : "none";
  }

  private setWalkHintVisible(visible: boolean): void {
    const hint = this.hudRootEl.querySelector<HTMLElement>(".hud-hint");
    if (!hint) return;
    hint.hidden = !visible;
    hint.style.display = visible ? "" : "none";
  }

  private syncWarmWatRevealAndPeople(): void {
    const people = this.warmwatPeople;
    if (!people) return;
    const typingOpen = Boolean(this.warmwat.typing()?.isOpen());
    if (typingOpen && this.revealProgress < 0.999) people.visible = false;
  }

  private rippleNagaIfVisible(time: number): void {
    const naga = this.warmwatNaga;
    const water = this.warmwat.water();
    if (!naga || !water) return;
    if (naga.visible && (!this.nagaWasVisible || time - this.lastNagaRipple > 0.45)) {
      water.ripple(naga.position.x, naga.position.z, this.nagaWasVisible ? 0.7 : 1.2);
      this.lastNagaRipple = time;
    }
    this.nagaWasVisible = naga.visible;
  }

  private reassertExplorationAtmosphere(): void {
    if (this.filmMode) return;
    if (this.warmwat.isActive()) {
      const preset = TIME_OF_DAY[this.timeOfDay];
      if (this.scene.background instanceof Color) this.scene.background.set(preset.skyHorizon);
      if (this.scene.fog instanceof Fog) this.scene.fog.color.set(preset.fogColor);
      this.lights.sun.color.set(preset.sunColor);
      this.lights.sun.intensity = preset.sunIntensity;
      this.lights.hemisphere.color.set(preset.hemisphereSky);
      this.lights.hemisphere.groundColor.set(preset.hemisphereGround);
      this.lights.hemisphere.intensity = preset.hemisphereIntensity;
      this.lights.ambient.color.set(preset.ambientColor);
      this.lights.ambient.intensity = preset.ambientIntensity;
      this.lights.fill.color.set(preset.fillColor);
      this.lights.fill.intensity = preset.fillIntensity;
      this.lights.courtyardBacklight.color.set(0xffd7a1);
      this.reconstruction.water.setAtmosphere(preset.waterColor, preset.skyHorizon);
      this.sky.setWeatherMood(0, 0, 0, 0);
      this.aimActiveLights();
    }
    this.applyWeatherAtmosphere();
    this.applyWarmWatMoodPalette();
  }

  private applyWarmWatMoodPalette(): void {
    if (!this.warmwat.isActive() || this.filmMode) return;
    if (!moodIsClear(this.weather.getMood())) return;
    if (this.timeOfDay === "dawn" || this.timeOfDay === "dusk") return;
    const mood = this.warmwat.host.mood;
    const weight = mood.rainbow + mood.lamps;
    if (weight < 0.04) return;
    const palette = moodPalette(mood);
    const preset = TIME_OF_DAY[this.timeOfDay];
    this.sky.setTimeOfDay(
      {
        ...preset,
        skyZenith: palette.skyTop,
        skyHorizon: palette.skyHorizon,
        fogColor: palette.fog,
        waterColor: palette.water,
        sunColor: palette.sun,
      },
      this.lights.sun.position.clone().sub(this.lights.sun.target.position).normalize(),
    );
    this.reconstruction.water.setAtmosphere(palette.water, palette.skyHorizon);
  }

  private applyWeatherAtmosphere(): void {
    if (this.filmMode) return;
    const preset = TIME_OF_DAY[this.timeOfDay];
    const mood = this.weather.getMood();
    if (moodIsClear(mood)) {
      if (!this.weatherWasActive) return;
      applyTimeOfDay(this.scene, this.lights, preset);
      this.reconstruction.water.setAtmosphere(preset.waterColor, preset.skyHorizon);
      this.reconstruction.water.setWeather(0, 0, 0);
      this.sky.setWeatherMood(0, 0, 0, 0);
      this.wind.setWeatherBoost(1);
      this.ripples.setRain(0);
      this.lights.courtyardBacklight.color.set(0xffd7a1);
      this.aimActiveLights();
      this.weather.applyAtmosphere(preset);
      this.weatherWasActive = false;
      return;
    }
    this.weatherWasActive = true;
    this.weather.applyAtmosphere(preset);
  }

  private aimActiveLights(): void {
    aimActiveLights(
      this.cameraRig.activePreset,
      this.timeOfDay,
      this.lights,
      this.sky,
      this.reconstruction,
      this.courtyard,
    );
    this.weather.noteAimedLights();
  }

  private readonly resize = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(height, 1);
    this.camera.updateProjectionMatrix();
    this.renderRuntime.applyResize(width, height);
  };

  private exposeDebugApi(): void {
    const debugApi = {
      getState: () => ({
        preset: this.cameraRig.activePreset,
        camera: this.camera.position.toArray(),
        target: this.controls.target.toArray(),
        telemetry: this.tileset.getTelemetry(),
        tilesLoaded: this.tileset.loaded,
        firstTilesReady: this.tileset.getTelemetry().loadedTiles > 0,
        courtyard: this.courtyard.origin.toArray(),
        courtyardSnapped: this.snap.courtyardSnapped,
        reconstructionSnapped: this.snap.reconstructionSnapped,
        gallery: this.reconstruction.gallery.origin.toArray(),
        groundY: this.reconstruction.groundY,
        waterY: this.reconstruction.waterY,
        layerMode: this.reconstruction.getMode(),
        look: this.points.getLook(),
        pointsActive: this.points.isActive(),
        timeOfDay: this.timeOfDay,
        weather: this.weather.getWeather(),
        weatherMood: this.weather.getMood(),
        warmwatActive: this.warmwat.isActive(),
        warmwatMood: { ...this.warmwat.host.mood },
        naga: (() => {
          const naga = this.scene.getObjectByName("warmwat-naga");
          return naga
            ? { visible: naga.visible, position: naga.position.toArray() }
            : null;
        })(),
        soundEnabled: this.sound.enabled,
        windReversed: this.wind.reversed,
        gustCount: this.wind.getGustCount(),
        drawCalls: this.renderer.info.render.calls,
        templeDrawCalls: this.reconstruction.temple.drawCalls,
        templeCount: ANGKOR_TEMPLE_COUNT,
        parkVisible: this.park?.group.visible ?? false,
        worldReady: this.worldReady,
        foliageReady: this.lowpoly.foliageReady,
        loadPending: this.loadQueue.pending,
        triangles: this.renderer.info.render.triangles,
        ...this.renderRuntime.getDebugState(),
      }),
      applyPreset: (id: CameraPresetId) => this.applyPreset(id, false),
      flyToTemple: (id: string, animate = true) => {
        this.ensurePark();
        const temple = this.park?.findTemple(id)?.temple;
        if (temple) this.flyToTemple(temple, animate);
      },
      setLayerMode: (mode: ReconstructionLayerMode) => this.setLayerMode(mode),
      setLook: (look: LookMode) => this.setLook(look),
      setSegmentVisible: (segment: Segment, visible: boolean) =>
        this.points.setSegmentVisible(segment, visible),
      setTimeOfDay: (id: TimeOfDayId) => this.setTimeOfDay(id),
      setWeather: (id: WeatherId) => this.setWeather(id),
      strikeWeather: () => this.weather.strikeNow(),
      emitWarmWat: (event: WatEvent) => this.warmwat.host.emit(event),
      openWarmWatTyping: () => this.openWarmWatTyping(),
      closeWarmWatTyping: () => this.closeWarmWatTyping(true),
      warmwatTyping: () => ({
        open: Boolean(this.warmwat.typing()?.isOpen()),
        text: this.warmwat.typing()?.text() ?? "",
        revealProgress: this.revealProgress,
      }),
      frameNaga: () => {
        const naga = this.scene.getObjectByName("warmwat-naga");
        if (!naga) return null;
        const waterY = this.reconstruction.waterY;
        this.camera.position.set(naga.position.x + 34, waterY + 16, naga.position.z + 48);
        this.controls.target.set(naga.position.x, waterY + 14, naga.position.z);
        this.controls.update();
        this.camera.lookAt(this.controls.target);
        return { visible: naga.visible, position: naga.position.toArray() };
      },
      reverseWind: () => this.wind.reverse(),
      pause: () => {
        this.renderer.setAnimationLoop(null);
        const zoom = this.syncZoom();
        this.renderRuntime.markWorldChanged();
        this.renderer.shadowMap.needsUpdate = true;
        this.points.applyPointsAtmosphere();
        this.renderer.render(this.scene, this.camera);
        if (this.park && this.labels) {
          this.labels.update(
            this.camera,
            this.park.temples.instances,
            this.reconstruction.getMode() !== "tiles" ? zoom.labelOpacity : 0,
            this.reconstruction.groundY,
          );
        }
      },
      resume: () => {
        this.lastTime = performance.now();
        this.renderer.setAnimationLoop(this.tick);
      },
    };
    (window as Window & { __ANGKOR__?: typeof debugApi }).__ANGKOR__ = debugApi;
  }
}
