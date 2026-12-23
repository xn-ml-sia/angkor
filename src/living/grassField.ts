import {
  Color,
  DoubleSide,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Vector3,
} from "three";
import type { WindField } from "./windField";

export interface GrassField {
  mesh: InstancedMesh;
  update: (wind: WindField) => void;
  dispose: () => void;
}

export function createGrassField(
  origin: Vector3,
  width = 11.5,
  depth = 8.4,
  count = 32000,
): GrassField {
  const geometry = new PlaneGeometry(0.055, 0.46, 1, 2);
  geometry.translate(0, 0.23, 0);
  geometry.computeVertexNormals();

  const uniforms = {
    uTime: { value: 0 },
    uWind: { value: new Vector3(0.6, 0, 0.2) },
  };

  const material = new MeshStandardMaterial({
    color: new Color("#7ea043"),
    roughness: 0.86,
    metalness: 0,
    flatShading: true,
    side: DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWind = uniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        uniform vec3 uWind;`,
      )
      .replace(
        "#include <project_vertex>",
        `vec4 grassWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          grassWorld = instanceMatrix * grassWorld;
        #endif
        grassWorld = modelMatrix * grassWorld;
        float tip = clamp(position.y / 0.46, 0.0, 1.0);
        float bend = tip * tip;
        vec3 wind = uWind;
        wind.x += sin(uTime * 1.7 + grassWorld.z * 0.65) * 0.16;
        wind.z += cos(uTime * 1.4 + grassWorld.x * 0.55) * 0.16;
        grassWorld.xyz += wind * bend * 0.62;
        grassWorld.x += sin(uTime * 3.6 + grassWorld.x * 1.8) * 0.05 * tip;
        vec4 mvPosition = viewMatrix * grassWorld;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  material.customProgramCacheKey = () => "living-grass-wind";

  const mesh = new InstancedMesh(geometry, material, count);
  mesh.name = "living-grass";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const dummy = new Object3D();
  const color = new Color();
  for (let i = 0; i < count; i += 1) {
    const x = (hash(i, 1) - 0.5) * width;
    const z = (hash(i, 2) - 0.5) * depth;
    const height = 0.78 + hash(i, 3) * 0.85;
    dummy.position.set(origin.x + x, origin.y, origin.z + z);
    dummy.rotation.set(0, hash(i, 4) * Math.PI, (hash(i, 5) - 0.5) * 0.22);
    dummy.scale.set(0.8 + hash(i, 6) * 0.7, height, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.24 + hash(i, 7) * 0.05, 0.45, 0.28 + hash(i, 8) * 0.16);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const windSample = new Vector3();
  const worldOrigin = origin.clone();

  return {
    mesh,
    update: (wind) => {
      uniforms.uTime.value = wind.time;
      mesh.getWorldPosition(worldOrigin);
      wind.sample(worldOrigin, windSample);
      uniforms.uWind.value.copy(windSample);
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

function hash(index: number, salt: number): number {
  const n = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
