import { Color, Fog, type Object3D, type PerspectiveCamera, type Scene, type WebGLRenderer } from "three";
import type { QualityTier } from "../render/quality";
import type { CloudContext, CloudLayer, CloudQuality, Segment, SegmentCloud } from "./contract";
import { createMotionLayer } from "./motion";
import { createSegmentPanel } from "./panel";
import { sampleSegments } from "./segment";
import { createCloudLayer } from "./style";

/**
 * Point-cloud draws use layer 2. Layer 0 is the default solid scene;
 * Warm Wat people occupy layer 1 so reflections can skip them.
 */
export const POINTS_LAYER = 2;
const PEOPLE_LAYER = 1;

function restoreExplorationLayers(camera: PerspectiveCamera): void {
  camera.layers.set(0);
  camera.layers.enable(PEOPLE_LAYER);
}

export type LookMode = "lowpoly" | "points";

export interface PointCloudRuntimeOptions {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  hudRoot: HTMLElement;
  getQuality: () => QualityTier;
  ensureWorld: () => void;
}

function assignLayer(root: Object3D, layer: number): void {
  root.traverse((object) => {
    object.layers.set(layer);
  });
}

function asCloudQuality(tier: QualityTier): CloudQuality {
  return tier;
}

/**
 * Integrates the four point-cloud lanes into a switchable Points look.
 * Sampling is lazy and cached. Solids stay visible so the motion lane can
 * track Warm Wat transforms; the main camera hides them with layers.
 */
export class PointCloudRuntime {
  private readonly opts: PointCloudRuntimeOptions;
  private readonly host: HTMLElement;
  private look: LookMode = "lowpoly";
  private allowed = true;
  private clouds: SegmentCloud[] | null = null;
  private sampledQuality: CloudQuality | null = null;
  private styleLayer: CloudLayer | null = null;
  private motionLayer: CloudLayer | null = null;
  private panel: { dispose(): void } | null = null;
  private readonly segmentVisible = new Map<Segment, boolean>();
  private savedFog: Fog | null = null;
  private savedBackground: Color | null = null;
  private savedClear = new Color();
  private savedClearAlpha = 1;
  private applied = false;

  constructor(opts: PointCloudRuntimeOptions) {
    this.opts = opts;
    this.host = document.createElement("div");
    this.host.className = "pc-segment-host";
    this.host.hidden = true;
    const lookGroup = opts.hudRoot.querySelector('[aria-label="Look"]');
    if (lookGroup) lookGroup.after(this.host);
    else opts.hudRoot.append(this.host);
  }

  getLook(): LookMode {
    return this.look;
  }

  isActive(): boolean {
    return this.look === "points" && this.allowed;
  }

  setAllowed(allowed: boolean): void {
    this.allowed = allowed;
    if (!allowed && this.look === "points") this.setLook("lowpoly");
    else this.syncPresentation();
  }

  setLook(next: LookMode): void {
    const look = next === "points" && this.allowed ? "points" : "lowpoly";
    if (look === "points") this.ensureLayers();
    this.look = look;
    this.syncPresentation();
  }

  setSegmentVisible(segment: Segment, visible: boolean): void {
    this.segmentVisible.set(segment, visible);
    this.styleLayer?.setSegmentVisible(segment, visible);
    this.motionLayer?.setSegmentVisible(segment, visible);
  }

  /** Call after Warm Wat updates so motion points follow live transforms. */
  update(time: number, dt: number): void {
    if (!this.isActive()) return;
    this.ensureLayers();
    this.styleLayer?.update(time, dt);
    this.motionLayer?.update(time, dt);
    this.applyPointsAtmosphere();
  }

  applyPointsAtmosphere(): void {
    if (!this.isActive()) return;
    const { scene, renderer } = this.opts;
    scene.fog = null;
    if (scene.background instanceof Color) scene.background.set(0x000000);
    else scene.background = new Color(0x000000);
    renderer.setClearColor(0x000000, 1);
  }

  dispose(): void {
    this.restoreSolids();
    this.panel?.dispose();
    this.panel = null;
    this.styleLayer?.dispose();
    this.styleLayer = null;
    this.motionLayer?.dispose();
    this.motionLayer = null;
    this.host.remove();
  }

  private ensureLayers(): void {
    this.opts.ensureWorld();
    const quality = asCloudQuality(this.opts.getQuality());
    if (!this.clouds || this.sampledQuality !== quality) {
      this.clouds = sampleSegments(this.opts.scene, quality);
      this.sampledQuality = quality;
      this.styleLayer?.dispose();
      this.styleLayer = null;
    }

    const ctx: CloudContext = {
      scene: this.opts.scene,
      camera: this.opts.camera,
      renderer: this.opts.renderer,
      quality,
    };

    const show = this.look === "points" && this.allowed;

    if (!this.styleLayer && this.clouds) {
      this.styleLayer = createCloudLayer(ctx, this.clouds);
      assignLayer(this.styleLayer.object, POINTS_LAYER);
      this.styleLayer.object.visible = show;
    }

    if (!this.motionLayer) {
      this.motionLayer = createMotionLayer(ctx);
      this.opts.scene.add(this.motionLayer.object);
      assignLayer(this.motionLayer.object, POINTS_LAYER);
      this.motionLayer.object.visible = show;
    }

    if (!this.panel) {
      this.panel = createSegmentPanel(this.host, (segment, visible) => {
        this.setSegmentVisible(segment, visible);
      });
    }

    for (const [segment, visible] of this.segmentVisible) {
      this.styleLayer?.setSegmentVisible(segment, visible);
      this.motionLayer?.setSegmentVisible(segment, visible);
    }
  }

  private syncPresentation(): void {
    const active = this.isActive();
    this.host.hidden = !active;
    if (this.styleLayer) this.styleLayer.object.visible = active;
    if (this.motionLayer) this.motionLayer.object.visible = active;

    if (active) this.hideSolids();
    else this.restoreSolids();

    document.body.classList.toggle("points-mode", active);
    this.opts.hudRoot.classList.toggle("is-points-mode", active);
  }

  private hideSolids(): void {
    if (this.applied) {
      this.opts.camera.layers.set(POINTS_LAYER);
      this.applyPointsAtmosphere();
      return;
    }
    const { scene, camera, renderer } = this.opts;
    this.savedFog = scene.fog instanceof Fog ? scene.fog : null;
    this.savedBackground = scene.background instanceof Color ? scene.background.clone() : null;
    renderer.getClearColor(this.savedClear);
    this.savedClearAlpha = renderer.getClearAlpha();
    camera.layers.set(POINTS_LAYER);
    this.applyPointsAtmosphere();
    this.applied = true;
  }

  private restoreSolids(): void {
    if (!this.applied) {
      restoreExplorationLayers(this.opts.camera);
      return;
    }
    const { scene, camera, renderer } = this.opts;
    restoreExplorationLayers(camera);
    if (this.savedFog) scene.fog = this.savedFog;
    if (this.savedBackground) scene.background = this.savedBackground;
    renderer.setClearColor(this.savedClear, this.savedClearAlpha);
    this.applied = false;
  }
}
