import type { WarmSound } from "../contract";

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

export type WarmSoundName = (typeof SOUND_NAMES)[number];

export interface WarmSoundEngine {
  play: WarmSound;
  wake: () => void;
  setMuted: (muted: boolean) => void;
  muted: () => boolean;
  dispose: () => void;
}

function makeNoise(ctx: AudioContext, seconds = 1.2): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createWarmSound(): WarmSoundEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let muted = false;
  let rainGain: GainNode | null = null;

  const ensure = () => {
    if (ctx && master) {
      if (ctx.state === "suspended" && !muted) void ctx.resume();
      return;
    }
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);
    noise = makeNoise(ctx, 2);
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noise;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.4;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
  };

  const env = (gain: GainNode, t: number, peak: number, attack: number, dur: number) => {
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
  ) => {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.7);
    env(gain, t, peak, 0.012, dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };

  const hush = (freq: number, dur: number, peak: number, type: BiquadFilterType = "bandpass") => {
    if (!ctx || !master || !noise) return;
    const t = ctx.currentTime;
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

  const play: WarmSound = (name) => {
    if (muted) return;
    ensure();
    if (!ctx || ctx.state !== "running") return;
    if (name === "letter") {
      tone(420 + Math.random() * 180, 0.16, 0.08, "triangle");
    } else if (name === "rise") {
      tone(90, 0.45, 0.12, "sine", 140);
      hush(280, 0.35, 0.08, "lowpass");
    } else if (name === "splash") {
      hush(520, 0.28, 0.12);
      hush(1600, 0.16, 0.04);
    } else if (name === "naga") {
      tone(72, 1.6, 0.16, "sine", 110);
      tone(108, 1.8, 0.08, "triangle", 86);
    } else if (name === "thunder") {
      hush(140, 1.4, 0.28, "lowpass");
      tone(42, 1.1, 0.18, "sine", 28);
    } else if (name === "rain") {
      if (rainGain && ctx) rainGain.gain.setTargetAtTime(0.07, ctx.currentTime, 0.4);
      window.setTimeout(() => {
        if (rainGain && ctx) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 1.2);
      }, 8000);
    } else if (name === "lantern") {
      tone(660, 0.9, 0.07, "sine");
      tone(990, 0.7, 0.03, "sine");
    } else if (name === "bell") {
      tone(523, 1.4, 0.1, "sine");
      tone(784, 1.1, 0.04, "sine");
    } else if (name === "evening") {
      tone(196, 2.2, 0.07, "sine");
      tone(247, 2.4, 0.05, "triangle");
      tone(330, 2.6, 0.04, "sine");
    }
  };

  return {
    play,
    wake: () => {
      ensure();
    },
    setMuted: (next) => {
      muted = next;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.03);
    },
    muted: () => muted,
    dispose: () => {
      void ctx?.close();
      ctx = null;
      master = null;
    },
  };
}

export function isWarmSoundName(name: string): name is WarmSoundName {
  return (SOUND_NAMES as readonly string[]).includes(name);
}
