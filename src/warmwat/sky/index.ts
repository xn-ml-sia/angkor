import { Group, Vector3 } from "three";
import type { WatHost, WatModule } from "../host";
import { createPaintedClouds } from "./clouds";
import { createPalette, paintPalette } from "./palette";
import { createRainbow } from "./rainbow";
import { createStarField } from "./stars";
import { createSkyWash } from "./wash";

export function createSky(host: WatHost): WatModule {
  const root = new Group();
  root.name = "warmwat-sky";

  const palette = createPalette();
  const wash = createSkyWash();
  const clouds = createPaintedClouds(host.quality, host.groundY);
  const stars = createStarField(host.quality);
  const rainbow = createRainbow();
  const bowDir = new Vector3();
  const look = new Vector3();

  root.add(wash.mesh, clouds.group, stars.group, rainbow.group);
  host.scene.add(root);

  const stop = host.on((event) => {
    if (event === "rainbow") host.sound("rise");
    if (event === "night") host.sound("evening");
    if (event === "storm") host.sound("thunder");
  });

  return {
    update: (time, dt) => {
      paintPalette(host.mood, palette);
      host.camera.getWorldDirection(look);
      bowDir.copy(look);
      bowDir.y -= 0.22;
      wash.follow(host.camera.position);
      wash.apply(palette, time, bowDir);
      stars.follow(host.camera.position);
      stars.update(time, dt, host.mood.night, host.mood.storm);
      const idle =
        host.mood.dawn +
          host.mood.gold +
          host.mood.storm +
          host.mood.rain +
          host.mood.night +
          host.mood.rainbow +
          host.mood.lamps +
          host.mood.flash <
        0.02;
      clouds.apply(palette, idle ? 0 : palette.cloudAmount, time);
      rainbow.apply(palette.rainbowAmount, host.groundY, host.camera.position);
    },
    dispose: () => {
      stop();
      host.scene.remove(root);
      wash.dispose();
      clouds.dispose();
      stars.dispose();
      rainbow.dispose();
    },
  };
}
