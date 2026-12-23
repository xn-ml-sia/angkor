export const FILM_DURATION = 90;
export const FILM_FPS = 24;
export const FILM_FRAME_COUNT = FILM_DURATION * FILM_FPS;

export const ACT = {
  stillMirrorEnd: 18,
  reverseRuinEnd: 45,
  constellationEnd: 68,
  reassemblyEnd: 82.5,
  titleHoldEnd: 88.6,
  fadeEnd: 90,
} as const;

export const GONG_TIMES = [18, 45, 82.5] as const;
export const CROWN_LOCK_TIME = 82.5;

export type FilmActId = "I" | "II" | "III" | "IV" | "V";

export interface FilmAct {
  id: FilmActId;
  label: string;
  start: number;
  end: number;
}

export const FILM_ACTS: readonly FilmAct[] = [
  { id: "I", label: "Still Mirror", start: 0, end: ACT.stillMirrorEnd },
  { id: "II", label: "Reverse Ruin", start: ACT.stillMirrorEnd, end: ACT.reverseRuinEnd },
  { id: "III", label: "Constellation", start: ACT.reverseRuinEnd, end: ACT.constellationEnd },
  { id: "IV", label: "Reassembly", start: ACT.constellationEnd, end: ACT.reassemblyEnd },
  { id: "V", label: "Final Gong", start: ACT.reassemblyEnd, end: ACT.fadeEnd },
];

export function clampFilmTime(timeSec: number): number {
  if (!Number.isFinite(timeSec)) return 0;
  return Math.min(FILM_DURATION, Math.max(0, timeSec));
}

export function actAt(timeSec: number): FilmAct {
  const t = clampFilmTime(timeSec);
  for (const act of FILM_ACTS) {
    if (t < act.end || act.id === "V") return act;
  }
  return FILM_ACTS[FILM_ACTS.length - 1]!;
}
