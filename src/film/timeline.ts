import { Vector3 } from "three";
import { landmarkScenePosition } from "../geo/coordinates";
import { BAKED_ELEVATION } from "../geo/elevation";
import { NORTH_REFLECTION_POND } from "../geo/footprints";
import { ringToScene } from "../reconstruction/footprintGeometry";
import { ACT, clampFilmTime, FILM_DURATION } from "./constants";
import { clamp01, easeInOutCubic, lerp, smootherstep } from "./easing";

export interface FilmWorldContext {
  groundY: number;
  waterY: number;
  sanctuary: Vector3;
  pondCenter: Vector3;
  pondWest: number;
}

export interface FilmCameraPose {
  position: Vector3;
  target: Vector3;
  fov: number;
}

export interface FilmSunPose {
  elevation: number;
  azimuth: number;
  color: number;
  intensity: number;
  skyZenith: number;
  skyHorizon: number;
  skyLow: number;
  fogColor: number;
  waterColor: number;
}

export interface FilmFrameState {
  timeSec: number;
  camera: FilmCameraPose;
  sun: FilmSunPose;
  ruinAmount: number;
  parkEcho: number;
  titleOpacity: number;
  fadeToBlack: number;
  ripple: number;
  clothGust: number;
}

interface CameraKey {
  t: number;
  position: Vector3;
  target: Vector3;
  fov: number;
}

const sanctuary0 = landmarkScenePosition("centralSanctuary");
const northPond = ringToScene(NORTH_REFLECTION_POND.outer);
const pondCenter0 = northPond
  .reduce((sum, point) => sum.add(point), new Vector3())
  .multiplyScalar(1 / Math.max(1, northPond.length));
const pondWest0 = Math.max(...northPond.map((point) => point.x));

export function defaultFilmWorld(): FilmWorldContext {
  return {
    groundY: BAKED_ELEVATION.groundY,
    waterY: BAKED_ELEVATION.waterY,
    sanctuary: sanctuary0.clone(),
    pondCenter: pondCenter0.clone(),
    pondWest: pondWest0,
  };
}

function cameraKeys(world: FilmWorldContext): CameraKey[] {
  const { sanctuary, pondCenter, pondWest, groundY, waterY } = world;
  const pondY = waterY + 4.15;
  return [
    {
      t: 0,
      position: new Vector3(pondWest + 10.5, pondY, pondCenter.z - 18),
      target: new Vector3(sanctuary.x, groundY + 20, sanctuary.z),
      fov: 36,
    },
    {
      t: 9,
      position: new Vector3(pondWest + 4.4, pondY + 0.2, pondCenter.z + 2),
      target: new Vector3(sanctuary.x - 2, groundY + 24, sanctuary.z + 1),
      fov: 34,
    },
    {
      t: 18,
      position: new Vector3(pondWest + 8, pondY + 1.1, pondCenter.z + 16),
      target: new Vector3(sanctuary.x, groundY + 26, sanctuary.z),
      fov: 36,
    },
    {
      t: 28,
      position: new Vector3(pondWest - 18, waterY + 18, pondCenter.z + 36),
      target: new Vector3(sanctuary.x, groundY + 38, sanctuary.z),
      fov: 46,
    },
    {
      t: 38,
      position: new Vector3(sanctuary.x + 92, groundY + 46, sanctuary.z + 78),
      target: new Vector3(sanctuary.x, groundY + 52, sanctuary.z),
      fov: 48,
    },
    {
      t: 45,
      position: new Vector3(sanctuary.x + 48, groundY + 58, sanctuary.z + 36),
      target: new Vector3(sanctuary.x + 6, groundY + 62, sanctuary.z - 4),
      fov: 50,
    },
    {
      t: 50.5,
      position: new Vector3(sanctuary.x + 22, groundY + 48, sanctuary.z + 14),
      target: new Vector3(sanctuary.x - 4, groundY + 46, sanctuary.z - 2),
      fov: 48,
    },
    {
      t: 54.5,
      position: new Vector3(sanctuary.x - 16, groundY + 52, sanctuary.z + 18),
      target: new Vector3(sanctuary.x + 8, groundY + 44, sanctuary.z - 4),
      fov: 46,
    },
    {
      t: 58,
      position: new Vector3(sanctuary.x + 60, groundY + 110, sanctuary.z - 40),
      target: new Vector3(sanctuary.x + 40, groundY + 36, sanctuary.z + 180),
      fov: 50,
    },
    {
      t: 63,
      position: new Vector3(sanctuary.x + 720, groundY + 780, sanctuary.z - 860),
      target: new Vector3(sanctuary.x + 900, groundY + 40, sanctuary.z + 2400),
      fov: 50,
    },
    {
      t: 68,
      position: new Vector3(sanctuary.x + 980, groundY + 920, sanctuary.z - 1100),
      target: new Vector3(sanctuary.x + 1100, groundY + 30, sanctuary.z + 2600),
      fov: 48,
    },
    {
      t: 73.5,
      position: new Vector3(sanctuary.x + 420, groundY + 280, sanctuary.z + 360),
      target: new Vector3(sanctuary.x, groundY + 36, sanctuary.z),
      fov: 44,
    },
    {
      t: 78.5,
      position: new Vector3(pondWest + 22, waterY + 9.5, pondCenter.z + 10),
      target: new Vector3(sanctuary.x, groundY + 22, sanctuary.z),
      fov: 42,
    },
    {
      t: 82.5,
      position: new Vector3(pondWest + 6.2, pondY, pondCenter.z),
      target: new Vector3(sanctuary.x, groundY + 22, sanctuary.z),
      fov: 34,
    },
    {
      t: 90,
      position: new Vector3(pondWest + 6.0, pondY + 0.08, pondCenter.z + 0.4),
      target: new Vector3(sanctuary.x, groundY + 22.2, sanctuary.z),
      fov: 34,
    },
  ];
}

