import type { DirectionalLight, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { ReflectionWater } from "../reconstruction/reflectionWater";
import { AdaptiveQuality } from "./adaptiveQuality";
import { mountMobileNotice } from "./mobileNotice";
import { mountQualityHud, type QualityHudHandles } from "./qualityHud";
import {
  persistQualityPreference,
  readQualityPreference,
  settingsForTier,
  tierFromPreference,
  type QualityPreference,
  type QualitySettings,
} from "./quality";
import {
  forceReflectionUpdate,
  installReflectionThrottle,
  setReflectionCadence,
} from "./reflectionThrottle";
import { precompileScene } from "./shaderPrecompile";
import {
  applyShadowCache,
  createShadowCache,
  markShadowsDirty,
} from "./shadowCache";
import { freezeStaticMatrices, unfreezeMatrices } from "./staticMatrices";
import { installWebglContextHandlers, type ContextLossHandles } from "./webglContext";

export interface RenderRuntimeOptions {
  canvas: HTMLCanvasElement;
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  hudRoot: HTMLElement;
  sun: DirectionalLight;
  water: ReflectionWater;
  filmHeadless: boolean;
  filmPreview: boolean;
  onContextRestored?: () => void;
}

export interface FrameRenderInfo {
  filmActive: boolean;
  courtyardLive: boolean;
  foliageLive: boolean;
  windTime: number;
  shadowsWanted: boolean;
  galleryShadows: boolean;
}

export class RenderRuntime {
  private readonly opts: RenderRuntimeOptions;
  private preference: QualityPreference;
  private settings: QualitySettings;
  private readonly adaptive = new AdaptiveQuality();
  private readonly shadows = createShadowCache();
  private readonly qualityHud: QualityHudHandles | null;
  private readonly context: ContextLossHandles;
  private filmLocked: boolean;
  private frozenCount = 0;
  private compiled = false;
  private lastFrameAt = performance.now();
  private galleryShadows = false;

  constructor(opts: RenderRuntimeOptions) {
    this.opts = opts;
    this.filmLocked = opts.filmHeadless;
    this.preference = opts.filmHeadless ? "high" : readQualityPreference();
    this.adaptive.reset(tierFromPreference(this.preference));
    this.settings = this.computeSettings();
    this.qualityHud = opts.filmHeadless
      ? null
      : mountQualityHud(opts.hudRoot, this.preference, (preference) => {
          this.setPreference(preference);
        });
    if (!opts.filmHeadless) mountMobileNotice(opts.hudRoot);
    this.context = installWebglContextHandlers(opts.canvas, opts.hudRoot, {
      onLost: () => {
        this.opts.renderer.setAnimationLoop(null);
      },
      onRestored: () => {
        this.compiled = false;
        markShadowsDirty(this.shadows);
        forceReflectionUpdate(this.opts.scene);
        this.opts.onContextRestored?.();
      },
    });
    installReflectionThrottle(opts.water.reflectors);
    this.applySettings(true);
  }

  get contextLost(): boolean {
    return this.context.lost;
  }

  getSettings(): QualitySettings {
    return this.settings;
  }

  getDebugState() {
    return {
      quality: this.preference,
      effectiveTier: this.settings.tier,
      pixelRatio: this.settings.pixelRatio,
      reflectionCadence: this.settings.reflectionCadence,
      shadowAutoUpdate: this.opts.renderer.shadowMap.autoUpdate,
      shadowUpdates: this.shadows.updates,
      frozenMatrices: this.frozenCount,
      compiled: this.compiled,
      filmLocked: this.filmLocked,
      contextLost: this.context.lost,
    };
  }

  setFilmLocked(locked: boolean): void {
    this.filmLocked = locked || this.opts.filmHeadless;
    if (this.filmLocked) {
      this.preference = "high";
      this.adaptive.reset("high");
    }
    this.applySettings(true);
    this.qualityHud?.setPreference(this.preference);
  }

  setPreference(preference: QualityPreference): void {
    if (this.filmLocked) return;
    this.preference = preference;
    persistQualityPreference(preference);
    this.adaptive.reset(tierFromPreference(preference));
    this.applySettings(true);
    this.qualityHud?.setPreference(preference);
    markShadowsDirty(this.shadows);
    forceReflectionUpdate(this.opts.scene);
  }

  async prepareFirstFrame(): Promise<void> {
    this.opts.hudRoot.dataset.renderReady = "0";
    await precompileScene(this.opts.renderer, this.opts.scene, this.opts.camera);
    this.compiled = true;
    this.refreeze(false);
    this.opts.hudRoot.dataset.renderReady = "1";
  }

  async prepareModeChange(): Promise<void> {
    await precompileScene(this.opts.renderer, this.opts.scene, this.opts.camera);
    this.compiled = true;
    this.refreeze(false);
    markShadowsDirty(this.shadows);
    forceReflectionUpdate(this.opts.scene);
  }

  markWorldChanged(): void {
    markShadowsDirty(this.shadows);
    forceReflectionUpdate(this.opts.scene);
    this.refreeze(false);
  }

  setFilmActive(active: boolean): void {
    if (active) unfreezeMatrices(this.opts.scene);
    else this.refreeze(false);
    markShadowsDirty(this.shadows);
    forceReflectionUpdate(this.opts.scene);
  }

  applyResize(width: number, height: number): void {
    const filmHeadless = this.opts.filmHeadless;
    const pixelRatio = filmHeadless ? 1 : this.settings.pixelRatio;
    this.opts.renderer.setPixelRatio(pixelRatio);
    this.opts.renderer.setSize(width, height, false);
  }

  beginFrame(info: FrameRenderInfo): void {
    const now = performance.now();
    const frameMs = Math.max(0, now - this.lastFrameAt);
    this.lastFrameAt = now;
    this.galleryShadows = info.galleryShadows;

    const step = this.adaptive.observe(frameMs, this.preference, this.filmLocked);
    if (step) this.applySettings(true);

    const camera = this.opts.camera.position;
    applyShadowCache(this.opts.renderer, this.opts.sun, this.shadows, {
      shadowsWanted: info.shadowsWanted && this.settings.shadowsEnabled && !this.opts.filmPreview,
      filmActive: info.filmActive,
      courtyardLive: info.courtyardLive,
      foliageLive: info.foliageLive,
      windTime: info.windTime,
      cameraKey: `${camera.x.toFixed(1)}:${camera.y.toFixed(1)}:${camera.z.toFixed(1)}`,
    });
  }

  private computeSettings(): QualitySettings {
    const tier =
      this.preference === "auto" ? this.adaptive.tier : tierFromPreference(this.preference);
    const cadenceBoost = this.preference === "auto" ? this.adaptive.reflectionCadenceBoost : 0;
    const settings = settingsForTier(this.preference, tier, {
      filmLocked: this.filmLocked,
      devicePixelRatio: window.devicePixelRatio || 1,
      resolutionScale: this.preference === "auto" ? this.adaptive.resolutionScale : 1,
    });
    settings.reflectionCadence = Math.min(4, settings.reflectionCadence + cadenceBoost);
    if (this.opts.filmHeadless) settings.pixelRatio = 1;
    return settings;
  }

  private applySettings(forceReflect: boolean): void {
    this.settings = this.computeSettings();
    const mapSize = this.galleryShadows
      ? this.settings.galleryShadowMapSize
      : this.settings.shadowMapSize;
    if (this.opts.sun.shadow.mapSize.x !== mapSize) {
      this.opts.sun.shadow.mapSize.set(mapSize, mapSize);
      this.opts.sun.shadow.map?.dispose();
      this.opts.sun.shadow.map = null;
      markShadowsDirty(this.shadows);
    }
    setReflectionCadence(this.opts.water.reflectors, this.settings.reflectionCadence, forceReflect);
    this.qualityHud?.setEffectiveLabel(
      this.filmLocked
        ? "Film uses full quality"
        : `${this.settings.tier} · ${this.settings.pixelRatio.toFixed(2)}x · reflections every ${this.settings.reflectionCadence}f`,
    );
    this.applyResize(window.innerWidth, window.innerHeight);
  }

  private refreeze(filmActive: boolean): void {
    this.frozenCount = freezeStaticMatrices(this.opts.scene, filmActive);
  }
}
