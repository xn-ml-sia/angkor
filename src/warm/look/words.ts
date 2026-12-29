import {
  CanvasTexture,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
} from "three";

export interface WarmWords {
  scene: Scene;
  camera: OrthographicCamera;
  setCanvas: (canvas: HTMLCanvasElement | null) => void;
  setSize: (width: number, height: number) => void;
  setMood: (night: number, storm: number) => void;
  setTime: (time: number) => void;
  dispose: () => void;
}

export function createWarmWords(stroke: Texture): WarmWords {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scene = new Scene();
  let texture: CanvasTexture | null = null;
  const uniforms = {
    tText: { value: null as Texture | null },
    tStroke: { value: stroke },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uStorm: { value: 0 },
    uVisible: { value: 0 },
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
      varying vec2 vUv;
      void main() {
        if (uVisible < 0.5) discard;
        float band = 0.30;
        if (vUv.y > band) discard;
        vec2 uv = vec2(vUv.x, vUv.y / band);
        float rock = 1.0 + uStorm * 1.4;
        uv.x += sin(uTime * 0.9 + uv.y * 18.0) * 0.004;
        uv.y += sin(uTime * 1.1 + uv.x * 14.0) * 0.01 * rock;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
        vec4 tex = texture2D(tText, uv);
        float ink = max(tex.a, max(tex.r, max(tex.g, tex.b)) * max(tex.a, 0.001));
        if (tex.a > 0.01) ink = max(ink, tex.a);
        else ink = max(tex.r, max(tex.g, tex.b));
        if (ink < 0.03) discard;
        vec3 stroke = texture2D(tStroke, uv * vec2(3.0, 8.0)).rgb;
        vec3 cream = mix(vec3(1.0, 0.965, 0.9), vec3(1.0, 0.9, 0.76), uNight);
        vec3 color = cream * (0.93 + 0.07 * stroke.g);
        gl_FragColor = vec4(color, clamp(ink, 0.0, 1.0));
      }
    `,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 40;
  scene.add(mesh);

  return {
    scene,
    camera,
    setCanvas: (canvas) => {
      if (!canvas) {
        uniforms.uVisible.value = 0;
        uniforms.tText.value = null;
        return;
      }
      if (!texture || texture.image !== canvas) {
        texture?.dispose();
        texture = new CanvasTexture(canvas);
        texture.generateMipmaps = false;
        texture.minFilter = LinearFilter;
        texture.magFilter = LinearFilter;
        uniforms.tText.value = texture;
      }
      texture.needsUpdate = true;
      uniforms.uVisible.value = 1;
    },
    setSize: (_width, _height) => {
      void _width;
      void _height;
    },
    setMood: (night, storm) => {
      uniforms.uNight.value = night;
      uniforms.uStorm.value = storm;
    },
    setTime: (time) => {
      uniforms.uTime.value = time;
    },
    dispose: () => {
      mesh.geometry.dispose();
      material.dispose();
      texture?.dispose();
    },
  };
}
