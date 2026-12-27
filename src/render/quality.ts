export type QualityPreference = "auto" | "high" | "balanced" | "lite";
export type QualityTier = "high" | "balanced" | "lite";

export interface QualitySettings {
  preference: QualityPreference;
  tier: QualityTier;
  pixelRatio: number;
  reflectionCadence: number;
  shadowMapSize: number;
  galleryShadowMapSize: number;
  shadowsEnabled: boolean;
  filmLocked: boolean;
}

const STORAGE_KEY = "angkor-quality";

export const QUALITY_PREFERENCES: Array<{ id: QualityPreference; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "high", label: "High" },
  { id: "balanced", label: "Balanced" },
  { id: "lite", label: "Lite" },
];

export function readQualityPreference(search = window.location.search): QualityPreference {
  const params = new URLSearchParams(search);
  if (params.get("lite") === "1") return "lite";
  const fromUrl = params.get("quality");
  if (fromUrl === "auto" || fromUrl === "high" || fromUrl === "balanced" || fromUrl === "lite") {
    return fromUrl;
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "auto" || stored === "high" || stored === "balanced" || stored === "lite") {
      return stored;
    }
  } catch {
    // Private mode can block storage; fall through to Auto.
  }
  return "auto";
}

export function persistQualityPreference(preference: QualityPreference): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Ignore quota / private-mode failures.
  }
}

export function isLiteSafeMode(search = window.location.search): boolean {
  return new URLSearchParams(search).get("lite") === "1";
}

export function tierFromPreference(preference: QualityPreference): QualityTier {
  if (preference === "auto") return "high";
  return preference;
}

export function settingsForTier(
  preference: QualityPreference,
  tier: QualityTier,
  options: {
    filmLocked: boolean;
    devicePixelRatio: number;
    resolutionScale: number;
  },
): QualitySettings {
  if (options.filmLocked) {
    return {
      preference,
      tier: "high",
      pixelRatio: 1,
      reflectionCadence: 1,
      shadowMapSize: 2048,
      galleryShadowMapSize: 4096,
      shadowsEnabled: true,
      filmLocked: true,
    };
  }

  const maxRatio = tier === "high" ? 2 : tier === "balanced" ? 1.35 : 1;
  const pixelRatio = Math.max(0.6, Math.min(options.devicePixelRatio, maxRatio) * options.resolutionScale);
  return {
    preference,
    tier,
    pixelRatio,
    reflectionCadence: tier === "high" ? 1 : tier === "balanced" ? 2 : 3,
    shadowMapSize: tier === "high" ? 2048 : tier === "balanced" ? 1024 : 512,
    galleryShadowMapSize: tier === "high" ? 4096 : tier === "balanced" ? 2048 : 1024,
    shadowsEnabled: true,
    filmLocked: false,
  };
}

export function nextLowerTier(tier: QualityTier): QualityTier | null {
  if (tier === "high") return "balanced";
  if (tier === "balanced") return "lite";
  return null;
}
