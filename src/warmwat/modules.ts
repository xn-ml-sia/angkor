import type { WatHost, WatModule } from "./host";
import { createMood } from "./mood";
import { createNaga } from "./naga";

/** Add a finished lane by appending its factory here. */
export const WARMWAT_MODULES: Array<(host: WatHost) => WatModule> = [
  createMood,
  createNaga,
];
