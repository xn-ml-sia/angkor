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
  float amp = 0.034 + uStorm * 0.05 + uRain * 0.016;
  float wA = sin(world.x * 0.092 + t * 1.08);
  float wB = cos(world.z * 0.078 + t * 0.91);
  float wC = sin((world.x + world.z) * 0.047 + t * 0.58);
  float wD = sin((world.x * 0.63 - world.z) * 0.13 + t * 1.42);
  float height = (wA * 0.42 + wB * 0.33 + wC * 0.18 + wD * 0.07) * amp;
  world.y += height;
  vWave = height / max(amp, 0.001);

  float dx = (cos(world.x * 0.092 + t * 1.08) * 0.092 * 0.42
    + cos((world.x + world.z) * 0.047 + t * 0.58) * 0.047 * 0.18
    + cos((world.x * 0.63 - world.z) * 0.13 + t * 1.42) * 0.082 * 0.07) * amp;
  float dz = (-sin(world.z * 0.078 + t * 0.91) * 0.078 * 0.33
    + cos((world.x + world.z) * 0.047 + t * 0.58) * 0.047 * 0.18
    - cos((world.x * 0.63 - world.z) * 0.13 + t * 1.42) * 0.13 * 0.07) * amp;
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

float rainRings(vec2 p, float rain) {
  if (rain < 0.02) return 0.0;
  float acc = 0.0;
  float cell = 5.4;
  for (int layer = 0; layer < 2; layer += 1) {
    vec2 scaled = p / cell + float(layer) * vec2(1.7, 2.9);
    vec2 id = floor(scaled);
    float h = hash21(id + float(layer) * 17.0);
    float alive = step(h, 0.28 + rain * 0.62);
    float t = fract(uTime * (0.85 + h * 0.4) + h * 7.0);
    vec2 origin = (id + 0.18 + hash22(id + 3.1) * 0.64) * cell;
    if (layer == 1) origin -= vec2(1.7, 2.9) * cell;
    float r = length(p - origin);
    float radius = t * (1.35 + h * 0.7);
    float band = exp(-pow(r - radius, 2.0) * 28.0) * (1.0 - t) * (1.0 - t);
    acc += band * alive;
    cell *= 0.73;
  }
  return acc * rain;
}

float rippleField(vec2 p) {
  float acc = 0.0;
  for (int i = 0; i < 12; i += 1) {
    if (i >= uRippleCount) break;
    vec4 ripple = uRipples[i];
    float age = uTime - ripple.z;
    if (age < 0.0 || age > 3.2) continue;
    float radius = age * (1.8 + ripple.w * 2.4);
    float d = length(p - ripple.xy);
    float band = exp(-pow(d - radius, 2.0) * (7.5 / max(ripple.w, 0.25)));
    float fade = exp(-age * 0.95) * clamp(ripple.w, 0.0, 2.0);
    acc += band * fade;
    acc += exp(-pow(d - radius * 0.62, 2.0) * 12.0) * fade * 0.4;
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

  float shoreDist = mask.g;
  float shore = 1.0 - smoothstep(0.0, 0.38, shoreDist);
  float lap = 0.58 + 0.42 * sin(uTime * 1.15 + vWorld.x * 0.07 + vWorld.z * 0.05);
  float foamNoise = 0.55 + 0.45 * hash21(floor(vWorld.xz * 1.35 + uTime * 0.12));
  float foam = shore * lap * foamNoise;
  foam *= 0.7 + 0.35 * uStorm + 0.15 * uRain;

  vec3 viewDir = normalize(uCamPos - vWorld);
  vec3 normal = normalize(vNormalW);
  float ndv = clamp(dot(normal, viewDir), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 3.0);

  vec3 halfDir = normalize(viewDir + normalize(uSunDir));
  float spec = pow(max(dot(normal, halfDir), 0.0), 64.0);
  float sparkleCell = hash21(floor(vWorld.xz * 2.2) + floor(uTime * 2.4));
  float sparkle = step(0.78, sparkleCell) * (0.3 + 0.7 * spec);
  float crest = smoothstep(0.05, 0.8, vWave);
  float shimmer = spec * (0.85 + 0.4 * uGold + 0.2 * uDawn) + sparkle * 0.7 + crest * 0.22;
  shimmer *= 1.0 - uNight * 0.5;
  shimmer += uFlash * 0.4;

  float rain = rainRings(vWorld.xz, uRain);
  float ripples = rippleField(vWorld.xz);

  vec3 foamCol = mix(vec3(0.88, 0.94, 0.92), vec3(0.72, 0.80, 0.84), uNight);
  vec3 highlight = mix(vec3(0.96, 0.98, 0.93), vec3(1.0, 0.88, 0.64), uGold * 0.7 + uDawn * 0.4);
  highlight = mix(highlight, vec3(0.80, 0.88, 1.0), uRainbow * 0.35);
  vec3 rainCol = vec3(0.86, 0.93, 0.94);

  vec3 color = mix(vec3(0.22, 0.42, 0.44), foamCol, clamp(foam, 0.0, 0.9));
  color = mix(color, highlight, clamp(shimmer, 0.0, 0.85));
  color = mix(color, rainCol, clamp(rain * 1.1, 0.0, 0.9));
  color = mix(color, rainCol, clamp(ripples, 0.0, 0.85));

  // Open water stays a thin film so the temple reflection remains readable.
  float alpha = 0.03 + fresnel * 0.045 + crest * 0.045;
  alpha += foam * 0.46;
  alpha += rain * 0.55;
  alpha += ripples * 0.48;
  alpha += shimmer * 0.22;
  alpha *= mask.r;
  alpha = clamp(alpha, 0.0, 0.58);

  gl_FragColor = vec4(color, alpha);
}
`;
