import type { WarmEvent } from "../contract";

export const DEMO_DURATION = 45;
export const DEMO_LINE = "a small warm island";

export interface DemoCue {
  at: number;
  typeTo?: number;
  event?: WarmEvent;
  evening?: boolean;
}

export const DEMO_CUES: DemoCue[] = [
  { at: 0.4, event: "dawn" },
  { at: 2.0, typeTo: 1 },
  { at: 2.35, typeTo: 2 },
  { at: 2.7, typeTo: 3 },
  { at: 3.05, typeTo: 4 },
  { at: 3.4, typeTo: 5 },
  { at: 3.75, typeTo: 6 },
  { at: 4.1, typeTo: 7 },
  { at: 4.45, typeTo: 8 },
  { at: 4.8, typeTo: 9 },
  { at: 5.15, typeTo: 10 },
  { at: 5.5, typeTo: 11 },
  { at: 5.85, typeTo: 12 },
  { at: 6.2, typeTo: 13 },
  { at: 6.55, typeTo: 14 },
  { at: 6.9, typeTo: 15 },
  { at: 7.25, typeTo: 16 },
  { at: 7.6, typeTo: 17 },
  { at: 7.95, typeTo: 18 },
  { at: 8.3, typeTo: 19 },
  { at: 12.2, event: "naga" },
  { at: 16.4, event: "rain" },
  { at: 20.6, event: "storm" },
  { at: 26.0, event: "rainbow" },
  { at: 30.2, evening: true },
  { at: 34.0, event: "lanterns" },
  { at: 38.2, event: "night" },
  { at: 43.2, event: "dawn" },
];

export function demoTime(elapsed: number): number {
  return ((elapsed % DEMO_DURATION) + DEMO_DURATION) % DEMO_DURATION;
}
