export const FILM_DURATION: 90;
export const SCORE_SAMPLE_RATE: 48000;
export const PENTATONIC: number[];
export const GONG_TIMES: number[];

export type ScoreKind =
  | "chhing-open"
  | "chhing-damp"
  | "roneat"
  | "kong"
  | "sampho"
  | "skor"
  | "gong";

export interface ScoreEvent {
  t: number;
  kind: ScoreKind;
  freq?: number;
  vel?: number;
  pan?: number;
  dur?: number;
}

export function buildScoreEvents(): ScoreEvent[];
export function reassemblyBeats(): number[];
export function nearestBeat(time: number, beats: number[]): number;
