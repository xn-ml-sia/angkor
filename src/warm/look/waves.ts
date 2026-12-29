export const WAVE_COUNT = 6;
export const MAX_RIPPLES = 8;
export const MAX_LAND = 24;

export interface WaveSpec {
  dx: number;
  dz: number;
  k: number;
  amp: number;
  speed: number;
}

export const WAVES: WaveSpec[] = [
  { dx: 0.454, dz: 0.891, k: 0.7, amp: 0.55, speed: 1.18 },
  { dx: 0.829, dz: 0.559, k: 1.15, amp: 0.85, speed: 1.52 },
  { dx: -0.191, dz: 0.982, k: 1.9, amp: 0.45, speed: 1.95 },
  { dx: 0.94, dz: 0.342, k: 2.75, amp: 0.22, speed: 2.35 },
  { dx: 0.122, dz: 0.993, k: 3.9, amp: 0.1, speed: 2.79 },
  { dx: 0.53, dz: 0.848, k: 5.6, amp: 0.045, speed: 3.35 },
];

export interface RippleState {
  x: number;
  z: number;
  born: number;
  strength: number;
}

export function swellHeight(
  x: number,
  z: number,
  time: number,
  amp: number,
  open: number,
): number {
  let height = 0;
  const a = amp * open;
  for (const wave of WAVES) {
    const f = (wave.dx * x + wave.dz * z) * wave.k - time * wave.speed;
    const e = Math.sin(f) * 0.5 + 0.5;
    height += a * wave.amp * (e * e * e * 2.2 - 0.6875);
  }
  return height;
}

export function rippleHeight(
  x: number,
  z: number,
  time: number,
  ripples: readonly RippleState[],
): number {
  let height = 0;
  for (const ripple of ripples) {
    if (ripple.strength <= 0) continue;
    const t = time - ripple.born;
    if (t < 0 || t > 6) continue;
    const dx = x - ripple.x;
    const dz = z - ripple.z;
    const r = Math.hypot(dx, dz) + 1e-3;
    const q = r - 0.3 - 1.75 * t;
    const envelope = ripple.strength * Math.exp(-q * q * 1.9 - t * 0.35) * Math.min(1, t / 0.35);
    height += envelope * Math.cos(q * 2.7);
  }
  return height;
}

export const WAVE_GLSL = /* glsl */ `
vec3 swell(vec2 p, float open, float amp, float t) {
  vec3 o = vec3(0.0);
  float f;
  float e;
  float a = amp * open;
  #define WV(D, K, A, S) f = dot(D, p) * K - t * S; e = sin(f) * 0.5 + 0.5; o += a * A * vec3(e * e * e * 2.2 - 0.6875, D * (3.3 * e * e * cos(f) * K));
  WV(vec2(0.454, 0.891), 0.70, 0.55, 1.18)
  WV(vec2(0.829, 0.559), 1.15, 0.85, 1.52)
  WV(vec2(-0.191, 0.982), 1.90, 0.45, 1.95)
  WV(vec2(0.940, 0.342), 2.75, 0.22, 2.35)
  WV(vec2(0.122, 0.993), 3.90, 0.10, 2.79)
  WV(vec2(0.530, 0.848), 5.60, 0.045, 3.35)
  return o;
}

vec3 surge(vec2 p, float t, vec4 ripples[${MAX_RIPPLES}]) {
  vec3 o = vec3(0.0);
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 s = ripples[i];
    float age = t - s.z;
    if (s.w <= 0.0 || age < 0.0 || age > 6.0) continue;
    vec2 d = p - s.xy;
    float r = length(d) + 1e-3;
    float q = r - 0.3 - 1.75 * age;
    float env = s.w * exp(-q * q * 1.9 - age * 0.35) * smoothstep(0.0, 0.35, age);
    float c = cos(q * 2.7);
    float sn = sin(q * 2.7);
    o += vec3(env * c, d / r * env * (-3.8 * q * c - 2.7 * sn));
  }
  return o;
}
`;
