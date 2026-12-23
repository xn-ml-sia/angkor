/** Shared 90s pinpeat-inspired event timeline. Imported by the live Web Audio
 * engine and by the offline WAV synthesizer so both stay sample-locked. */

export const FILM_DURATION = 90;
export const SCORE_SAMPLE_RATE = 48000;

/** Khmer / pinpeat-leaning pentatonic around D. */
export const PENTATONIC = [293.6648, 349.2282, 391.9954, 440.0, 523.2511, 587.3295, 698.4565];

export const GONG_TIMES = [18.0, 45.0, 82.5];

/**
 * @typedef {"chhing-open" | "chhing-damp" | "roneat" | "kong" | "sampho" | "skor" | "gong"} ScoreKind
 * @typedef {{ t: number, kind: ScoreKind, freq?: number, vel?: number, pan?: number, dur?: number }} ScoreEvent
 */

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function bpmAt(time) {
  if (time < 18) return 68;
  if (time < 45) return 74;
  if (time < 68) return 80;
  if (time < 82.5) {
    const u = (time - 68) / 14.5;
    return 92 + u * 46;
  }
  return 64;
}

function densityAt(time) {
  if (time < 18) return 0.28;
  if (time < 45) return 0.42;
  if (time < 68) return 0.5;
  if (time < 82.5) return 0.92;
  if (time < 88.6) return 0.22;
  return 0.08;
}

/**
 * Deterministic event list covering [0, 90).
 * @returns {ScoreEvent[]}
 */
export function buildScoreEvents() {
  /** @type {ScoreEvent[]} */
  const events = [];

  for (const t of GONG_TIMES) {
    events.push({ t, kind: "gong", freq: 73.4, vel: t === 82.5 ? 1 : 0.82, pan: 0, dur: t === 82.5 ? 6.4 : 5.2 });
  }

  let t = 0;
  let beat = 0;
  while (t < FILM_DURATION - 0.02) {
    const bpm = bpmAt(t);
    const step = 60 / bpm;
    const dens = densityAt(t);
    const pan = beat % 2 === 0 ? -0.28 : 0.28;

    events.push({
      t,
      kind: beat % 2 === 0 ? "chhing-open" : "chhing-damp",
      freq: beat % 2 === 0 ? 2480 : 1860,
      vel: 0.34 + dens * 0.28,
      pan,
      dur: beat % 2 === 0 ? 0.42 : 0.11,
    });

    if (t >= 68 && t < 82.5 && beat % 2 === 1) {
      events.push({
        t: t + step * 0.5,
        kind: "chhing-damp",
        freq: 1980,
        vel: 0.3 + dens * 0.2,
        pan: -pan,
        dur: 0.09,
      });
    }

    const roneatOn = t < 18 ? beat % 4 === 0 : t < 45 ? beat % 3 === 0 : t < 68 ? beat % 2 === 0 : true;
    if (roneatOn && t < 88.4) {
      const degree = (beat * 2 + (t >= 68 ? beat : 0)) % PENTATONIC.length;
      events.push({
        t: t + (t >= 68 ? 0.0 : 0.02),
        kind: "roneat",
        freq: PENTATONIC[degree],
        vel: 0.22 + dens * 0.38,
        pan: -0.18,
        dur: t >= 68 ? 0.28 : 0.55,
      });
    }

    const kongOn = t < 18 ? beat % 8 === 0 : t < 45 ? beat % 6 === 0 : t < 68 ? beat % 4 === 0 : beat % 2 === 0;
    if (kongOn && t < 88.2) {
      const degree = (beat + 3) % 5;
      events.push({
        t: t + 0.01,
        kind: "kong",
        freq: PENTATONIC[degree] * 0.5,
        vel: 0.26 + dens * 0.34,
        pan: 0.22,
        dur: t >= 68 ? 0.7 : 1.35,
      });
    }

    if (t >= 12 && t < 82.5) {
      const drumEvery = t < 45 ? 4 : t < 68 ? 2 : 1;
      if (beat % drumEvery === 0) {
        events.push({
          t,
          kind: t >= 60 ? "skor" : "sampho",
          freq: t >= 60 ? 62 : 78,
          vel: 0.28 + dens * 0.5,
          pan: 0.04,
          dur: t >= 68 ? 0.32 : 0.48,
        });
      }
    }

    if (t >= 68 && t < 82.5 && beat % 3 === 0) {
      events.push({
        t: t + step * 0.33,
        kind: "roneat",
        freq: PENTATONIC[(beat + 4) % PENTATONIC.length] * 2,
        vel: 0.18 + dens * 0.22,
        pan: 0.3,
        dur: 0.18,
      });
    }

    t += step;
    beat += 1;
  }

  events.sort((a, b) => a.t - b.t || a.kind.localeCompare(b.kind));
  return events.filter((event) => event.t >= 0 && event.t < FILM_DURATION);
}

/** Musical lock times used by Act IV reassembly (foundations → crown). */
export function reassemblyBeats() {
  const events = buildScoreEvents().filter(
    (event) => event.t >= 68 && event.t <= 82.5 && (event.kind === "sampho" || event.kind === "skor" || event.kind === "kong"),
  );
  return events.map((event) => event.t);
}

export function nearestBeat(time, beats) {
  if (!beats.length) return time;
  let best = beats[0];
  let bestDist = Math.abs(time - best);
  for (const beat of beats) {
    const dist = Math.abs(time - beat);
    if (dist < bestDist) {
      best = beat;
      bestDist = dist;
    }
  }
  return clamp(best, 68, 82.5);
}
