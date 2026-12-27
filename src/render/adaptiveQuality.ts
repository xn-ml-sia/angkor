import { nextLowerTier, type QualityPreference, type QualityTier } from "./quality";

export interface AdaptiveSnapshot {
  resolutionScale: number;
  reflectionCadenceBoost: number;
  tier: QualityTier;
}

export class AdaptiveQuality {
  private emaMs = 16.7;
  private slowFrames = 0;
  private coolDown = 0;
  resolutionScale = 1;
  reflectionCadenceBoost = 0;
  tier: QualityTier = "high";

  reset(tier: QualityTier): void {
    this.emaMs = 16.7;
    this.slowFrames = 0;
    this.coolDown = 45;
    this.resolutionScale = 1;
    this.reflectionCadenceBoost = 0;
    this.tier = tier;
  }

  observe(
    frameMs: number,
    preference: QualityPreference,
    filmLocked: boolean,
  ): AdaptiveSnapshot | null {
    if (filmLocked || preference !== "auto") return null;
    if (this.coolDown > 0) {
      this.coolDown -= 1;
      return null;
    }

    this.emaMs = this.emaMs * 0.9 + frameMs * 0.1;
    if (this.emaMs < 22) {
      this.slowFrames = 0;
      return null;
    }

    this.slowFrames += 1;
    if (this.slowFrames < 36) return null;
    this.slowFrames = 0;
    this.coolDown = 50;

    if (this.resolutionScale > 0.7) {
      this.resolutionScale = Math.max(0.7, this.resolutionScale - 0.15);
      return this.snapshot();
    }
    if (this.reflectionCadenceBoost < 2) {
      this.reflectionCadenceBoost += 1;
      return this.snapshot();
    }
    const lower = nextLowerTier(this.tier);
    if (lower) {
      this.tier = lower;
      this.resolutionScale = 1;
      this.reflectionCadenceBoost = 0;
      return this.snapshot();
    }
    return null;
  }

  snapshot(): AdaptiveSnapshot {
    return {
      resolutionScale: this.resolutionScale,
      reflectionCadenceBoost: this.reflectionCadenceBoost,
      tier: this.tier,
    };
  }
}
