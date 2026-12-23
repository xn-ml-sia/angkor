import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { facetGeometry } from "../kit/geometry";
import type { TempleArchetype } from "../data/angkorTemples";

export interface ArchetypeMeshes {
  stone: BufferGeometry;
  roof: BufferGeometry;
  accent: BufferGeometry;
}

function paintY(geometry: BufferGeometry, y: number): BufferGeometry {
  geometry.translate(0, y, 0);
  return geometry;
}

function tower(base: number, height: number, x = 0, z = 0): BufferGeometry {
  const body = new CylinderGeometry(base * 0.52, base * 0.62, height * 0.62, 5);
  paintY(body, height * 0.31);
  const mid = new CylinderGeometry(base * 0.34, base * 0.46, height * 0.22, 5);
  paintY(mid, height * 0.73);
  const tip = new ConeGeometry(base * 0.3, height * 0.28, 5);
  paintY(tip, height * 0.92);
  const merged = merge([body, mid, tip]);
  merged.translate(x, 0, z);
  return merged;
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const prepared = parts.map((part) => {
    const next = part.index ? part.toNonIndexed() : part;
    if (next !== part) part.dispose();
    if (!next.getAttribute("uv")) {
      const count = next.getAttribute("position")?.count ?? 0;
      next.setAttribute("uv", new Float32BufferAttribute(count * 2, 2));
    }
    if (!next.getAttribute("normal")) next.computeVertexNormals();
    return next;
  });
  const merged = mergeGeometries(prepared, false);
  for (const part of prepared) part.dispose();
  if (!merged) throw new Error("Unable to merge archetype geometry");
  facetGeometry(merged);
  return merged;
}

function steppedPyramid(base: number, height: number, tiers = 4): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < tiers; i += 1) {
    const t = i / tiers;
    const size = base * (1 - t * 0.62);
    const h = height / tiers;
    const box = new BoxGeometry(size, h, size);
    paintY(box, h * (i + 0.5));
    parts.push(box);
  }
  parts.push(tower(base * 0.22, height * 0.42, 0, 0));
  const last = parts[parts.length - 1];
  last?.translate(0, height, 0);
  return merge(parts);
}

function wallRing(width: number, depth: number, height: number, thickness: number): BufferGeometry {
  const parts = [
    paintY(new BoxGeometry(width, height, thickness), height * 0.5).translate(0, 0, depth * 0.5),
    paintY(new BoxGeometry(width, height, thickness), height * 0.5).translate(0, 0, -depth * 0.5),
    paintY(new BoxGeometry(thickness, height, depth), height * 0.5).translate(width * 0.5, 0, 0),
    paintY(new BoxGeometry(thickness, height, depth), height * 0.5).translate(-width * 0.5, 0, 0),
  ];
  return merge(parts);
}

function emptyAccent(): BufferGeometry {
  const geo = new BoxGeometry(0.01, 0.01, 0.01);
  facetGeometry(geo);
  return geo;
}

