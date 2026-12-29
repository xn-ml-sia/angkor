import {
  CanvasTexture,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector4,
  type Texture,
} from "three";

export interface WarmWords {
  scene: Scene;
  camera: OrthographicCamera;
  setCanvas: (canvas: HTMLCanvasElement | null) => void;
  setSize: (width: number, height: number) => void;
  setMood: (night: number, storm: number) => void;
  setTime: (time: number) => void;
  setHidden: (hidden: boolean) => void;
  dispose: () => void;
}

export function createWarmWords(stroke: Texture): WarmWords {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scene = new Scene();
  let texture: CanvasTexture | null = null;
  let viewW = 1;
  let viewH = 1;
  let canvasW = 1;
  let canvasH = 1;
  let hidden = false;
  const uniforms = {
    tText: { value: null as Texture | null },
    tStroke: { value: stroke },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uStorm: { value: 0 },
    uVisible: { value: 0 },
    uRect: { value: new Vector4(0.12, 0.035, 0.88, 0.16) },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D tText, tStroke;
      uniform float uTime, uNight, uStorm, uVisible;
      uniform vec4 uRect;
      varying vec2 vUv;
      float sampleInk(vec2 uv) {
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
        vec4 tex = texture2D(tText, uv);
        float ink = max(tex.a, max(tex.r, max(tex.g, tex.b)) * max(tex.a, 0.001));
        if (tex.a > 0.01) ink = max(ink, tex.a);
        else ink = max(tex.r, max(tex.g, tex.b));
        return ink;
      }
      void main() {
        if (uVisible < 0.5) discard;
        vec2 rectMin = uRect.xy;
        vec2 rectMax = uRect.zw;
        vec2 pad = vec2(0.012, 0.012);
        if (vUv.x < rectMin.x - pad.x || vUv.x > rectMax.x + pad.x || vUv.y < rectMin.y - pad.y || vUv.y > rectMax.y + pad.y) discard;
        vec2 uv = (vUv - rectMin) / max(rectMax - rectMin, vec2(0.0001));
        float rock = 1.0 + uStorm * 1.4;
        uv.x += sin(uTime * 0.9 + uv.y * 18.0) * 0.0015;
        uv.y += sin(uTime * 1.1 + uv.x * 14.0) * 0.004 * rock;

        float ink = sampleInk(uv);
        float shadow = 0.0;
        shadow += sampleInk(uv + vec2(0.0, 0.045));
        shadow += sampleInk(uv + vec2(0.028, 0.03));
        shadow += sampleInk(uv + vec2(-0.028, 0.03));
        shadow += sampleInk(uv + vec2(0.04, 0.0));
        shadow += sampleInk(uv + vec2(-0.04, 0.0));
        shadow += sampleInk(uv + vec2(0.0, -0.028));
        shadow += sampleInk(uv + vec2(0.03, -0.02));
        shadow += sampleInk(uv + vec2(-0.03, -0.02));
        shadow = clamp(shadow * 0.16, 0.0, 1.0);
        if (ink < 0.03 && shadow < 0.03) discard;
        vec3 strokeSample = texture2D(tStroke, uv * vec2(3.0, 8.0)).rgb;
        vec3 cream = mix(vec3(1.0, 0.97, 0.9), vec3(1.0, 0.91, 0.78), uNight);
        vec3 color = cream * (0.94 + 0.06 * strokeSample.g);
        vec3 shade = mix(vec3(0.05, 0.04, 0.035), vec3(0.015, 0.02, 0.045), uNight);
        float alpha = max(ink, shadow * 0.78);
        vec3 outColor = mix(shade, color, smoothstep(0.08, 0.72, ink));
        gl_FragColor = vec4(outColor, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 40;
  scene.add(mesh);

  const layout = () => {
    const viewAspect = viewW / Math.max(1, viewH);
    const canvasAspect = canvasW / Math.max(1, canvasH);
    const phone = viewW < 700 || viewAspect < 0.8;
    const maxWidth = phone ? 0.9 : 0.78;
    const maxHeight = phone ? 0.13 : 0.12;
    let width = maxWidth;
    let height = width * viewAspect / Math.max(0.2, canvasAspect);
    if (height > maxHeight) {
      height = maxHeight;
      width = height * canvasAspect / Math.max(0.2, viewAspect);
    }
    const bottom = phone ? 0.045 : 0.038;
    const left = 0.5 - width / 2;
    uniforms.uRect.value.set(left, bottom, left + width, bottom + height);
  };

  return {
    scene,
    camera,
    setCanvas: (canvas) => {
      if (!canvas) {
        uniforms.uVisible.value = 0;
        uniforms.tText.value = null;
        return;
      }
      canvasW = Math.max(1, canvas.width);
      canvasH = Math.max(1, canvas.height);
      if (!texture || texture.image !== canvas || texture.userData.w !== canvasW || texture.userData.h !== canvasH) {
        texture?.dispose();
        texture = new CanvasTexture(canvas);
        texture.generateMipmaps = false;
        texture.minFilter = LinearFilter;
        texture.magFilter = LinearFilter;
        texture.userData.w = canvasW;
        texture.userData.h = canvasH;
        uniforms.tText.value = texture;
      }
      texture.needsUpdate = true;
      uniforms.uVisible.value = hidden ? 0 : 1;
      layout();
    },
    setSize: (width, height) => {
      viewW = Math.max(1, width);
      viewH = Math.max(1, height);
      layout();
    },
    setMood: (night, storm) => {
      uniforms.uNight.value = night;
      uniforms.uStorm.value = storm;
    },
    setTime: (time) => {
      uniforms.uTime.value = time;
    },
    setHidden: (next) => {
      hidden = next;
      uniforms.uVisible.value = hidden || !uniforms.tText.value ? 0 : 1;
    },
    dispose: () => {
      mesh.geometry.dispose();
      material.dispose();
      texture?.dispose();
    },
  };
}
