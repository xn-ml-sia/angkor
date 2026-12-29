import type { WatHost, WatModule } from "../host";
import { makePostcard } from "./postcard";
import { createExtraSound } from "./sound";

export interface ExtrasModule extends WatModule {
  postcard(text: string): Promise<HTMLCanvasElement>;
  play(name: string): void;
  setSoundEnabled(on: boolean): void;
}

export function createExtras(host: WatHost): ExtrasModule {
  const sound = createExtraSound();

  return {
    postcard: (text) => makePostcard(host, text),
    play: (name) => sound.play(name),
    setSoundEnabled: (on) => sound.setSoundEnabled(on),
    update: () => {},
    dispose: () => {
      sound.dispose();
    },
  };
}