function sampleCamera(keys: CameraKey[], timeSec: number): FilmCameraPose {
  const t = clampFilmTime(timeSec);
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1]!.t) i += 1;
  const a = keys[i]!;
  const b = keys[i + 1] ?? a;
  const u = easeInOutCubic((t - a.t) / Math.max(1e-6, b.t - a.t));
  return {
    position: a.position.clone().lerp(b.position, u),
    target: a.target.clone().lerp(b.target, u),
    fov: lerp(a.fov, b.fov, u),
  };
}

function sampleSun(timeSec: number): FilmSunPose {
  const t = clampFilmTime(timeSec);
  const arc = t / FILM_DURATION;
  const elevation = lerp(0.11, 0.27, Math.sin(arc * Math.PI));
  const azimuth = lerp(Math.PI * 0.03, Math.PI * 0.62, smootherstep(0, 1, arc));
  const duskMix = t < 18 ? 1 - t / 18 : t > 78 ? (t - 78) / 12 : 0;
  return {
    elevation,
    azimuth,
    color: duskMix > 0.45 ? 0xff8a52 : 0xffb15a,
    intensity: lerp(1.72, 2.28, 1 - duskMix),
    skyZenith: duskMix > 0.4 ? 0x2a3d5c : 0x3d78a8,
    skyHorizon: duskMix > 0.4 ? 0xe08a62 : 0xf0c07a,
    skyLow: duskMix > 0.4 ? 0x4a3148 : 0xd9844c,
    fogColor: duskMix > 0.4 ? 0xc47868 : 0xe0b07a,
    waterColor: duskMix > 0.4 ? 0x3d5460 : 0x3f6d72,
  };
}

export function evaluateFilm(timeSec: number, world: FilmWorldContext): FilmFrameState {
  const t = clampFilmTime(timeSec);
  const keys = cameraKeys(world);
  const ruinAmount =
    t < ACT.stillMirrorEnd
      ? 0
      : t < ACT.reverseRuinEnd
        ? 1
        : t < ACT.constellationEnd
          ? 1
          : t < ACT.reassemblyEnd
            ? 1
            : 0;

  const parkEcho =
    t < 54
      ? 0
      : t < 58
        ? smootherstep(54, 58, t)
        : t < 68
          ? 1
          : t < 73
            ? 1 - smootherstep(68, 73, t)
            : 0;

  const titleOpacity =
    t < ACT.reassemblyEnd
      ? 0
      : t < ACT.reassemblyEnd + 0.55
        ? smootherstep(ACT.reassemblyEnd, ACT.reassemblyEnd + 0.55, t)
        : t < ACT.titleHoldEnd
          ? 1
          : 1 - smootherstep(ACT.titleHoldEnd, ACT.fadeEnd, t);

  const fadeToBlack = t < ACT.titleHoldEnd ? 0 : smootherstep(ACT.titleHoldEnd, ACT.fadeEnd, t);
  const ripple = t < ACT.reassemblyEnd ? 0 : Math.exp(-(t - ACT.reassemblyEnd) * 1.15);
  const clothGust = t < ACT.reassemblyEnd ? 0 : Math.exp(-(t - ACT.reassemblyEnd) * 1.6);

  return {
    timeSec: t,
    camera: sampleCamera(keys, t),
    sun: sampleSun(t),
    ruinAmount: clamp01(ruinAmount),
    parkEcho,
    titleOpacity,
    fadeToBlack,
    ripple,
    clothGust,
  };
}
