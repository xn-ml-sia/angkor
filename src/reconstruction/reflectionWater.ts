import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  ShapeGeometry,
  Vector3,
} from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { landmarkScenePosition, moatSceneBounds } from "../geo/coordinates";
import {
  NORTH_REFLECTION_POND,
  SITE_OUTLINE,
  SOUTH_REFLECTION_POND,
} from "../geo/footprints";
import { ringToScene, shapeFromRing } from "./footprintGeometry";

const WATER_SHADER = {
  name: "AngkorWaterShader",
  uniforms: {
    color: { value: new Color(0x4a6d6a) },
    skyColor: { value: new Color(0xf0b15e) },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    time: { value: 0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform vec3 skyColor;
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec4 vUv;
    varying vec3 vWorld;

    void main() {
      float waveA = sin(vWorld.x * 0.11 + time * 1.15);
      float waveB = cos(vWorld.z * 0.097 + time * 0.92);
      float waveC = sin((vWorld.x + vWorld.z) * 0.053 + time * 0.55);
      vec4 uv = vUv;
      uv.x += (waveA + waveC) * 0.01 * uv.w;
      uv.y += (waveB - waveC) * 0.008 * uv.w;
      vec4 reflection = texture2DProj(tDiffuse, uv);
      float shimmer = 0.05 * (waveA * 0.5 + 0.5) + 0.035 * (waveB * 0.5 + 0.5);
      vec3 mirrored = mix(reflection.rgb, skyColor, 0.06);
      vec3 water = mix(color, mirrored, 0.78) + shimmer * vec3(0.07, 0.09, 0.08);
      gl_FragColor = vec4(water, 0.96);
    }
  `,
};

export interface ReflectionWater {
  group: Group;
  pondCenters: Vector3[];
  moatCenter: Vector3;
  update: (time: number) => void;
  setAtmosphere: (waterColor: number, skyColor: number) => void;
  setVisible: (visible: boolean) => void;
  setHeadlessQuality: () => void;
  setPreviewQuality: () => void;
  reflectors: Reflector[];
  dispose: () => void;
}

function pondReflector(ring: typeof NORTH_REFLECTION_POND.outer): Reflector {
  // Keep ShapeGeometry in XY so Reflector's local +Z normal matches the mesh.
  const geometry = new ShapeGeometry(shapeFromRing(ringToScene(ring)));
  const reflector = new Reflector(geometry, {
    clipBias: 0.003,
    textureWidth: 1024,
    textureHeight: 1024,
    color: 0x7f9a90,
    shader: WATER_SHADER,
    multisample: 0,
  });
  reflector.rotation.x = -Math.PI / 2;
  const material = reflector.material as ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;
  material.side = DoubleSide;
  reflector.renderOrder = 2;
  return reflector;
}

export function createReflectionWater(): ReflectionWater {
  const group = new Group();
  group.name = "reflection-water";

  const north = pondReflector(NORTH_REFLECTION_POND.outer);
  const south = pondReflector(SOUTH_REFLECTION_POND.outer);
  north.name = "north-reflection-pond";
  south.name = "south-reflection-pond";
  group.add(north, south);

  const moat = moatSceneBounds();
  const island = shapeFromRing(ringToScene(SITE_OUTLINE.outer));
  const moatShape = shapeFromRing([
    new Vector3(moat.min.x, 0, moat.min.z),
    new Vector3(moat.max.x, 0, moat.min.z),
    new Vector3(moat.max.x, 0, moat.max.z),
    new Vector3(moat.min.x, 0, moat.max.z),
  ]);
  moatShape.holes.push(island);
  const moatGeometry = new ShapeGeometry(moatShape);
  moatGeometry.rotateX(-Math.PI / 2);

  const westernMoat = new Reflector(
    new PlaneGeometry(210, 250),
    {
      clipBias: 0.003,
      textureWidth: 768,
      textureHeight: 768,
      color: 0x6d8b84,
      shader: WATER_SHADER,
      multisample: 0,
    },
  );
  westernMoat.rotation.x = -Math.PI / 2;
  const causeway = landmarkScenePosition("westernCauseway");
  westernMoat.position.set(causeway.x, 0, causeway.z);
  westernMoat.name = "western-moat-reflection";
  westernMoat.renderOrder = 2;
  const westernMoatMaterial = westernMoat.material as ShaderMaterial;
  westernMoatMaterial.transparent = true;
  westernMoatMaterial.depthWrite = false;

  const moatFill = new Mesh(
    moatGeometry,
    new ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        color: { value: new Color(0x4f7d78) },
        skyColor: { value: new Color(0xf0b15e) },
      },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float time;
        uniform vec3 color;
        uniform vec3 skyColor;
        varying vec3 vWorld;
        void main() {
          float wave = sin(vWorld.x * 0.03 + time * 0.8) * 0.5 + cos(vWorld.z * 0.027 + time * 0.6) * 0.5;
          vec3 shaded = mix(color, skyColor, 0.1) + wave * 0.04;
          gl_FragColor = vec4(shaded, 0.9);
        }
      `,
    }),
  );
  moatFill.name = "moat-water";
  moatFill.renderOrder = 1;
  group.add(moatFill, westernMoat);

  const pondCenters = [
    ringToScene(NORTH_REFLECTION_POND.outer),
    ringToScene(SOUTH_REFLECTION_POND.outer),
  ].map((points) => {
    const center = new Vector3();
    for (const point of points) center.add(point);
    return center.multiplyScalar(1 / points.length);
  });

  const reflectors = [north, south, westernMoat];

  return {
    group,
    pondCenters,
    moatCenter: new Vector3(moat.center.x + 520, 0, 0),
    update: (time) => {
      for (const reflector of reflectors) {
        const material = reflector.material as ShaderMaterial;
        if (material.uniforms?.time) {
          material.uniforms.time.value = time;
        }
      }
      const fill = moatFill.material as ShaderMaterial;
      fill.uniforms.time.value = time;
    },
    setAtmosphere: (waterColor, skyColor) => {
      for (const reflector of reflectors) {
        const material = reflector.material as ShaderMaterial;
        material.uniforms.color?.value.set(waterColor);
        material.uniforms.skyColor?.value.set(skyColor);
      }
      const fill = moatFill.material as ShaderMaterial;
      fill.uniforms.color.value.set(waterColor);
      fill.uniforms.skyColor.value.set(skyColor);
    },
    setVisible: (visible) => {
      group.visible = visible;
    },
    setHeadlessQuality: () => {
      south.visible = false;
    },
    setPreviewQuality: () => {
      south.visible = false;
      north.visible = false;
      westernMoat.visible = false;
    },
    reflectors,
    dispose: () => {
      for (const reflector of reflectors) {
        reflector.geometry.dispose();
        reflector.dispose();
      }
      moatGeometry.dispose();
      (moatFill.material as ShaderMaterial).dispose();
    },
  };
}
