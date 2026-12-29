export const WATER_OVERLAY_VERT = /* glsl */ `
uniform float uTime;
uniform float uStorm;
uniform float uRain;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vWave;

void main() {
  vec3 pos = position;
  vec4 world = modelMatrix * vec4(pos, 1.0);
  float t = uTime;
  float amp = 0.028 + uStorm * 0.042 + uRain * 0.012;
  float wA = sin(world.x * 0.11 + t * 1.02);
  float wB = cos(world.z * 0.096 + t * 0.86);
  float wC = sin((world.x * 0.72 + world.z) * 0.061 + t * 0.54);
  float height = (wA * 0.46 + wB * 0.36 + wC * 0.18) * amp;
  world.y += height;
  vWave = height / max(amp, 0.001);

  float dx = (cos(world.x * 0.11 + t * 1.02) * 0.11 * 0.46
    + cos((world.x * 0.72 + world.z) * 0.061 + t * 0.54) * 0.044 * 0.18) * amp;
  float dz = (-sin(world.z * 0.096 + t * 0.86) * 0.096 * 0.36
    + cos((world.x * 0.72 + world.z) * 0.061 + t * 0.54) * 0.061 * 0.18) * amp;
  vNormalW = normalize(vec3(-dx, 1.0, -dz));
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const WATER_OVERLAY_FRAG = /* glsl */ `
uniform sampler2D uMask;
uniform vec4 uMaskBounds;
uniform float uTime;
uniform float uRain;
uniform float uStorm;
uniform float uNight;
uniform float uDawn;
uniform float uGold;
uniform float uFlash;
uniform float uRainbow;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec4 uRipples[12];
uniform int uRippleCount;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vWave;

float hash21(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}

vec2 hash22(vec2 p) {
  float n = hash21(p);
  return vec2(n, hash21(p + n + 19.19));
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float rainRings(vec2 p, float rain) {
  if (rain < 0.02) return 0.0;
  float acc = 0.0;
  float cell = 2.15;
  for (int layer = 0; layer < 2; layer += 1) {
    vec2 scaled = p / cell + float(layer) * vec2(2.3, 1.6);
    vec2 id = floor(scaled);
    float h = hash21(id + float(layer) * 13.0);
    float alive = step(h, 0.22 + rain * 0.5);
    float t = fract(uTime * (1.35 + h * 0.45) + h * 5.0);
    vec2 origin = (id + 0.2 + hash22(id + 4.7) * 0.6) * cell;
    if (layer == 1) origin -= vec2(2.3, 1.6) * cell;
    float r = length(p - origin);
    float radius = 0.12 + t * (0.28 + h * 0.55);
    float band = exp(-pow((r - radius) / 0.045, 2.0)) * (1.0 - t) * (1.0 - t);
    acc += band * alive * step(r, 1.05);
    cell *= 0.78;
  }
  return clamp(acc * rain, 0.0, 1.0);
}

float rippleField(vec2 p) {
  float acc = 0.0;
  for (int i = 0; i < 12; i += 1) {
    if (i >= uRippleCount) break;
    vec4 ripple = uRipples[i];
    float age = uTime - ripple.z;
    if (age < 0.0 || age > 2.4) continue;
    float radius = 0.18 + age * (0.55 + ripple.w * 0.7);
    float d = length(p - ripple.xy);
    float band = exp(-pow((d - radius) / 0.07, 2.0));
    float fade = exp(-age * 1.15) * clamp(ripple.w, 0.0, 2.0);
    acc += band * fade;
  }
  return acc;
}

void main() {
  vec2 uv = vec2(
    (vWorld.x - uMaskBounds.x) / max(uMaskBounds.z, 0.001),
    (vWorld.z - uMaskBounds.y) / max(uMaskBounds.w, 0.001)
  );
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;

  vec4 mask = texture2D(uMask, uv);
  if (mask.r < 0.45) discard;

  vec2 p = vWorld.xz;
  float shoreM = mask.g * 14.0;
  float shore = 1.0 - smoothstep(0.08, 1.05, shoreM);
  float lap = 0.62 + 0.38 * sin(uTime * 1.05 + p.x * 0.09 + p.y * 0.06);
  float breakup = smoothstep(0.38, 0.78, valueNoise(p * 1.55 + vec2(uTime * 0.05, -uTime * 0.03)));
  float foam = shore * lap * breakup * (0.55 + 0.2 * uStorm + 0.1 * uRain);

  vec3 viewDir = normalize(uCamPos - vWorld);
  vec3 normal = normalize(vNormalW);
  float ndv = clamp(dot(normal, viewDir), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 3.2);

  vec3 halfDir = normalize(viewDir + normalize(uSunDir));
  float spec = pow(max(dot(normal, halfDir), 0.0), 80.0);
  float waveSheen = 0.5 + 0.5 * sin(p.x * 0.42 + p.y * 0.27 + uTime * 0.9);
  waveSheen *= 0.5 + 0.5 * cos(p.x * 0.19 - p.y * 0.33 - uTime * 0.62);
  float crest = smoothstep(0.35, 0.95, vWave);
  float shimmer = spec * 0.62 + waveSheen * 0.16 + crest * 0.08;
  shimmer *= 0.62 + 0.2 * uGold + 0.1 * uDawn;
  shimmer *= 1.0 - uNight * 0.45;
  shimmer += uFlash * 0.25;

  float rain = rainRings(p, uRain);
  float ripples = rippleField(p);

  vec3 waterCol = mix(vec3(0.28, 0.46, 0.46), vec3(0.18, 0.30, 0.36), uNight);
  waterCol = mix(waterCol, vec3(0.36, 0.40, 0.32), uGold * 0.35);
  vec3 foamCol = mix(waterCol, vec3(0.62, 0.72, 0.70), 0.38);
  vec3 highlight = mix(vec3(0.78, 0.84, 0.80), vec3(0.90, 0.80, 0.58), uGold * 0.55 + uDawn * 0.3);
  highlight = mix(highlight, vec3(0.74, 0.82, 0.92), uRainbow * 0.3);
  vec3 rainCol = mix(waterCol, vec3(0.78, 0.86, 0.86), 0.7);

  vec3 color = waterCol;
  color = mix(color, foamCol, clamp(foam, 0.0, 0.75));
  color = mix(color, highlight, clamp(shimmer, 0.0, 0.45));
  color = mix(color, rainCol, clamp(rain, 0.0, 0.85));
  color = mix(color, rainCol, clamp(ripples, 0.0, 0.8));

  float alpha = 0.02 + fresnel * 0.032 + shimmer * 0.11;
  alpha += foam * 0.28;
  alpha += rain * 0.62;
  alpha += ripples * 0.5;
  alpha *= mask.r;
  alpha = clamp(alpha, 0.0, 0.52);

  gl_FragColor = vec4(color, alpha);
}
`;