export function createArchetypeMeshes(kind: TempleArchetype): ArchetypeMeshes {
  if (kind === "bayon") {
    const stone = merge([
      paintY(new BoxGeometry(78, 8, 78), 4),
      paintY(new BoxGeometry(52, 8, 52), 12),
      tower(16, 28, 0, 0).translate(0, 16, 0),
      tower(10, 18, 18, 18).translate(0, 16, 0),
      tower(10, 18, -18, 18).translate(0, 16, 0),
      tower(10, 18, 18, -18).translate(0, 16, 0),
      tower(10, 18, -18, -18).translate(0, 16, 0),
      tower(9, 16, 0, 24).translate(0, 16, 0),
      tower(9, 16, 0, -24).translate(0, 16, 0),
      tower(9, 16, 24, 0).translate(0, 16, 0),
      tower(9, 16, -24, 0).translate(0, 16, 0),
    ]);
    const roof = merge([
      paintY(new ConeGeometry(7, 8, 4), 46).rotateY(Math.PI * 0.25),
    ]);
    const accent = merge([
      paintY(new BoxGeometry(4.2, 4.2, 1.2), 38),
    ]);
    return { stone, roof, accent };
  }

  if (kind === "stepped-pyramid" || kind === "hill-temple") {
    const stone = steppedPyramid(kind === "hill-temple" ? 42 : 56, kind === "hill-temple" ? 18 : 24, 5);
    const roof = merge([tower(8, 12).translate(0, kind === "hill-temple" ? 18 : 24, 0)]);
    return { stone, roof, accent: emptyAccent() };
  }

  if (kind === "walled-monastery") {
    const stone = merge([
      wallRing(118, 96, 6.5, 3.2),
      paintY(new BoxGeometry(28, 5, 28), 2.5),
      tower(9, 16, 0, 0).translate(0, 5, 0),
      tower(6, 11, 16, 0).translate(0, 5, 0),
      tower(6, 11, -16, 0).translate(0, 5, 0),
    ]);
    const roof = merge([
      paintY(new BoxGeometry(18, 2.2, 8), 4).translate(0, 0, 48),
    ]);
    const accent = merge([
      paintY(new CylinderGeometry(1.1, 1.6, 14, 5), 7).translate(22, 0, 18),
      paintY(new CylinderGeometry(1.0, 1.5, 16, 5), 8).translate(-20, 0, -14),
    ]);
    return { stone, roof, accent };
  }

  if (kind === "water-island") {
    const stone = merge([
      paintY(new CylinderGeometry(16, 18, 2.4, 6), 1.2),
      tower(8, 14).translate(0, 2.4, 0),
    ]);
    const roof = merge([
      paintY(new CylinderGeometry(28, 28, 0.4, 6), 0.15),
    ]);
    return { stone, roof, accent: emptyAccent() };
  }

  if (kind === "prasat-triple") {
    const stone = merge([
      paintY(new BoxGeometry(28, 2.2, 12), 1.1),
      tower(6.5, 13, -8, 0).translate(0, 2.2, 0),
      tower(7.4, 16, 0, 0).translate(0, 2.2, 0),
      tower(6.5, 13, 8, 0).translate(0, 2.2, 0),
    ]);
    return { stone, roof: emptyAccent(), accent: emptyAccent() };
  }

  if (kind === "prasat-row") {
    const parts: BufferGeometry[] = [paintY(new BoxGeometry(10, 1.6, 86), 0.8)];
    for (let i = 0; i < 6; i += 1) {
      parts.push(tower(5.2, 11, 0, -35 + i * 14).translate(0, 1.6, 0));
    }
    return { stone: merge(parts), roof: emptyAccent(), accent: emptyAccent() };
  }

  if (kind === "city-gate") {
    const stone = merge([
      paintY(new BoxGeometry(18, 16, 10), 8),
      tower(9, 14).translate(0, 16, 0),
      paintY(new BoxGeometry(22, 8, 4), 4).translate(0, 0, 8),
      paintY(new BoxGeometry(22, 8, 4), 4).translate(0, 0, -8),
    ]);
    const accent = merge([paintY(new BoxGeometry(3.4, 3.4, 1.1), 24)]);
    return { stone, roof: emptyAccent(), accent };
  }

  if (kind === "terrace") {
    const stone = merge([
      paintY(new BoxGeometry(18, 6, 92), 3),
      paintY(new BoxGeometry(8, 2.2, 92), 7.1),
    ]);
    return { stone, roof: emptyAccent(), accent: emptyAccent() };
  }

  if (kind === "palace") {
    const stone = merge([
      wallRing(86, 64, 5, 2.6),
      steppedPyramid(28, 14, 4),
    ]);
    return { stone, roof: emptyAccent(), accent: emptyAccent() };
  }

  if (kind === "bridge") {
    const stone = merge([
      paintY(new BoxGeometry(8, 2.4, 42), 2.2),
      paintY(new BoxGeometry(1.2, 3.2, 42), 4.2).translate(3.6, 0, 0),
      paintY(new BoxGeometry(1.2, 3.2, 42), 4.2).translate(-3.6, 0, 0),
    ]);
    return { stone, roof: emptyAccent(), accent: emptyAccent() };
  }

  if (kind === "city-walls" || kind === "angkor-wat") {
    return { stone: emptyAccent(), roof: emptyAccent(), accent: emptyAccent() };
  }

  const stone = merge([
    paintY(new BoxGeometry(12, 2, 12), 1),
    tower(6.4, 12).translate(0, 2, 0),
  ]);
  return { stone, roof: emptyAccent(), accent: emptyAccent() };
}

export function archetypeVisitHeight(kind: TempleArchetype): number {
  if (kind === "bayon" || kind === "angkor-wat") return 42;
  if (kind === "stepped-pyramid" || kind === "hill-temple") return 28;
  if (kind === "walled-monastery" || kind === "city-walls") return 22;
  if (kind === "city-gate") return 18;
  return 12;
}

export function archetypeVisitDistance(kind: TempleArchetype): number {
  if (kind === "angkor-wat") return 420;
  if (kind === "city-walls") return 980;
  if (kind === "walled-monastery") return 180;
  if (kind === "bayon") return 680;
  if (kind === "stepped-pyramid" || kind === "hill-temple") return 140;
  return 72;
}
