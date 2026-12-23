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
import {
  createGalleryAtmosphere,
  type GalleryAtmosphere,
} from "../living/galleryAtmosphere";
import { createLivingCourtyard, type LivingCourtyard } from "../living/livingCourtyard";
import { WindField } from "../living/windField";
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

interface CameraTween {
  fromPosition: Vector3;
  toPosition: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
  elapsed: number;
  duration: number;
}

export class AngkorApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene: Scene;
  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly tileset: AngkorTileset;
  private readonly hud: HudHandles;
  private readonly wind = new WindField();
  private readonly courtyard: LivingCourtyard;
  private readonly reconstruction: ReconstructionLayer;
  private readonly galleryAir: GalleryAtmosphere;
  private readonly lights: ReturnType<typeof addSceneLights>;
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly groundPlane = new Plane(new Vector3(0, 1, 0), 0);
  private tween: CameraTween | null = null;
  private activePreset: CameraPresetId = "overview";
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

  constructor(canvas: HTMLCanvasElement, hudRoot: HTMLElement) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.localClippingEnabled = true;

    this.scene = new Scene();
    applyAtmosphere(this.scene);
    this.lights = addSceneLights(this.scene);

    this.camera = new PerspectiveCamera(50, 1, CAMERA_NEAR, CAMERA_FAR);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.minDistance = 0.55;
    this.controls.maxDistance = 12000;
    this.controls.screenSpacePanning = false;

    this.tileset = createAngkorTileset();
    this.tileset.tiles.setCamera(this.camera);
    this.scene.add(this.tileset.tiles.group);

    this.courtyard = createLivingCourtyard();
    this.scene.add(this.courtyard.group);
    this.reconstruction = createReconstructionLayer();
    this.scene.add(this.reconstruction.group);
    this.galleryAir = createGalleryAtmosphere(this.reconstruction.gallery.origin);
    this.scene.add(this.galleryAir.group);
    this.aimTempleLights();

    this.hud = mountHud(hudRoot, {
      onPreset: (id) => this.applyPreset(id, true),
      onDebugToggle: (enabled) => this.tileset.setDebugVisible(enabled),
      onGustToggle: (enabled) => {
        this.gustMode = enabled;
      },
      onReverseWind: () => this.wind.reverse(),
      onLayerMode: (mode) => this.setLayerMode(mode),
    });
    this.hud.setLayerMode("hybrid");

    this.applyPreset("overview", false);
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

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.renderer.setAnimationLoop(this.tick);
  }

  private readonly tick = (time: number) => {
    const dt = Math.max(0, Math.min(0.05, (time - this.lastTime) / 1000));
    this.lastTime = time;

    this.updateTween(dt);
    this.controls.update();
    this.wind.update(dt);
    this.courtyard.update(dt, this.wind);
    this.reconstruction.update(time / 1000);
    this.galleryAir.setOrigin(this.reconstruction.gallery.origin);
    this.galleryAir.update(dt, this.wind, time / 1000);
    this.galleryAir.group.visible = this.reconstruction.gallery.group.visible;
    this.tileset.update(this.camera, this.renderer);
    this.reconstruction.syncTileClipping(this.tileset.tiles.group);
    this.renderer.render(this.scene, this.camera);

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
        this.syncActivePresetElevation(
          firstReconstructionSnap ||
            this.activePreset === "baluster-gallery" ||
            this.activePreset === "baluster-detail",
        );
        this.aimActiveLights();
      }
    }

    if (!this.firstTilesReady && telemetry.loadedTiles > 0) {
      this.firstTilesReady = true;
      this.hud.setStatus("Live Planet / Geofox 3D Tiles");
    } else if (this.firstTilesReady && telemetry.downloadingTiles > 0) {
      this.hud.setStatus("Streaming higher-detail tiles…");
    } else if (this.firstTilesReady) {
      this.hud.setStatus("Live Planet / Geofox 3D Tiles");
    }
  };

  private applyPreset(id: CameraPresetId, animate: boolean): void {
    const preset = CAMERA_PRESETS[id];
    this.activePreset = id;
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
      return;
    }

    this.tween = {
      fromPosition: this.camera.position.clone(),
      toPosition: preset.position.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: preset.target.clone(),
      elapsed: 0,
      duration: 1.15,
    };
  }

  private updateTween(dt: number): void {
    if (!this.tween) return;
    this.tween.elapsed += dt;
    const t = Math.min(1, this.tween.elapsed / this.tween.duration);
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
    this.hud.setLayerMode(mode);
  }

  private syncActivePresetElevation(applyCamera: boolean): void {
    if (this.activePreset === "living-courtyard") {
      this.syncCourtyardPreset(applyCamera);
      return;
    }
    const preset = CAMERA_PRESETS[this.activePreset];
    if (applyCamera && !this.tween) {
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
    setTempleSunAppearance(this.lights.sun);
    setTempleShadowFrustum(this.lights.sun);
    setTempleFill(this.lights);
    this.lights.courtyardBacklight.intensity = 1.15;
    this.lights.sun.target.position.set(sanctuary.x, ground, sanctuary.z);
    this.lights.sun.position.set(
      sanctuary.x - 180,
      ground + 260,
      sanctuary.z + 140,
    );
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
  }

  private aimGalleryLights(): void {
    const origin = this.reconstruction.gallery.origin;
    setGalleryShadowFrustum(this.lights.sun);
    setGalleryFill(this.lights);
    this.lights.sun.target.position.set(origin.x, origin.y + 1.4, origin.z);
    // Golden-hour sun west-southwest of the west-facing windows. Elevation is
    // high enough for baluster bars to land on the floor, and low enough to
    // rake the same bars across the inner gallery wall.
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
    setTempleSunAppearance(this.lights.sun);
    setTempleShadowFrustum(this.lights.sun);
    setTempleFill(this.lights);
    this.lights.courtyardBacklight.intensity = 1.15;
    this.lights.sun.target.position.copy(origin);
    this.lights.sun.position.set(origin.x - 14, origin.y + 22, origin.z + 10);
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
    this.renderer.setSize(width, height, false);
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
        windReversed: this.wind.reversed,
        gustCount: this.wind.getGustCount(),
        drawCalls: this.renderer.info.render.calls,
        templeDrawCalls: this.reconstruction.temple.drawCalls,
      }),
      applyPreset: (id: CameraPresetId) => this.applyPreset(id, false),
      setLayerMode: (mode: ReconstructionLayerMode) => this.setLayerMode(mode),
      reverseWind: () => this.wind.reverse(),
    };
    (window as Window & { __ANGKOR__?: typeof debugApi }).__ANGKOR__ = debugApi;
  }
}
