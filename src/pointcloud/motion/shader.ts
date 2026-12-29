import { AdditiveBlending, ShaderMaterial } from "three";

const VERT = /* glsl */ `
attribute float aSize;
attribute vec3 color;
varying vec3 vColor;

void main() {
  vColor = color;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = aSize;
}
`;

const FRAG = /* glsl */ `
varying vec3 vColor;

void main() {
  gl_FragColor = vec4(vColor, 1.0);
}
`;

/** Hard square additive pixels. Default Points rasterize as squares. */
export function createSquarePixelMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {},
    vertexShader: VERT,
    fragmentShader: FRAG,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
}
