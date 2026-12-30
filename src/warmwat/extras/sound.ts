const SOUND_NAMES = [
  "letter",
  "rise",
  "splash",
  "naga",
  "thunder",
  "rain",
  "lantern",
  "bell",
  "evening",
] as const;

export type ExtraSoundName = (typeof SOUND_NAMES)[number];

export interface ExtraSoundEngine {
  play: (name: string) => void;
  setSoundEnabled: (on: boolean) => void;
  enabled: () => boolean;
  dispose: () => void;
}

/** Warm pentatonic steps used as a gentle metallophone colour, not a quoted melody. */
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16];

function hz(step: number, octave = 0): number {
  return 196 * Math.pow(2, (STEPS[step % STEPS.length]! + octave) / 12);
}

function makeNoise(ctx: AudioContext, seconds = 1.6): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createExtraSound(): ExtraSoundEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let rainGain: GainNode | null = null;
  let enabled = true;
  let rainTimer = 0;

  const ensure = (): void => {
    if (ctx && master) {
      if (ctx.state === "suspended" && enabled) void ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.68 : 0;
    const warm = ctx.createBiquadFilter();
    warm.type = "lowpass";
    warm.frequency.value = 4800;
    warm.Q.value = 0.5;
    master.connect(warm);
    warm.connect(ctx.destination);
    noise = makeNoise(ctx, 2);
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noise;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1280;
    rainFilter.Q.value = 0.38;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
  };

  const env = (gain: GainNode, t: number, peak: number, attack: number, dur: number): void => {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  };

  const tone = (
    freq: number,
    dur: number,
    peak: number,
    type: OscillatorType = "sine",
    slideTo?: number,
    delay = 0,
  ): void => {
    if (!ctx || !master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.7);
    env(gain, t, peak, 0.014, dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };

  const metal = (freq: number, dur: number, peak: number, delay = 0): void => {
    tone(freq, dur, peak, "sine", undefined, delay);
    tone(freq * 2.01, dur * 0.72, peak * 0.28, "triangle", undefined, delay);
    tone(freq * 2.98, dur * 0.4, peak * 0.08, "sine", undefined, delay + 0.01);
  };

  const hush = (
    freq: number,
    dur: number,
    peak: number,
    type: BiquadFilterType = "bandpass",
    delay = 0,
  ): void => {
    if (!ctx || !master || !noise) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    env(gain, t, peak, 0.02, dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
    src.stop(t + dur + 0.05);
  };

  const play = (name: string): void => {
    if (!enabled) return;
    ensure();
    if (!ctx || ctx.state !== "running") return;
    if (name === "letter") {
      metal(hz(2 + Math.floor(Math.random() * 4), 12), 0.22, 0.07);
    } else if (name === "rise") {
      tone(98, 0.55, 0.1, "sine", 147);
      hush(260, 0.4, 0.07, "lowpass");
    } else if (name === "splash") {
      hush(480, 0.3, 0.11);
      hush(1500, 0.16, 0.035);
    } else if (name === "naga") {
      tone(73, 1.8, 0.14, "sine", 110);
      tone(110, 2.0, 0.07, "triangle", 82);
      metal(hz(0, 0), 1.4, 0.04, 0.18);
    } else if (name === "thunder") {
      hush(130, 1.5, 0.26, "lowpass");
      tone(41, 1.2, 0.16, "sine", 28);
    } else if (name === "rain") {
      if (rainGain && ctx) rainGain.gain.setTargetAtTime(0.065, ctx.currentTime, 0.35);
      window.clearTimeout(rainTimer);
      rainTimer = window.setTimeout(() => {
        if (rainGain && ctx) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 1.1);
      }, 7000);
    } else if (name === "lantern") {
      metal(hz(4, 12), 1.1, 0.055);
      metal(hz(7, 12), 0.8, 0.025, 0.08);
    } else if (name === "bell") {
      metal(523, 1.6, 0.09);
      metal(784, 1.2, 0.035, 0.04);
    } else if (name === "evening") {
      tone(hz(0, -12), 2.4, 0.06, "sine");
      tone(hz(2, -12), 2.6, 0.045, "triangle", undefined, 0.12);
      metal(hz(4, 0), 2.2, 0.03, 0.28);
    }
  };

  return {
    play,
    setSoundEnabled: (on) => {
      enabled = on;
      if (!on) {
        window.clearTimeout(rainTimer);
        if (rainGain && ctx) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
      if (master && ctx) master.gain.setTargetAtTime(on ? 0.68 : 0, ctx.currentTime, 0.03);
      if (on) ensure();
    },
    enabled: () => enabled,
    dispose: () => {
      window.clearTimeout(rainTimer);
      void ctx?.close();
      ctx = null;
      master = null;
      noise = null;
      rainGain = null;
    },
  };
}

export function isExtraSoundName(name: string): name is ExtraSoundName {
  return (SOUND_NAMES as readonly string[]).includes(name);
}
