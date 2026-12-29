import type { WatHost, WatModule } from "./host";
import { createBoats } from "./boats";
import { createExtras } from "./extras";
import { createLanterns } from "./lanterns";
import { createMood } from "./mood";
import { createNaga } from "./naga";
import { createPeople } from "./people";
import { createReveal } from "./reveal";
import { createSky } from "./sky";
import { createTyping } from "./typing";
import { createWater } from "./water";

/** Add a finished lane by appending its factory here. */
export const WARMWAT_MODULES: Array<(host: WatHost) => WatModule> = [
  createMood,
  createSky,
  createWater,
  createBoats,
  createPeople,
  createLanterns,
  createNaga,
  createTyping,
  createReveal,
  createExtras,
];
