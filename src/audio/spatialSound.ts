import type { Vector3 } from "three";
import type { WindField } from "../living/windField";

export interface SpatialSoundscape {
  enabled: boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
  update: (
    camera: Vector3,
    wind: WindField,
    waterPoints: Vector3[],
    sanctuary: Vector3,
  ) => void;
  dispose: () => void;
}

function makeNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function createSpatialSoundscape(): SpatialSoundscape {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let windGain: GainNode | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let insectGain: GainNode | null = null;
  let waterGain: GainNode | null = null;
  let bellGain: GainNode | null = null;
  let started = false;
  let enabled = false;
  let nextChirp = 0;
  let nextBell = 0;

  const ensure = async () => {
    if (started && ctx) {
      if (ctx.state === "suspended") await ctx.resume();
      return;
    }
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);

    const noise = makeNoiseBuffer(ctx);
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noise;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.7;
    windGain = ctx.createGain();
    windGain.gain.value = 0.045;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    insectGain = ctx.createGain();
    insectGain.gain.value = 0.0;
    insectGain.connect(master);

    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = noise;
    waterSrc.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = "lowpass";
    waterFilter.frequency.value = 680;
    waterGain = ctx.createGain();
    waterGain.gain.value = 0.0;
    waterSrc.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(master);
    waterSrc.start();

    bellGain = ctx.createGain();
    bellGain.gain.value = 0.0;
    bellGain.connect(master);

    started = true;
    master.gain.value = 0.85;
  };

  const chirp = (time: number) => {
    if (!ctx || !insectGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = 2400 + Math.random() * 1800;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.035, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    osc.connect(gain);
    gain.connect(insectGain);
    osc.start(time);
    osc.stop(time + 0.18);
  };

  const ringBell = (time: number, proximity: number) => {
    if (!ctx || !bellGain) return;
    const partials = [196, 294, 392, 588];
    for (const freq of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const peak = 0.045 * proximity;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(peak, time + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 2.4);
      osc.connect(gain);
      gain.connect(bellGain);
      osc.start(time);
      osc.stop(time + 2.5);
    }
    bellGain.gain.value = 1;
  };

  return {
    get enabled() {
      return enabled;
    },
    setEnabled: async (next) => {
      enabled = next;
      if (next) {
        await ensure();
        if (master) master.gain.value = 0.85;
      } else if (master) {
        master.gain.value = 0;
      }
    },
    update: (camera, wind, waterPoints, sanctuary) => {
      if (!enabled || !ctx || !windGain || !windFilter || !insectGain || !waterGain) {
        return;
      }
      const now = ctx.currentTime;
      const breeze = 0.55 + wind.ambientStrength * 0.4;
      windGain.gain.value = 0.03 + breeze * 0.03;
      windFilter.frequency.value = 360 + Math.sin(wind.time * 0.7) * 80;

      insectGain.gain.value = 0.7;
      if (now > nextChirp) {
        chirp(now);
        if (Math.random() > 0.45) chirp(now + 0.08);
        nextChirp = now + 0.35 + Math.random() * 0.9;
      }

      let waterDist = 9999;
      for (const point of waterPoints) {
        waterDist = Math.min(waterDist, camera.distanceTo(point));
      }
      const waterProx = Math.max(0, 1 - waterDist / 90);
      waterGain.gain.value = waterProx * 0.07;

      const templeDist = camera.distanceTo(sanctuary);
      const templeProx = Math.max(0, 1 - templeDist / 140);
      if (templeProx > 0.18 && now > nextBell) {
        ringBell(now, templeProx);
        nextBell = now + 7.5 + Math.random() * 4;
      }
    },
    dispose: () => {
      void ctx?.close();
    },
  };
}
