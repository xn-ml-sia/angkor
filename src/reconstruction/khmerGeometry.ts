import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Mesh,
  Shape,
  Vector2,
  type Material,
} from "three";

export function ensureAoUv(geometry: BufferGeometry): void {
  const uv = geometry.getAttribute("uv");
  if (uv && !geometry.getAttribute("uv2")) {
    geometry.setAttribute("uv2", uv);
  }
}

export function scaleBoxUvs(
  geometry: BoxGeometry,
  width: number,
  height: number,
  depth: number,
  metersPerTile = 3.4,
): void {
  const uv = geometry.getAttribute("uv");
  if (!uv) return;
  const faces: Array<[number, number]> = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  for (let face = 0; face < 6; face += 1) {
    const [su, sv] = faces[face] ?? [1, 1];
    for (let i = 0; i < 4; i += 1) {
      const index = face * 4 + i;
      uv.setXY(
        index,
        uv.getX(index) * (su / metersPerTile),
        uv.getY(index) * (sv / metersPerTile),
      );
    }
  }
  uv.needsUpdate = true;
}

export function makeBoxMesh(
  width: number,
  height: number,
  depth: number,
  material: Material,
  castShadow = true,
): Mesh {
  const geometry = new BoxGeometry(width, height, depth);
  scaleBoxUvs(geometry, width, height, depth);
  ensureAoUv(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

export function makeLatheMesh(
  points: Vector2[],
  material: Material,
  segments = 28,
): Mesh {
  const geometry = new LatheGeometry(points, segments);
  ensureAoUv(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function makeCylinderMesh(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: Material,
  segments = 16,
): Mesh {
  const geometry = new CylinderGeometry(
    radiusTop,
    radiusBottom,
    height,
    segments,
  );
  ensureAoUv(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function chamferedSquareShape(half: number, chamfer: number): Shape {
  const h = half;
  const c = Math.min(chamfer, half * 0.45);
  const shape = new Shape();
  shape.moveTo(h, h - c);
  shape.lineTo(h - c, h);
  shape.lineTo(-(h - c), h);
  shape.lineTo(-h, h - c);
  shape.lineTo(-h, -(h - c));
  shape.lineTo(-(h - c), -h);
  shape.lineTo(h - c, -h);
  shape.lineTo(h, -(h - c));
  shape.closePath();
  return shape;
}

export function makeChamferedPillar(
  half: number,
  height: number,
  chamfer: number,
  material: Material,
): Mesh {
  const geometry = new ExtrudeGeometry(chamferedSquareShape(half, chamfer), {
    depth: height,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, height * 0.5, 0);
  ensureAoUv(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Turned Khmer baluster profile: lotus rings, bulbous collars, and beaded
 * astragals. `height` is the finished stone height in metres.
 */
export function khmerBalusterProfile(height: number): Vector2[] {
  const r = height * 0.048;
  const keys: Array<[number, number]> = [
    [0.0, 1.42],
    [0.035, 1.42],
    [0.05, 1.18],
    [0.08, 1.52],
    [0.115, 1.22],
    [0.15, 0.92],
    [0.2, 0.86],
    [0.245, 1.18],
    [0.275, 0.9],
    [0.33, 0.82],
    [0.38, 1.08],
    [0.43, 1.46],
    [0.48, 1.12],
    [0.54, 0.8],
    [0.6, 0.78],
    [0.65, 1.14],
    [0.69, 0.88],
    [0.75, 0.84],
    [0.8, 1.22],
    [0.845, 1.5],
    [0.885, 1.16],
    [0.92, 0.94],
    [0.955, 1.28],
    [0.985, 1.4],
    [1.0, 1.4],
  ];
  return keys.map(([t, radius]) => new Vector2(Math.max(0.004, r * radius), t * height));
}
