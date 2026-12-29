import { readQualityPreference, tierFromPreference } from "../../render/quality";
import type { WarmQuality } from "../contract";

export function readWarmQuality(search = window.location.search): WarmQuality {
  return tierFromPreference(readQualityPreference(search));
}
