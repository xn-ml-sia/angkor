import {
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { facetGeometry } from "../../kit/geometry";

function mergeFaceted(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error("Unable to merge lantern geometry");
  facetGeometry(merged);
  return merged;
}

/** Chunky paper lantern sized to read across the moat and ponds. */
export function createPaperLanternGeometry(): BufferGeometry {
  const body = new CylinderGeometry(0.72, 0.56, 1.35, 6);
  body.translate(0, 0.78, 0);
  const cap = new CylinderGeometry(0.4, 0.72, 0.26, 6);
  cap.translate(0, 1.58, 0);
  const collar = new CylinderGeometry(0.2, 0.28, 0.12, 6);
  collar.translate(0, 0.06, 0);
  return mergeFaceted([body, cap, collar]);
}

/** Entrance post beside a gopura. */
export function createLampPostGeometry(): BufferGeometry {
  const foot = new CylinderGeometry(0.18, 0.22, 0.16, 6);
  foot.translate(0, 0.08, 0);
  const post = new CylinderGeometry(0.06, 0.08, 3.15, 6);
  post.translate(0, 1.7, 0);
  const arm = new CylinderGeometry(0.04, 0.04, 0.34, 5);
  arm.rotateZ(Math.PI * 0.5);
  arm.translate(0.14, 3.22, 0);
  return mergeFaceted([foot, post, arm]);
}

/** Amber lamp head for entrance posts. */
export function createLampHeadGeometry(): BufferGeometry {
  const roof = new ConeGeometry(0.26, 0.16, 6);
  roof.translate(0.26, 3.42, 0);
  const glass = new CylinderGeometry(0.16, 0.13, 0.34, 6);
  glass.translate(0.26, 3.16, 0);
  const base = new CylinderGeometry(0.17, 0.17, 0.05, 6);
  base.translate(0.26, 2.96, 0);
  return mergeFaceted([roof, glass, base]);
}

/** Short post seated on the naga rail, about 0.8 m to the lamp head. */
export function createRailLampPostGeometry(): BufferGeometry {
  const foot = new CylinderGeometry(0.09, 0.11, 0.08, 6);
  foot.translate(0, 0.04, 0);
  const post = new CylinderGeometry(0.035, 0.045, 0.62, 6);
  post.translate(0, 0.38, 0);
  return mergeFaceted([foot, post]);
}

/** Compact amber head for rail-mounted causeway lamps. */
export function createRailLampHeadGeometry(): BufferGeometry {
  const roof = new ConeGeometry(0.13, 0.09, 6);
  roof.translate(0, 0.86, 0);
  const glass = new CylinderGeometry(0.09, 0.075, 0.18, 6);
  glass.translate(0, 0.72, 0);
  const base = new CylinderGeometry(0.1, 0.1, 0.03, 6);
  base.translate(0, 0.62, 0);
  return mergeFaceted([roof, glass, base]);
}

export function createGlowSpriteGeometry(): BufferGeometry {
  return new PlaneGeometry(1, 1);
}

export function createGlowSpriteTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to paint lantern glow sprite");
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255, 228, 160, 1)");
  gradient.addColorStop(0.28, "rgba(255, 168, 72, 0.62)");
  gradient.addColorStop(0.62, "rgba(255, 122, 42, 0.18)");
  gradient.addColorStop(1, "rgba(255, 110, 30, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
