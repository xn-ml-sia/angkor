import {
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { MoodDials } from "../contract";
import type { MoodPaint } from "./mood";

export interface WarmPost {
  sceneTarget: WebGLRenderTarget;
  resize: (width: number, height: number) => void;
  draw: (renderer: WebGLRenderer, dials: MoodDials, paint: MoodPaint) => void;
  dispose: () => void;
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export function createWarmPost(levels: number): WarmPost {
  const sceneTarget = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: true,
  });
  const bright = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const blurTargets = Array.from({ length: levels }, () => {
    return new WebGLRenderTarget(4, 4, {
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
    });
  });

  const quadScene = new Scene();
  const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  quadScene.add(quad);

  const brightMat = new ShaderMaterial({
    uniforms: {
      tC: { value: sceneTarget.texture },
      uPx: { value: new Vector2() },
      uThreshold: { value: 0.82 },
    },
    vertexShader: VERT,
    depthTest: false,
    depthWrite: false,
    fragmentShader: /* glsl */ `
      uniform sampler2D tC;
      uniform vec2 uPx;
      uniform float uThreshold;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tC, vUv).rgb;
        float m = max(c.r, max(c.g, c.b));
        float k = max(m - uThreshold, 0.0);
        gl_FragColor = vec4(c * k / max(m, 1e-3), 1.0);
      }
    `,
  });

  const blurMat = new ShaderMaterial({
    uniforms: {
      tC: { value: bright.texture },
      uDir: { value: new Vector2() },
    },
    vertexShader: VERT,
    depthTest: false,
    depthWrite: false,
    fragmentShader: /* glsl */ `
      uniform sampler2D tC;
      uniform vec2 uDir;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tC, vUv).rgb * 0.227;
        c += texture2D(tC, vUv + uDir * 1.385).rgb * 0.316;
        c += texture2D(tC, vUv - uDir * 1.385).rgb * 0.316;
        c += texture2D(tC, vUv + uDir * 3.231).rgb * 0.070;
        c += texture2D(tC, vUv - uDir * 3.231).rgb * 0.070;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });

  const outMat = new ShaderMaterial({
    uniforms: {
      tC: { value: sceneTarget.texture },
      tB: { value: bright.texture },
      uGlow: { value: 0.42 },
      uNight: { value: 0 },
      uGold: { value: 0 },
      uStorm: { value: 0 },
      uFlash: { value: 0 },
      uDawn: { value: 0 },
    },
    vertexShader: VERT,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    fragmentShader: /* glsl */ `
      uniform sampler2D tC, tB;
      uniform float uGlow, uNight, uGold, uStorm, uFlash, uDawn;
      varying vec2 vUv;
      float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
      void main() {
        vec3 c = texture2D(tC, vUv).rgb;
        vec3 glow = texture2D(tB, vUv).rgb;
        c += glow * uGlow;
        float l = lum(c);
        vec3 lo = mix(vec3(1.0), vec3(0.92, 0.94, 1.08), 1.0 - smoothstep(0.0, 0.48, l));
        vec3 hi = mix(vec3(1.0), vec3(1.06, 1.02, 0.94), smoothstep(0.42, 1.0, l));
        c *= lo * hi;
        c *= 1.0 + 0.04 * uGold + 0.02 * uDawn;
        c = mix(c, c * vec3(0.78, 0.84, 1.05), uNight * 0.28);
        c = mix(vec3(lum(c)), c, 1.08 - 0.18 * uStorm);
        float vig = smoothstep(0.95, 0.25, length((vUv - 0.5) * vec2(1.15, 1.0)));
        c *= mix(0.82, 1.0, vig);
        c += vec3(0.55, 0.65, 0.82) * uFlash * 0.12;
        c = c / (vec3(1.0) + c * 0.18);
        c = pow(max(c, 0.0), vec3(0.96));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const drawQuad = (renderer: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  };

  return {
    sceneTarget,
    resize: (width, height) => {
      sceneTarget.setSize(Math.max(2, width), Math.max(2, height));
      bright.setSize(Math.max(2, Math.ceil(width / 2)), Math.max(2, Math.ceil(height / 2)));
      blurTargets.forEach((target, i) => {
        const div = 2 << i;
        target.setSize(Math.max(2, Math.ceil(width / div)), Math.max(2, Math.ceil(height / div)));
      });
    },
    draw: (renderer, dials, paint) => {
      const brightUniforms = brightMat.uniforms;
      if (brightUniforms.tC) brightUniforms.tC.value = sceneTarget.texture;
      if (brightUniforms.uPx) {
        brightUniforms.uPx.value.set(
          1 / Math.max(1, sceneTarget.width),
          1 / Math.max(1, sceneTarget.height),
        );
      }
      if (brightUniforms.uThreshold) brightUniforms.uThreshold.value = 0.78 - dials.night * 0.12;
      drawQuad(renderer, brightMat, bright);

      let source: WebGLRenderTarget = bright;
      for (let i = 0; i < blurTargets.length; i += 1) {
        const target = blurTargets[i];
        if (!target) continue;
        const blurUniforms = blurMat.uniforms;
        if (blurUniforms.tC) blurUniforms.tC.value = source.texture;
        if (blurUniforms.uDir) blurUniforms.uDir.value.set(1 / target.width, 0);
        drawQuad(renderer, blurMat, target);
        if (blurUniforms.tC) blurUniforms.tC.value = target.texture;
        if (blurUniforms.uDir) blurUniforms.uDir.value.set(0, 1 / target.height);
        drawQuad(renderer, blurMat, source === bright ? bright : source);
        source = target;
      }

      const outUniforms = outMat.uniforms;
      if (outUniforms.tC) outUniforms.tC.value = sceneTarget.texture;
      if (outUniforms.tB) outUniforms.tB.value = (blurTargets[0] ?? bright).texture;
      if (outUniforms.uGlow) {
        outUniforms.uGlow.value = 0.34 + dials.lamps * 0.28 + dials.night * 0.12 + paint.wet * 0.04;
      }
      if (outUniforms.uNight) outUniforms.uNight.value = dials.night;
      if (outUniforms.uGold) outUniforms.uGold.value = dials.gold;
      if (outUniforms.uStorm) outUniforms.uStorm.value = dials.storm;
      if (outUniforms.uFlash) outUniforms.uFlash.value = dials.flash;
      if (outUniforms.uDawn) outUniforms.uDawn.value = dials.dawn;
      drawQuad(renderer, outMat, null);
    },
    dispose: () => {
      sceneTarget.dispose();
      bright.dispose();
      for (const target of blurTargets) target.dispose();
      quad.geometry.dispose();
      brightMat.dispose();
      blurMat.dispose();
      outMat.dispose();
    },
  };
}
