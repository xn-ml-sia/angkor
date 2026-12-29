import {
  Color,
  DoubleSide,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Group,
  Mesh,
  type Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type Texture,
} from "three";
import type { LandDisc, MoodDials } from "../contract";
import type { MoodPaint } from "./mood";
import {
  MAX_LAND,
  MAX_RIPPLES,
  rippleHeight,
  swellHeight,
  WAVE_GLSL,
  type RippleState,
} from "./waves";

export interface WarmWater {
  mesh: Group;
  material: ShaderMaterial;
  setLand: (discs: LandDisc[]) => void;
  ripple: (x: number, z: number, strength: number, time: number) => void;
  waterHeight: (x: number, z: number, time: number) => number;
  setMood: (dials: MoodDials, paint: MoodPaint) => void;
  setTime: (time: number) => void;
  follow: (cameraPosition: Vector3) => void;
  resize: (width: number, height: number, scale: number) => void;
  captureLand: (renderer: WebGLRenderer, scene: Scene, hide: Object3D[]) => void;
  setLandMapSize: (size: number) => void;
  captureReflection: (
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    hide: Object3D[],
  ) => void;
  dispose: () => void;
}

const MAP_ORIGIN = new Vector3(0, 0, 0);
const MAP_SIZE = 96;
const WATER_SIZE = 360;
const HORIZON_SIZE = 2800;

