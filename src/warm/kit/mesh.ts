import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  SphereGeometry,
  Vector2,
  type Material,
  type Object3D,
} from "three";
import { facetGeometry } from "../../kit/geometry";
import { redentedSquare } from "../../kit/prasatTower";
import { clamp, easeOutBack, easeOutCubic, ramp } from "./rng";

export interface GrowBit {
  node: Object3D;
  delay: number;
  restY: number;
  restScale: number;
  mode: "rise" | "pop" | "unfurl";
}

export function paint(
  geometry: BufferGeometry,
  material: Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0,
): Mesh {
  facetGeometry(geometry);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  return mesh;
}

export function box(
  material: Material,
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
): Mesh {
  const mesh = paint(new BoxGeometry(w, h, d), material, x, y + h * 0.5, z, 0, ry, 0);
  return mesh;
}

export function cyl(
  material: Material,
  rTop: number,
  rBot: number,
  h: number,
  sides: number,
  x = 0,
  y = 0,
  z = 0,
): Mesh {
  return paint(new CylinderGeometry(rTop, rBot, h, sides), material, x, y + h * 0.5, z);
}

export function cone(
  material: Material,
  r: number,
  h: number,
  sides: number,
  x = 0,
  y = 0,
  z = 0,
): Mesh {
  return paint(new ConeGeometry(r, h, sides), material, x, y + h * 0.5, z);
}

export function ico(material: Material, r: number, x = 0, y = 0, z = 0): Mesh {
  return paint(new IcosahedronGeometry(r, 0), material, x, y, z);
}

export function dodec(material: Material, r: number, x = 0, y = 0, z = 0): Mesh {
  return paint(new DodecahedronGeometry(r, 0), material, x, y, z);
}

export function ball(material: Material, r: number, x = 0, y = 0, z = 0): Mesh {
  return paint(new SphereGeometry(r, 5, 4), material, x, y, z);
}

export function lathe(
  material: Material,
  points: Array<[number, number]>,
  sides: number,
  x = 0,
  y = 0,
  z = 0,
): Mesh {
  const profile = points.map(([r, py]) => new Vector2(r, py));
  return paint(new LatheGeometry(profile, sides), material, x, y, z);
}

function ringAt(points: Vector2[], y: number): number[] {
  const out: number[] = [];
  for (const point of points) out.push(point.x, y, point.y);
  return out;
}

export function loftRedented(
  rings: Array<{ half: number; y: number; indent?: number }>,
): BufferGeometry {
  const shapes = rings.map((ring) => redentedSquare(ring.half, ring.indent ?? ring.half * 0.3));
  const ringSize = shapes[0]?.length ?? 0;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let r = 0; r < shapes.length; r += 1) {
    const shape = shapes[r];
    const y = rings[r]?.y ?? 0;
    if (!shape) continue;
    positions.push(...ringAt(shape, y));
  }
  for (let r = 0; r < shapes.length - 1; r += 1) {
    for (let i = 0; i < ringSize; i += 1) {
      const a = r * ringSize + i;
      const b = r * ringSize + ((i + 1) % ringSize);
      const c = (r + 1) * ringSize + i;
      const d = (r + 1) * ringSize + ((i + 1) % ringSize);
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  facetGeometry(geometry);
  return geometry;
}

export function capRedented(half: number, y: number, up: boolean): BufferGeometry {
  const points = redentedSquare(half);
  const positions: number[] = [0, y, 0];
  for (const point of points) positions.push(point.x, y, point.y);
  const indices: number[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % points.length);
    if (up) indices.push(0, a, b);
    else indices.push(0, b, a);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  facetGeometry(geometry);
  return geometry;
}

export function irregularPrism(
  sides: number,
  radii: number[],
  y0: number,
  y1: number,
): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = (i / sides) * Math.PI * 2;
    const radius = radii[i] ?? radii[0] ?? 1;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    positions.push(x, y0, z, x, y1, z);
  }
  for (let i = 0; i < sides; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = ((i + 1) % sides) * 2;
    const d = c + 1;
    indices.push(a, b, c, b, d, c);
  }
  const topCenter = positions.length / 3;
  positions.push(0, y1, 0);
  const botCenter = positions.length / 3;
  positions.push(0, y0, 0);
  for (let i = 0; i < sides; i += 1) {
    const a = i * 2 + 1;
    const b = ((i + 1) % sides) * 2 + 1;
    indices.push(topCenter, b, a);
    const c = i * 2;
    const d = ((i + 1) % sides) * 2;
    indices.push(botCenter, c, d);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  facetGeometry(geometry);
  return geometry;
}

export function collectMeshes(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });
  return meshes;
}

export function disposeObject(root: Object3D): void {
  root.traverse((node) => {
    if (node instanceof Mesh) {
      node.geometry.dispose();
    }
  });
  root.removeFromParent();
}

export function applyGrow(bits: GrowBit[], t: number, root: Object3D): void {
  const clamped = clamp(t);
  root.visible = clamped > 0.002;
  for (const bit of bits) {
    const local = ramp(clamped, bit.delay, 1);
    if (bit.mode === "pop") {
      const scale = Math.max(0.0001, easeOutBack(local) * bit.restScale);
      bit.node.scale.setScalar(scale);
      bit.node.position.y = bit.restY;
    } else if (bit.mode === "unfurl") {
      const wide = Math.max(0.0001, easeOutCubic(local) * bit.restScale);
      const tall = Math.max(0.0001, easeOutBack(local) * bit.restScale);
      bit.node.scale.set(wide, tall, wide);
      bit.node.position.y = bit.restY;
    } else {
      const rise = easeOutCubic(local);
      bit.node.scale.setScalar(bit.restScale);
      bit.node.scale.y = Math.max(0.0001, easeOutBack(local) * bit.restScale);
      bit.node.position.y = bit.restY - (1 - rise) * 0.62;
    }
  }
}

export function growBit(
  node: Object3D,
  delay: number,
  mode: GrowBit["mode"] = "rise",
): GrowBit {
  return {
    node,
    delay,
    restY: node.position.y,
    restScale: node.scale.x || 1,
    mode,
  };
}

export function add(group: Group, ...nodes: Object3D[]): void {
  for (const node of nodes) group.add(node);
}
