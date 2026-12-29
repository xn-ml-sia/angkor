import type { WarmKit, WarmLook } from "../contract";
import { createIsland } from "./island";
import { createPiece } from "./pieces";

export { choosePiece, familyOf, soundOf, splitGraphemes } from "./letters";

export function createWarmKit(look: WarmLook): WarmKit {
  return {
    createIsland(index: number) {
      return createIsland(look, index);
    },
    createPiece(letter: string, index: number, seed: number) {
      return createPiece(look, letter, index, seed);
    },
  };
}
