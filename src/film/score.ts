import { FILM_DURATION } from "./constants";
import { buildScoreEvents, type ScoreEvent } from "./scoreEvents";

export interface FilmScore {
  enabled: boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
  sync: (timeSec: number, playing: boolean) => void;
  dispose: () => void;
}

function midiLikeGain(vel: number): number {
  return Math.max(0.0001, vel);
}

export function createFilmScore(): FilmScore {
  const events = buildScoreEvents();
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let enabled = false;
  let started = false;
  let lastTime = 0;
  let playing = false;
  let cursor = 0;

  const ensure = async () => {
    if (started && ctx) {
      if (ctx.state === "suspended") await ctx.resume();
      return;
    }
    ctx = new AudioContext({ sampleRate: 48000 });
    master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);
    started = true;
  };

  const env = (gain: GainNode, time: number, peak: number, attack: number, dur: number) => {
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  };

  const play = (event: ScoreEvent, when: number) => {
    if (!ctx || !master) return;
    const vel = event.vel ?? 0.4;
    const pan = event.pan ?? 0;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(master);
    const dur = event.dur ?? 0.4;
    const freq = event.freq ?? 440;

    if (event.kind === "chhing-open" || event.kind === "chhing-damp") {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc2.type = "triangle";
      osc.frequency.value = freq;
      osc2.frequency.value = freq * 1.47;
      env(gain, when, midiLikeGain(vel) * 0.045, 0.004, dur);
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(panner);
      osc.start(when);
      osc2.start(when);
      osc.stop(when + dur + 0.02);
      osc2.stop(when + dur + 0.02);
      return;
    }

    if (event.kind === "roneat" || event.kind === "kong") {
      const partials = event.kind === "kong" ? [1, 2.01, 2.76, 3.9] : [1, 2.0, 3.01];
      for (let i = 0; i < partials.length; i += 1) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.value = freq * partials[i]!;
        const peak = midiLikeGain(vel) * (event.kind === "kong" ? 0.07 : 0.05) / (i + 1);
        env(gain, when, peak, 0.006, dur * (1 - i * 0.12));
        osc.connect(gain);
        gain.connect(panner);
        osc.start(when);
        osc.stop(when + dur + 0.05);
      }
      return;
    }

    if (event.kind === "sampho" || event.kind === "skor") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * 1.6, when);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, when + dur);
      env(gain, when, midiLikeGain(vel) * 0.16, 0.008, dur);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(when);
      osc.stop(when + dur + 0.04);
      return;
    }

    if (event.kind === "gong") {
      const partials = [1, 1.47, 1.81, 2.13, 2.67, 3.12, 4.08];
      for (let i = 0; i < partials.length; i += 1) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq * partials[i]!;
        const peak = midiLikeGain(vel) * 0.09 / (1 + i * 0.35);
        env(gain, when, peak, 0.02, dur * (1 - i * 0.06));
        osc.connect(gain);
        gain.connect(panner);
        osc.start(when);
        osc.stop(when + dur + 0.1);
      }
    }
  };

  const seekCursor = (timeSec: number) => {
    cursor = 0;
    while (cursor < events.length && events[cursor]!.t < timeSec - 0.0005) cursor += 1;
  };

  return {
    get enabled() {
      return enabled;
    },
    setEnabled: async (next) => {
      enabled = next;
      if (next) {
        await ensure();
        if (master) master.gain.value = 0.9;
      } else if (master) {
        master.gain.value = 0;
      }
    },
    sync: (timeSec, isPlaying) => {
      if (!enabled || !ctx) {
        lastTime = timeSec;
        playing = isPlaying;
        return;
      }
      if (!isPlaying) {
        lastTime = timeSec;
        playing = false;
        seekCursor(timeSec);
        return;
      }
      if (!playing || timeSec + 0.08 < lastTime || timeSec - lastTime > 0.35) {
        seekCursor(timeSec);
      }
      playing = true;
      const horizon = timeSec + 0.12;
      while (cursor < events.length && events[cursor]!.t <= horizon) {
        const event = events[cursor]!;
        if (event.t >= timeSec - 0.02) {
          const when = ctx.currentTime + Math.max(0, event.t - timeSec);
          play(event, when);
        }
        cursor += 1;
      }
      lastTime = timeSec;
      if (timeSec >= FILM_DURATION) playing = false;
    },
    dispose: () => {
      void ctx?.close();
    },
  };
}
