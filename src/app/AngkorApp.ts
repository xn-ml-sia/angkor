import {
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { applyTimeOfDay, aimSun, sunOffsetFromPreset } from "../atmosphere/applyAtmosphere";
import { createSkyDome, type SkyDome } from "../atmosphere/skyDome";
import { TIME_OF_DAY, type TimeOfDayId } from "../atmosphere/timeOfDay";
import { createSpatialSoundscape, type SpatialSoundscape } from "../audio/spatialSound";
import { WalkFlyControls } from "../controls/walkFly";
import { applyContinuousZoom } from "../controls/continuousZoom";
import { ANGKOR_TEMPLE_COUNT, type AngkorTemple } from "../data/angkorTemples";
import { landmarkScenePosition } from "../geo/coordinates";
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
import {
  CAMERA_PRESETS,
  syncPresetElevations,
  type CameraPresetId,
} from "../scene/cameraPresets";
import {
  addSceneLights,
  applyAtmosphere,
  setGalleryShadowFrustum,
  setGalleryFill,
  setTempleFill,
  setTempleShadowFrustum,
  setTempleSunAppearance,
} from "../scene/lighting";
import { CAMERA_FAR, CAMERA_NEAR } from "../tiles/tilesetInspection";
import { createAngkorTileset, type AngkorTileset } from "../tiles/createTileset";
import { mountHud, type HudHandles } from "../ui/hud";
import { mountTempleDrawer } from "../ui/templeDrawer";
import { mountTempleLabels, type TempleLabels } from "../ui/templeLabels";
import { FilmDirector } from "../film/director";
import { mountFilmHud, type FilmHudHandles } from "../film/filmHud";
import { createFilmScore, type FilmScore } from "../film/score";
import { FILM_DURATION, FILM_FPS } from "../film/constants";
import { RenderRuntime } from "../render";

interface CameraTween {
  fromPosition: Vector3;
  toPosition: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
  startedAt: number;
  duration: number;
}

export class AngkorApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene: Scene;
  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly walkFly: WalkFlyControls;
  private readonly tileset: AngkorTileset;
  private readonly hud: HudHandles;
  private readonly wind = new WindField();
  private readonly courtyard: LivingCourtyard;
  private readonly reconstruction: ReconstructionLayer;
  private readonly galleryAir: GalleryAtmosphere;
  private readonly lights: ReturnType<typeof addSceneLights>;
  private readonly sky: SkyDome;
  private readonly lowpoly: LowPolyWorld;
  private readonly park: ParkWorld;
  private readonly labels: TempleLabels;
  private readonly swifts: SwiftFlock;
  private readonly ripples: LotusRipples;
  private readonly sound: SpatialSoundscape;
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly groundPlane = new Plane(new Vector3(0, 1, 0), 0);
  private readonly sanctuary = landmarkScenePosition("centralSanctuary");
  private tween: CameraTween | null = null;
  private holdCamera = false;
  private activePreset: CameraPresetId = "overview";
  private timeOfDay: TimeOfDayId = "golden";
  private running = false;
  private lastTime = 0;
  private firstTilesReady = false;
  private courtyardSnapped = false;
  private reconstructionSnapped = false;
  private lastSnapLoadedTiles = 0;
  private gustMode = false;
  private pointerDown = false;
  private pullingCloth = false;
  private lastPointerWorld = new Vector3();
  private shiftHeld = false;
  private readonly filmHud: FilmHudHandles;
  private readonly filmScore: FilmScore;
  private film: FilmDirector | null = null;
  private filmMode = false;
  private filmHeadless = false;
  private filmPreview = false;
  private filmBootTime = 0;
  private filmEnterQueued = false;
  private filmWaitStarted = 0;
  private filmAutoplay = false;
  private filmApiReady = false;
  private readonly renderRuntime: RenderRuntime;

  constructor(canvas: HTMLCanvasElement, hudRoot: HTMLElement) {
    this.canvas = canvas;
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

    this.tileset = createAngkorTileset();
    this.tileset.tiles.setCamera(this.camera);
    this.scene.add(this.tileset.tiles.group);

    this.courtyard = createLivingCourtyard();
    this.scene.add(this.courtyard.group);
    this.reconstruction = createReconstructionLayer();
    this.scene.add(this.reconstruction.group);
    this.galleryAir = createGalleryAtmosphere(this.reconstruction.gallery.origin);
    this.scene.add(this.galleryAir.group);

    this.lowpoly = createLowPolyWorld();
    this.scene.add(this.lowpoly.group);
    this.park = createParkWorld();
    this.scene.add(this.park.group);
    this.swifts = createSwiftFlock();
    this.scene.add(this.swifts.group);
    this.ripples = createLotusRipples(this.lowpoly.lotusPositions);
    this.scene.add(this.ripples.group);
    this.sound = createSpatialSoundscape();

    this.hud = mountHud(hudRoot, {
      onPreset: (id) => this.applyPreset(id, true),
      onDebugToggle: (enabled) => this.tileset.setDebugVisible(enabled),
      onGustToggle: (enabled) => {
        this.gustMode = enabled;
      },
      onReverseWind: () => this.wind.reverse(),
      onLayerMode: (mode) => this.setLayerMode(mode),
      onTimeOfDay: (id) => this.setTimeOfDay(id),
      onSoundToggle: (enabled) => {
        void this.sound.setEnabled(enabled).then(() => {
          this.hud.setSoundEnabled(this.sound.enabled);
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
    this.labels = mountTempleLabels(hudRoot);
    mountTempleDrawer(hudRoot, (temple) => {
      this.labels.setSelected(temple.id);
      this.flyToTemple(temple);
    });
    this.labels.root.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        "[data-temple-id]",
      );
      const id = button?.dataset.templeId;
      if (!id) return;
      const temple = this.park.findTemple(id)?.temple;
      if (temple) {
        this.labels.setSelected(temple.id);
        this.flyToTemple(temple);
      }
    });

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
    this.applyPreset("overview", false);
    this.exposeFilmApi();
    if (this.filmMode) {
      this.queueFilmEnter(this.filmBootTime, !this.filmHeadless);
    }
    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointerleave", this.onPointerUp);

    this.tileset.tiles.addEventListener("load-error", (event) => {
      console.error("3D Tiles load error", event.url, event.error);
      this.hud.setStatus("Tile load error — see console");
    });

    this.exposeDebugApi();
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

  private async handleContextRestored(): Promise<void> {
    await this.renderRuntime.prepareFirstFrame();
    this.lastTime = performance.now();
    if (this.running) this.renderer.setAnimationLoop(this.tick);
  }

  private readonly tick = (time: number) => {
    if (this.renderRuntime.contextLost) return;
    const dt = Math.max(0, Math.min(0.05, (time - this.lastTime) / 1000));
    this.lastTime = time;

    if (this.filmMode) {
      this.tickFilm(dt);
      return;
    }

    this.updateTween();
    this.walkFly.update(dt, this.reconstruction.groundY, this.shiftHeld);
    this.controls.update();
    const zoom = this.syncZoom();
    const showPark = this.reconstruction.getMode() !== "tiles";
    this.wind.update(dt);
    this.courtyard.update(dt, this.wind);
    this.reconstruction.update(time / 1000);
    this.lowpoly.update(this.wind);
    this.swifts.update(time / 1000, this.wind);
    this.ripples.update(time / 1000);
    this.galleryAir.setOrigin(this.reconstruction.gallery.origin);
    this.galleryAir.update(dt, this.wind, time / 1000);
    this.galleryAir.group.visible = this.reconstruction.gallery.group.visible;
    this.sound.update(
      this.camera.position,
      this.wind,
      [
        ...this.reconstruction.water.pondCenters,
        this.reconstruction.water.moatCenter,
      ],
      this.sanctuary.clone().setY(this.reconstruction.groundY + 28),
    );
    this.tileset.update(this.camera, this.renderer);
    this.renderRuntime.beginFrame({
      filmActive: false,
      courtyardLive:
        this.courtyard.group.visible &&
        this.camera.position.distanceTo(this.courtyard.origin) < 90,
      foliageLive: this.lowpoly.group.visible,
      windTime: this.wind.time,
      shadowsWanted: zoom.altitudeM < 1800,
      galleryShadows:
        this.activePreset === "baluster-gallery" || this.activePreset === "baluster-detail",
    });
    this.renderer.render(this.scene, this.camera);
    this.labels.update(
      this.camera,
      this.park.temples.instances,
      showPark ? zoom.labelOpacity : 0,
      this.reconstruction.groundY,
    );

    const telemetry = this.tileset.getTelemetry();
    this.hud.setTelemetry(telemetry, this.camera.position.y);

    if (
      telemetry.loadedTiles > 4 &&
      telemetry.loadedTiles !== this.lastSnapLoadedTiles
    ) {
      const snapped = this.courtyard.snapToTerrain(this.tileset.tiles.group);
      if (snapped) {
        const firstSnap = !this.courtyardSnapped;
        this.courtyardSnapped = true;
        this.lastSnapLoadedTiles = telemetry.loadedTiles;
        this.syncCourtyardPreset(firstSnap);
        this.groundPlane.constant = -this.courtyard.origin.y;
        this.renderRuntime.markWorldChanged();
      }

      const reconstructionSnapped = this.reconstruction.snapToTerrain(
        this.tileset.tiles.group,
      );
      if (reconstructionSnapped) {
        const firstReconstructionSnap = !this.reconstructionSnapped;
        this.reconstructionSnapped = true;
        this.lastSnapLoadedTiles = telemetry.loadedTiles;
        syncPresetElevations(
          this.reconstruction.groundY,
          this.reconstruction.waterY,
        );
        this.lowpoly.setHeights(
          this.reconstruction.groundY,
          this.reconstruction.waterY,
        );
        this.park.setHeights(
          this.reconstruction.groundY,
          this.reconstruction.waterY,
        );
        this.swifts.setCenter(this.sanctuary, this.reconstruction.groundY);
        this.ripples.setWaterY(this.reconstruction.waterY);
        this.syncActivePresetElevation(
          firstReconstructionSnap ||
            this.activePreset === "baluster-gallery" ||
            this.activePreset === "baluster-detail",
        );
        this.aimActiveLights();
        this.renderRuntime.markWorldChanged();
      }
    }

    const mode = this.reconstruction.getMode();
    if (!this.firstTilesReady && telemetry.loadedTiles > 0) {
      this.firstTilesReady = true;
      this.hud.setStatus(
        mode === "lowpoly"
          ? "Stylized low-poly Angkor Wat"
          : "Live Planet / Geofox 3D Tiles",
      );
    } else if (this.firstTilesReady && telemetry.downloadingTiles > 0 && mode !== "lowpoly") {
      this.hud.setStatus("Streaming higher-detail tiles…");
    } else if (this.firstTilesReady) {
      this.hud.setStatus(
        mode === "lowpoly"
          ? "Stylized low-poly Angkor Wat"
          : "Live Planet / Geofox 3D Tiles",
      );
    }
  };

  private queueFilmEnter(startTime: number, autoplay: boolean): void {
    this.filmMode = true;
    this.filmBootTime = startTime;
    this.filmAutoplay = autoplay;
    this.filmEnterQueued = true;
    this.filmWaitStarted = performance.now();
    this.filmApiReady = false;
    this.hud.setFilmMode(true);
    this.filmHud.setVisible(true);
    this.filmHud.setHeadless(this.filmHeadless);
    this.renderRuntime.setFilmLocked(true);
    this.renderRuntime.setFilmActive(true);
    this.controls.enabled = false;
    this.setLayerMode("lowpoly");
    this.labels.setVisible(false);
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
    const waited = performance.now() - this.filmWaitStarted;
    if (!this.reconstructionSnapped && waited < (this.filmHeadless ? 20000 : 40000)) return;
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
    this.filmHud.setVisible(false);
    this.renderRuntime.setFilmActive(false);
    this.renderRuntime.setFilmLocked(this.filmHeadless);
    this.controls.enabled = true;
    this.labels.setVisible(this.reconstruction.getMode() !== "tiles");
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
    this.handleTerrainSnap();
    this.tryStartFilm(this.filmAutoplay);
    const playDt = this.filmHeadless ? 0 : dt;
    if (this.film) {
      this.film.tick(this.film.playing ? playDt : 0);
    }
    this.lowpoly.update(this.wind);
    this.swifts.update(this.film?.timeSec ?? 0, this.wind);
    this.ripples.update(this.film?.timeSec ?? 0);
    this.galleryAir.group.visible = false;
    if (!this.filmHeadless || !this.reconstructionSnapped) {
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

  private handleTerrainSnap(): void {
    const telemetry = this.tileset.getTelemetry();
    this.hud.setTelemetry(telemetry, this.camera.position.y);
    if (
      telemetry.loadedTiles > 4 &&
      telemetry.loadedTiles !== this.lastSnapLoadedTiles
    ) {
      this.film?.restoreRest();
      const snapped = this.courtyard.snapToTerrain(this.tileset.tiles.group);
      if (snapped) {
        const firstSnap = !this.courtyardSnapped;
        this.courtyardSnapped = true;
        this.lastSnapLoadedTiles = telemetry.loadedTiles;
        this.syncCourtyardPreset(firstSnap);
        this.groundPlane.constant = -this.courtyard.origin.y;
        this.renderRuntime.markWorldChanged();
      }

      const reconstructionSnapped = this.reconstruction.snapToTerrain(
        this.tileset.tiles.group,
      );
      if (reconstructionSnapped) {
        const firstReconstructionSnap = !this.reconstructionSnapped;
        this.reconstructionSnapped = true;
        this.lastSnapLoadedTiles = telemetry.loadedTiles;
        syncPresetElevations(
          this.reconstruction.groundY,
          this.reconstruction.waterY,
        );
        this.lowpoly.setHeights(
          this.reconstruction.groundY,
          this.reconstruction.waterY,
        );
        this.park.setHeights(
          this.reconstruction.groundY,
          this.reconstruction.waterY,
        );
        this.swifts.setCenter(this.sanctuary, this.reconstruction.groundY);
        this.ripples.setWaterY(this.reconstruction.waterY);
        if (!this.filmMode) {
          this.syncActivePresetElevation(
            firstReconstructionSnap ||
              this.activePreset === "baluster-gallery" ||
              this.activePreset === "baluster-detail",
          );
          this.aimActiveLights();
        } else if (this.film) {
          this.film.enter(this.film.timeSec);
        } else {
          void firstReconstructionSnap;
        }
        this.renderRuntime.markWorldChanged();
      }
    }
  }

  private exposeFilmApi(): void {
    const app = this;
    const api = {
      seek: (timeSec: number) => {
        app.film?.seek(timeSec);
        app.renderRuntime.markWorldChanged();
        app.renderer.shadowMap.needsUpdate = true;
        app.renderer.render(app.scene, app.camera);
      },
      capture: (timeSec?: number, mime = "image/png") => {
        if (typeof timeSec === "number") app.film?.seek(timeSec);
        app.renderRuntime.markWorldChanged();
        app.renderer.shadowMap.needsUpdate = true;
        app.renderer.render(app.scene, app.camera);
        const source = app.canvas;
        const out = document.createElement("canvas");
        out.width = source.width;
        out.height = source.height;
        const ctx = out.getContext("2d");
        if (!ctx) return source.toDataURL(mime, 0.86);
        const title = document.querySelector<HTMLElement>("[data-film-title]");
        const fade = document.querySelector<HTMLElement>("[data-film-fade]");
        const titleOpacity = title ? Number(title.style.opacity || "0") : 0;
        const fadeOpacity = fade ? Number(fade.style.opacity || "0") : 0;
        if (titleOpacity <= 0.01 && fadeOpacity <= 0.01) {
          return source.toDataURL(mime, 0.86);
        }
        ctx.drawImage(source, 0, 0);
        if (titleOpacity > 0.01) {
          ctx.save();
          ctx.globalAlpha = titleOpacity;
          ctx.fillStyle = "#f7f1e6";
          ctx.textAlign = "center";
          ctx.font = `600 ${Math.round(out.width * 0.062)}px Cinzel, Georgia, serif`;
          ctx.fillText("A N G K O R", out.width * 0.5, out.height * 0.46);
          ctx.fillStyle = "#f0d3a0";
          ctx.font = `500 ${Math.round(out.width * 0.016)}px Cinzel, Georgia, serif`;
          ctx.fillText("THE KINGDOM OF STONE", out.width * 0.5, out.height * 0.52);
          ctx.restore();
        }
        if (fadeOpacity > 0.01) {
          ctx.fillStyle = `rgba(0,0,0,${fadeOpacity})`;
          ctx.fillRect(0, 0, out.width, out.height);
        }
        return out.toDataURL(mime, 0.86);
      },
      duration: FILM_DURATION,
      fps: FILM_FPS,
      get ready() {
        return app.filmApiReady;
      },
      debug: () => {
        const direction = app.camera.getWorldDirection(new Vector3());
        const tower = app.scene.getObjectByName("central-prasat");
        const towerWorld = tower ? tower.getWorldPosition(new Vector3()).toArray() : null;
        return {
          timeSec: app.film?.timeSec ?? null,
          camera: app.camera.position.toArray(),
          quaternion: app.camera.quaternion.toArray(),
          direction: direction.toArray(),
          fov: app.camera.fov,
          towerWorld,
          templeVisible: app.reconstruction.group.visible,
          snapped: app.reconstructionSnapped,
        };
      },
    };
    (window as Window & { __ANGKOR_FILM__?: typeof api }).__ANGKOR_FILM__ = api;
  }

  private syncZoom() {
    const zoom = applyContinuousZoom(
      this.camera,
      this.controls,
      this.scene,
      TIME_OF_DAY[this.timeOfDay],
      this.reconstruction.groundY,
    );
    this.park.setLod(zoom.altitudeM);
    return zoom;
  }

  private applyPreset(id: CameraPresetId, animate: boolean): void {
    const preset = CAMERA_PRESETS[id];
    this.activePreset = id;
    this.holdCamera = false;
    this.labels.setSelected(null);
    this.hud.setActivePreset(id);
    if (id === "living-courtyard") {
      this.gustMode = true;
      this.hud.setGustMode(true);
    }
    this.aimActiveLights();

    if (!animate) {
      this.camera.position.copy(preset.position);
      this.controls.target.copy(preset.target);
      this.controls.update();
      this.tween = null;
      this.syncZoom();
      return;
    }

    this.tween = {
      fromPosition: this.camera.position.clone(),
      toPosition: preset.position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: preset.target.clone(),
      startedAt: performance.now(),
      duration: id === "park-atlas" ? 1.7 : 1.15,
    };
  }

  private flyToTemple(temple: AngkorTemple, animate = true): void {
    if (temple.id === "angkor-wat") {
      this.applyPreset("overview", animate);
      return;
    }
    const instance = this.park.findTemple(temple.id);
    if (!instance) return;
    const ground = this.reconstruction.groundY;
    const hill = this.park.landscape.hillHeightAt(instance.position.x, instance.position.z);
    const target = instance.position.clone();
    target.y = ground + hill + instance.visitHeight * 0.42;
    const dist = instance.visitDistance;
    const position = new Vector3(
      target.x + dist * 0.72,
      target.y + dist * 0.48,
      target.z + dist * 0.78,
    );
    this.holdCamera = true;
    this.hud.setActivePreset("park-atlas");
    this.aimTempleLights();
    if (!animate) {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
      this.tween = null;
      this.syncZoom();
      return;
    }
    this.tween = {
      fromPosition: this.camera.position.clone(),
      toPosition: position,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      startedAt: performance.now(),
      duration: 1.85,
    };
  }

  private updateTween(): void {
    if (!this.tween) return;
    const t = Math.min(1, (performance.now() - this.tween.startedAt) / (this.tween.duration * 1000));
    const eased = 1 - (1 - t) ** 3;
    this.camera.position.lerpVectors(
      this.tween.fromPosition,
      this.tween.toPosition,
      eased,
    );
    this.controls.target.lerpVectors(
      this.tween.fromTarget,
      this.tween.toTarget,
      eased,
    );
    if (t >= 1) {
      this.tween = null;
    }
  }

  private syncCourtyardPreset(applyCamera: boolean): void {
    const preset = CAMERA_PRESETS["living-courtyard"];
    const ground = this.courtyard.origin.y;
    preset.target.set(this.courtyard.origin.x, ground + 1.15, this.courtyard.origin.z);
    preset.position.set(
      this.courtyard.origin.x + 5.6,
      ground + 2.35,
      this.courtyard.origin.z + 6.8,
    );
    if (applyCamera && this.activePreset === "living-courtyard" && !this.tween) {
      this.camera.position.copy(preset.position);
      this.controls.target.copy(preset.target);
    }
  }

  private setLayerMode(mode: ReconstructionLayerMode): void {
    this.reconstruction.setMode(mode, this.tileset.tiles.group);
    const showWorld = mode === "lowpoly";
    this.lowpoly.setVisible(showWorld);
    this.park.setVisible(mode !== "tiles");
    this.labels.setVisible(mode !== "tiles");
    this.swifts.group.visible = mode !== "tiles";
    this.ripples.group.visible = mode !== "tiles";
    this.courtyard.group.visible = mode !== "tiles";
    this.hud.setLayerMode(mode);
    if (mode === "lowpoly") {
      this.hud.setStatus("Stylized low-poly Angkor Wat");
    }
    this.renderRuntime.markWorldChanged();
    void this.renderRuntime.prepareModeChange();
  }

  private setTimeOfDay(id: TimeOfDayId): void {
    this.timeOfDay = id;
    const preset = TIME_OF_DAY[id];
    applyTimeOfDay(this.scene, this.lights, preset);
    const offset = sunOffsetFromPreset(preset, 1);
    this.sky.setTimeOfDay(preset, new Vector3(offset.x, offset.y, offset.z));
    this.reconstruction.water.setAtmosphere(preset.waterColor, preset.skyHorizon);
    this.hud.setTimeOfDay(id);
    this.aimActiveLights();
    this.renderRuntime.markWorldChanged();
  }

  private syncActivePresetElevation(applyCamera: boolean): void {
    if (this.activePreset === "living-courtyard") {
      this.syncCourtyardPreset(applyCamera);
      return;
    }
    const preset = CAMERA_PRESETS[this.activePreset];
    if (applyCamera && !this.tween && !this.holdCamera) {
      this.camera.position.copy(preset.position);
      this.controls.target.copy(preset.target);
    }
  }

  private aimActiveLights(): void {
    if (this.activePreset === "living-courtyard") {
      this.aimCourtyardLights();
      return;
    }
    if (
      this.activePreset === "baluster-gallery" ||
      this.activePreset === "baluster-detail"
    ) {
      this.aimGalleryLights();
      return;
    }
    this.aimTempleLights();
  }

  private aimTempleLights(): void {
    const sanctuary = CAMERA_PRESETS["central-sanctuary"].target;
    const ground = this.reconstruction.groundY;
    const tod = TIME_OF_DAY[this.timeOfDay];
    setTempleSunAppearance(this.lights.sun);
    setTempleShadowFrustum(this.lights.sun);
    setTempleFill(this.lights);
    this.lights.sun.color.set(tod.sunColor);
    this.lights.sun.intensity = tod.sunIntensity;
    this.lights.courtyardBacklight.intensity = 1.05;
    aimSun(this.lights.sun, sanctuary.x, ground, sanctuary.z, tod, 420);
    this.lights.courtyardBacklight.target.position.set(
      sanctuary.x,
      ground + 20,
      sanctuary.z,
    );
    this.lights.courtyardBacklight.position.set(
      sanctuary.x + 90,
      ground + 48,
      sanctuary.z - 70,
    );
    const offset = sunOffsetFromPreset(tod, 1);
    this.sky.setTimeOfDay(tod, new Vector3(offset.x, offset.y, offset.z));
  }

  private aimGalleryLights(): void {
    const origin = this.reconstruction.gallery.origin;
    const tod = TIME_OF_DAY[this.timeOfDay];
    setGalleryShadowFrustum(this.lights.sun);
    setGalleryFill(this.lights);
    this.lights.sun.color.set(tod.sunColor);
    this.lights.sun.intensity = Math.max(2.4, tod.sunIntensity + 0.8);
    this.lights.sun.target.position.set(origin.x, origin.y + 1.4, origin.z);
    this.lights.sun.position.set(origin.x + 12.2, origin.y + 7.6, origin.z - 10.4);
    this.lights.courtyardBacklight.target.position.set(
      origin.x,
      origin.y + 1.6,
      origin.z,
    );
    this.lights.courtyardBacklight.position.set(
      origin.x - 4,
      origin.y + 3.2,
      origin.z + 5,
    );
    this.lights.sun.shadow.camera.updateProjectionMatrix();
  }

  private aimCourtyardLights(): void {
    const { origin } = this.courtyard;
    const tod = TIME_OF_DAY[this.timeOfDay];
    setTempleSunAppearance(this.lights.sun);
    setTempleShadowFrustum(this.lights.sun);
    setTempleFill(this.lights);
    this.lights.sun.color.set(tod.sunColor);
    this.lights.sun.intensity = tod.sunIntensity;
    this.lights.courtyardBacklight.intensity = 1.15;
    aimSun(this.lights.sun, origin.x, origin.y, origin.z, tod, 28);
    this.lights.courtyardBacklight.target.position.copy(origin);
    this.lights.courtyardBacklight.position.set(
      origin.x + 6,
      origin.y + 5.5,
      origin.z - 9,
    );
  }

  private interactionActive(event: PointerEvent): boolean {
    return this.gustMode || event.shiftKey || this.shiftHeld;
  }

  private setPointerFromEvent(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  private projectPointerToCourtyard(): Vector3 | null {
    const hit = new Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return hit;
    }
    return null;
  }

  private readonly onPointerDown = (event: PointerEvent) => {
    if (!this.interactionActive(event)) return;
    this.pointerDown = true;
    this.controls.enabled = false;
    this.setPointerFromEvent(event);

    const clothHits = this.raycaster.intersectObject(this.courtyard.group, true);
    if (clothHits[0] && this.courtyard.tryBeginPull(clothHits[0].point)) {
      this.pullingCloth = true;
      return;
    }

    const ground = this.projectPointerToCourtyard();
    if (ground) {
      this.lastPointerWorld.copy(ground);
    }
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    if (!this.pointerDown) return;
    this.setPointerFromEvent(event);

    if (this.pullingCloth) {
      const clothHits = this.raycaster.intersectObject(this.courtyard.group, true);
      const point = clothHits[0]?.point ?? this.projectPointerToCourtyard();
      if (point) this.courtyard.dragPull(point);
      return;
    }

    const ground = this.projectPointerToCourtyard();
    if (!ground) return;
    const delta = ground.clone().sub(this.lastPointerWorld);
    if (delta.lengthSq() > 0.0004) {
      this.wind.addGust(ground, delta, 1.8 + delta.length() * 0.35, 7.5);
      this.lastPointerWorld.copy(ground);
    }
  };

  private readonly onPointerUp = () => {
    if (this.pullingCloth) {
      this.courtyard.endPull();
    }
    this.pointerDown = false;
    this.pullingCloth = false;
    this.controls.enabled = true;
  };

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Shift") this.shiftHeld = true;
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    if (event.key === "Shift") this.shiftHeld = false;
  };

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
        preset: this.activePreset,
        camera: this.camera.position.toArray(),
        target: this.controls.target.toArray(),
        telemetry: this.tileset.getTelemetry(),
        firstTilesReady: this.firstTilesReady,
        courtyard: this.courtyard.origin.toArray(),
        courtyardSnapped: this.courtyardSnapped,
        reconstructionSnapped: this.reconstructionSnapped,
        gallery: this.reconstruction.gallery.origin.toArray(),
        groundY: this.reconstruction.groundY,
        waterY: this.reconstruction.waterY,
        layerMode: this.reconstruction.getMode(),
        timeOfDay: this.timeOfDay,
        soundEnabled: this.sound.enabled,
        windReversed: this.wind.reversed,
        gustCount: this.wind.getGustCount(),
        drawCalls: this.renderer.info.render.calls,
        templeDrawCalls: this.reconstruction.temple.drawCalls,
        templeCount: ANGKOR_TEMPLE_COUNT,
        parkVisible: this.park.group.visible,
        triangles: this.renderer.info.render.triangles,
        ...this.renderRuntime.getDebugState(),
      }),
      applyPreset: (id: CameraPresetId) => this.applyPreset(id, false),
      flyToTemple: (id: string, animate = true) => {
        const temple = this.park.findTemple(id)?.temple;
        if (temple) this.flyToTemple(temple, animate);
      },
      setLayerMode: (mode: ReconstructionLayerMode) => this.setLayerMode(mode),
      setTimeOfDay: (id: TimeOfDayId) => this.setTimeOfDay(id),
      reverseWind: () => this.wind.reverse(),
      pause: () => {
        this.renderer.setAnimationLoop(null);
        const zoom = this.syncZoom();
        this.renderRuntime.markWorldChanged();
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.render(this.scene, this.camera);
        this.labels.update(
          this.camera,
          this.park.temples.instances,
          this.reconstruction.getMode() !== "tiles" ? zoom.labelOpacity : 0,
          this.reconstruction.groundY,
        );
      },
      resume: () => {
        this.lastTime = performance.now();
        this.renderer.setAnimationLoop(this.tick);
      },
    };
    (window as Window & { __ANGKOR__?: typeof debugApi }).__ANGKOR__ = debugApi;
  }
}
