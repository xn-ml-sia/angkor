import {
  BoxGeometry,
  BufferAttribute,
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

/**
 * Planar UVs in metres so PBR maps keep a stable grain size on boxes,
 * lathes, cylinders, and chamfered pillars.
 */
export function assignMeterUvs(geometry: BufferGeometry): void {
  geometry.computeVertexNormals();
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  if (!position || !normal) return;

  const uvs = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    let u = x;
    let v = y;
    if (ny >= nx && ny >= nz) {
      u = x;
      v = z;
    } else if (nx >= nz) {
      u = z;
      v = y;
    } else {
      u = x;
      v = y;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setAttribute("uv2", new BufferAttribute(uvs.slice(), 2));
}

export function makeBoxMesh(
  width: number,
  height: number,
  depth: number,
  material: Material,
  castShadow = true,
): Mesh {
  const geometry = new BoxGeometry(width, height, depth);
  assignMeterUvs(geometry);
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
  assignMeterUvs(geometry);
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
  assignMeterUvs(geometry);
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
  assignMeterUvs(geometry);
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
  const r = height * 0.052;
  const keys: Array<[number, number]> = [
    [0.0, 1.48],
    [0.028, 1.48],
    [0.046, 1.22],
    [0.072, 1.58],
    [0.098, 1.28],
    [0.128, 1.62],
    [0.158, 1.18],
    [0.195, 0.9],
    [0.235, 0.84],
    [0.275, 1.22],
    [0.305, 0.92],
    [0.345, 0.8],
    [0.39, 1.12],
    [0.435, 1.52],
    [0.48, 1.18],
    [0.525, 0.82],
    [0.575, 0.76],
    [0.62, 1.08],
    [0.66, 1.46],
    [0.7, 1.1],
    [0.745, 0.84],
    [0.79, 0.8],
    [0.83, 1.18],
    [0.865, 1.54],
    [0.9, 1.2],
    [0.932, 0.96],
    [0.962, 1.34],
    [0.986, 1.46],
    [1.0, 1.46],
  ];
  return keys.map(([t, radius]) => new Vector2(Math.max(0.004, r * radius), t * height));
}

export function lotusCollarProfile(radius: number, height: number): Vector2[] {
  return [
    new Vector2(radius * 0.72, 0),
    new Vector2(radius * 1.08, height * 0.18),
    new Vector2(radius * 0.92, height * 0.42),
    new Vector2(radius * 1.16, height * 0.68),
    new Vector2(radius * 0.86, height * 0.88),
    new Vector2(radius * 0.7, height),
  ];
}