export function createWarmWater(
  noise: Texture,
  stroke: Texture,
  foam: Texture,
  segments: number,
): WarmWater {
  const discs: LandDisc[] = [];
  const ripples: RippleState[] = Array.from({ length: MAX_RIPPLES }, () => ({
    x: 0,
    z: 0,
    born: -99,
    strength: 0,
  }));
  let rippleCursor = 0;
  let waveAmp = 0.045;
  let storm = 0;

  const landTarget = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: true,
  });
  const reflectionTarget = new WebGLRenderTarget(4, 4, {
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  });
  const landCamera = new OrthographicCamera(
    -MAP_SIZE * 0.5,
    MAP_SIZE * 0.5,
    MAP_SIZE * 0.5,
    -MAP_SIZE * 0.5,
    0.1,
    80,
  );
  landCamera.position.set(0, 40, 0);
  landCamera.up.set(0, 0, -1);
  landCamera.lookAt(0, 0, 0);
  landCamera.updateProjectionMatrix();

  const heightMaterial = new ShaderMaterial({
    uniforms: {},
    vertexShader: /* glsl */ `
      #include <common>
      #include <batching_pars_vertex>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      varying float vY;
      void main() {
        #include <batching_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        vec4 world = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          world = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        vY = world.y;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vY;
      void main() {
        gl_FragColor = vec4(vY, 0.0, 0.0, 1.0);
      }
    `,
  });

  const uniforms = {
    uTime: { value: 0 },
    uAmp: { value: waveAmp },
    uStorm: { value: 0 },
    uNight: { value: 0 },
    uRain: { value: 0 },
    uFlash: { value: 0 },
    uCam: { value: new Vector3() },
    uSunD: { value: new Vector3(0, 1, 0) },
    uSunC: { value: new Color() },
    uDeep: { value: new Color() },
    uMid: { value: new Color() },
    uShallow: { value: new Color() },
    uFoam: { value: new Color() },
    uSkyH: { value: new Color() },
    uSkyM: { value: new Color() },
    uFogC: { value: new Color() },
    uMap: { value: new Vector4(MAP_ORIGIN.x, MAP_ORIGIN.z, MAP_SIZE, 0) },
    uLand: { value: Array.from({ length: MAX_LAND }, () => new Vector3(0, 0, 0)) },
    uLandCount: { value: 0 },
    uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new Vector4(0, 0, -99, 0)) },
    uReflM: { value: new Matrix4() },
    tNoise: { value: noise },
    tStroke: { value: stroke },
    tFoam: { value: foam },
    tLand: { value: landTarget.texture },
    tRefl: { value: reflectionTarget.texture },
  };

  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      ${WAVE_GLSL}
      uniform float uTime, uAmp, uStorm;
      uniform vec3 uCam;
      uniform vec4 uMap;
      uniform vec3 uLand[${MAX_LAND}];
      uniform int uLandCount;
      uniform vec4 uRipples[${MAX_RIPPLES}];
      uniform mat4 uReflM;
      varying vec3 vWorld;
      varying vec3 vGrad;
      varying vec4 vRefl;
      varying float vShore;

      float shoreDist(vec2 p) {
        float d = 40.0;
        for (int i = 0; i < ${MAX_LAND}; i++) {
          if (i >= uLandCount) break;
          vec3 disc = uLand[i];
          d = min(d, length(p - disc.xy) - disc.z);
        }
        return d;
      }

      void main() {
        vec2 p = (modelMatrix * vec4(position, 1.0)).xz;
        float shore = shoreDist(p);
        float open = mix(0.18, 1.0, smoothstep(0.05, 1.4, shore));
        vec3 s = swell(p, open, uAmp * (1.0 + uStorm * 0.85), uTime);
        s += surge(p, uTime, uRipples) * mix(0.45, 1.0, smoothstep(0.0, 0.6, shore));
        float camDist = length(p - uCam.xz);
        float farCalm = 1.0 - smoothstep(48.0, 150.0, camDist);
        s.x *= mix(0.05, 1.0, farCalm);
        s.yz *= mix(0.15, 1.0, farCalm);
        vec3 world = vec3(p.x, s.x, p.y);
        vWorld = world;
        vGrad = s;
        vShore = shore;
        vRefl = uReflM * vec4(world.x, world.y * 0.35, world.z, 1.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime, uAmp, uStorm, uNight, uRain, uFlash;
      uniform vec3 uCam, uSunD, uSunC, uDeep, uMid, uShallow, uFoam, uSkyH, uSkyM, uFogC;
      uniform vec4 uMap;
      uniform vec3 uLand[${MAX_LAND}];
      uniform int uLandCount;
      uniform sampler2D tNoise, tStroke, tFoam, tLand, tRefl;
      varying vec3 vWorld;
      varying vec3 vGrad;
      varying vec4 vRefl;
      varying float vShore;

      float landHeight(vec2 p) {
        vec2 uv = (p - uMap.xy) / uMap.z + 0.5;
        if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return -8.0;
        return texture2D(tLand, uv).r;
      }

      void main() {
        vec2 p = vWorld.xz;
        vec3 V = normalize(uCam - vWorld);
        float shore = vShore;
        float ground = landHeight(p);
        float depth = 0.0 - max(ground, mix(-2.4, 0.15, 1.0 - smoothstep(-0.2, 1.8, shore)));
        if (shore < -0.15 && ground > 0.05) discard;

        vec2 n2 = vGrad.yz;
        vec3 brush = texture2D(tStroke, p * 0.08 + uTime * 0.01).rgb;
        n2 += (brush.rg - 0.5) * 0.05 * (1.0 + uStorm * 0.35);
        if (uRain > 0.01) {
          vec2 q = p * 7.0;
          vec2 id = floor(q);
          float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5);
          float t = fract(uTime * 1.4 + h * 7.0);
          vec2 o = fract(q) - 0.5;
          float r = length(o) + 1e-3;
          n2 += o / r * sin(clamp((r - t * 0.4) * 28.0, -6.28, 6.28)) * exp(-(r - t * 0.4) * (r - t * 0.4) * 80.0) * (1.0 - t) * uRain;
        }
        vec3 n = normalize(vec3(-n2.x, 1.0, -n2.y));
        float nv = clamp(dot(n, V), 0.02, 0.999);

        float shallow = 1.0 - smoothstep(-0.05, 2.2, shore);
        vec3 body = mix(uDeep, uMid, 0.28 + 0.42 * (1.0 - exp(-max(depth, 0.15) * 0.9)));
        body = mix(body, uShallow, shallow * 0.92);
        float caustic = texture2D(tNoise, p * 0.18 + vec2(uTime * 0.03, -uTime * 0.02)).b;
        body += uShallow * caustic * shallow * 0.22 * (1.0 - uNight);

        float fresnel = 0.02 + 0.55 * pow(1.0 - nv, 3.6);
        vec2 ru = vRefl.xy / max(vRefl.w, 1e-4) * 0.5 + 0.5;
        ru += n2 * 0.03;
        ru = clamp(ru, vec2(0.002), vec2(0.998));
        vec3 refl = texture2D(tRefl, ru).rgb;
        vec3 sky = mix(uSkyH, uSkyM, 0.35);
        refl = mix(sky, refl, 0.78);
        vec3 color = mix(body, refl, clamp(fresnel * mix(0.22, 0.55, 1.0 - shallow), 0.04, 0.48));

        vec3 H = normalize(V + normalize(uSunD));
        float spec = pow(max(dot(n, H), 0.0), mix(96.0, 64.0, uStorm));
        color += uSunC * spec * (0.42 - 0.22 * uStorm) * (1.0 - uNight * 0.4);

        vec4 foamTex = texture2D(tFoam, p * 0.22 + n2 * 0.04 + vec2(uTime * 0.01, 0.0));
        float edge = 1.0 - smoothstep(-0.02, 0.11, shore);
        float wash = exp(-max(shore, 0.0) * 22.0) * smoothstep(0.22, 0.01, shore);
        float crest = smoothstep(1.05, 1.55, vGrad.x / max(uAmp * 2.2, 0.02)) * (0.04 + uStorm * 0.16);
        float cover = max(max(edge, wash * 0.7), crest);
        float lace = foamTex.r * 0.65 + foamTex.g * 0.35;
        float foamMask = smoothstep(0.34, 0.68, lace) * cover * (1.0 - uStorm * 0.2);
        color = mix(color, uFoam, foamMask * 0.92);

        color += vec3(0.45, 0.55, 0.7) * uFlash * (0.12 + 0.5 * fresnel);
        float elev = normalize(uCam - vec3(p.x, 0.0, p.y)).y;
        float rim = max(abs(vWorld.x - uCam.x), abs(vWorld.z - uCam.z));
        float edgeBlend = smoothstep(${(WATER_SIZE * 0.5 - 78).toFixed(1)}, ${(WATER_SIZE * 0.5 - 20).toFixed(1)}, rim);
        float graze = pow(1.0 - clamp(elev, 0.0, 1.0), 3.2);
        vec3 farBody = mix(uDeep, uMid, 0.58);
        vec3 farWater = mix(farBody, mix(uSkyH, uSkyM, 0.35), graze * 0.28);
        color = mix(color, farWater, edgeBlend);
        float melt = 1.0 - smoothstep(0.0, 0.034, max(elev, 0.0));
        melt = melt * melt * (3.0 - 2.0 * melt);
        color = mix(color, uSkyH, melt);
        float rimFade = 1.0 - smoothstep(${(WATER_SIZE * 0.5 - 16).toFixed(1)}, ${(WATER_SIZE * 0.5 - 0.6).toFixed(1)}, rim);
        float alpha = max(smoothstep(-0.02, 0.1, shore), foamMask) * rimFade;
        gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
      }
    `,
  });

  const geometry = new PlaneGeometry(WATER_SIZE, WATER_SIZE, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const surface = new Mesh(geometry, material);
  surface.name = "warm-water-surface";
  surface.frustumCulled = false;
  surface.renderOrder = 8;
  surface.userData.warmLook = true;
  surface.raycast = () => {};

  const horizonMaterial = new ShaderMaterial({
    uniforms,
    transparent: false,
    side: DoubleSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      uniform vec3 uCam;
      varying vec3 vWorld;
      void main() {
        vec3 world = (modelMatrix * vec4(position, 1.0)).xyz;
        vec2 rel = world.xz - uCam.xz;
        float dist = length(rel);
        float edge = ${ (HORIZON_SIZE * 0.5).toFixed(1) };
        float push = smoothstep(edge * 0.42, edge * 0.98, dist);
        float reach = max(dist, max(uCam.y, 1.0) / 0.0016);
        world.xz = uCam.xz + normalize(rel + vec2(1e-4)) * mix(dist, reach, push);
        world.y = 0.0;
        vWorld = world;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uCam, uDeep, uMid, uSkyH, uSkyM, uFogC;
      uniform float uStorm, uNight;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float elev = normalize(uCam - vec3(p.x, 0.0, p.y)).y;
        float graze = pow(1.0 - clamp(elev, 0.0, 1.0), 3.2);
        vec3 farBody = mix(uDeep, uMid, 0.58);
        vec3 color = mix(farBody, mix(uSkyH, uSkyM, 0.35), graze * 0.28);
        float melt = 1.0 - smoothstep(0.0, 0.034, max(elev, 0.0));
        melt = melt * melt * (3.0 - 2.0 * melt);
        color = mix(color, uSkyH, melt);
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
  const horizonGeometry = new PlaneGeometry(HORIZON_SIZE, HORIZON_SIZE, 64, 64);
  horizonGeometry.rotateX(-Math.PI / 2);
  const horizon = new Mesh(horizonGeometry, horizonMaterial);
  horizon.name = "warm-water-horizon";
  horizon.frustumCulled = false;
  horizon.renderOrder = 7;
  horizon.userData.warmLook = true;
  horizon.raycast = () => {};

  const mesh = new Group();
  mesh.name = "warm-water";
  mesh.add(horizon, surface);
  mesh.userData.warmLook = true;

  const reflectCamera = new PerspectiveCamera();
  const clipPlane = new Plane(new Vector3(0, 1, 0), 0.02);
  const look = new Vector3();

  const syncRippleUniforms = () => {
    const values = uniforms.uRipples.value;
    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      const ripple = ripples[i];
      const slot = values[i];
      if (!ripple || !slot) continue;
      slot.set(ripple.x, ripple.z, ripple.born, ripple.strength);
    }
  };

  return {
    mesh,
    material,
    setLand: (next) => {
      discs.length = 0;
      const count = Math.min(MAX_LAND, next.length);
      for (let i = 0; i < count; i += 1) {
        const disc = next[i];
        if (!disc) continue;
        discs.push({ x: disc.x, z: disc.z, radius: disc.radius });
        uniforms.uLand.value[i]?.set(disc.x, disc.z, disc.radius);
      }
      for (let i = count; i < MAX_LAND; i += 1) {
        uniforms.uLand.value[i]?.set(0, 0, 0);
      }
      uniforms.uLandCount.value = count;
    },
    ripple: (x, z, strength, time) => {
      const slot = ripples[rippleCursor % MAX_RIPPLES];
      rippleCursor += 1;
      if (!slot) return;
      slot.x = x;
      slot.z = z;
      slot.born = time;
      slot.strength = Math.max(0.05, strength);
      syncRippleUniforms();
    },
    waterHeight: (x, z, time) => {
      let shore = 40;
      for (const disc of discs) {
        shore = Math.min(shore, Math.hypot(x - disc.x, z - disc.z) - disc.radius);
      }
      const open = 0.18 + 0.82 * Math.min(1, Math.max(0, (shore - 0.05) / 1.35));
      return (
        swellHeight(x, z, time, waveAmp * (1 + storm * 0.85), open) +
        rippleHeight(x, z, time, ripples)
      );
    },
    setMood: (dials, paint) => {
      waveAmp = paint.waveAmp;
      storm = dials.storm;
      uniforms.uAmp.value = waveAmp;
      uniforms.uStorm.value = storm;
      uniforms.uNight.value = dials.night;
      uniforms.uRain.value = dials.rain;
      uniforms.uFlash.value = dials.flash;
      uniforms.uSunD.value.copy(paint.sunDir);
      uniforms.uSunC.value.copy(paint.sunColor);
      uniforms.uDeep.value.copy(paint.waterDeep);
      uniforms.uMid.value.copy(paint.waterMid);
      uniforms.uShallow.value.copy(paint.waterShallow);
      uniforms.uFoam.value.copy(paint.waterFoam);
      uniforms.uSkyH.value.copy(paint.skyHorizon);
      uniforms.uSkyM.value.copy(paint.skyMid);
      uniforms.uFogC.value.copy(paint.fog);
    },
    setTime: (time) => {
      uniforms.uTime.value = time;
    },
    follow: (cameraPosition) => {
      mesh.position.x = cameraPosition.x;
      mesh.position.z = cameraPosition.z;
      uniforms.uCam.value.copy(cameraPosition);
    },
    resize: (width, height, scale) => {
      const w = Math.max(2, Math.floor(width * scale));
      const h = Math.max(2, Math.floor(height * scale));
      reflectionTarget.setSize(w, h);
    },
    setLandMapSize: (size) => {
      landTarget.setSize(Math.max(4, size), Math.max(4, size));
    },
    captureLand: (renderer, scene, hide) => {
      const previous = hide.map((item) => item.visible);
      for (const item of hide) item.visible = false;
      const override = scene.overrideMaterial;
      scene.overrideMaterial = heightMaterial;
      const clear = renderer.getClearColor(new Color()).clone();
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(new Color(-8, 0, 0), 1);
      renderer.setRenderTarget(landTarget);
      renderer.clear();
      renderer.render(scene, landCamera);
      scene.overrideMaterial = override;
      renderer.setClearColor(clear, alpha);
      renderer.setRenderTarget(null);
      hide.forEach((item, i) => {
        item.visible = previous[i] ?? true;
      });
    },
    captureReflection: (renderer, scene, camera, hide) => {
      const previous = hide.map((item) => item.visible);
      for (const item of hide) item.visible = false;
      camera.getWorldDirection(look);
      reflectCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
      reflectCamera.up.set(0, -1, 0);
      reflectCamera.lookAt(
        camera.position.x + look.x,
        -camera.position.y - look.y,
        camera.position.z + look.z,
      );
      reflectCamera.fov = camera.fov;
      reflectCamera.aspect = camera.aspect;
      reflectCamera.near = camera.near;
      reflectCamera.far = camera.far;
      reflectCamera.updateProjectionMatrix();
      reflectCamera.updateMatrixWorld();
      uniforms.uReflM.value.multiplyMatrices(
        reflectCamera.projectionMatrix,
        reflectCamera.matrixWorldInverse,
      );
      const clipping = renderer.clippingPlanes;
      renderer.clippingPlanes = [clipPlane];
      renderer.setRenderTarget(reflectionTarget);
      renderer.clear();
      renderer.render(scene, reflectCamera);
      renderer.clippingPlanes = clipping;
      renderer.setRenderTarget(null);
      hide.forEach((item, i) => {
        item.visible = previous[i] ?? true;
      });
      uniforms.uCam.value.copy(camera.position);
    },
    dispose: () => {
      geometry.dispose();
      horizonGeometry.dispose();
      material.dispose();
      horizonMaterial.dispose();
      heightMaterial.dispose();
      landTarget.dispose();
      reflectionTarget.dispose();
    },
  };
}

