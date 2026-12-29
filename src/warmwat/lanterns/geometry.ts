import {
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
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

/** Chunky paper lantern: warm body, slightly brighter cap, wood collar. */
export function createPaperLanternGeometry(): BufferGeometry {
  const body = new CylinderGeometry(0.38, 0.3, 0.72, 6);
  body.translate(0, 0.42, 0);
  const cap = new CylinderGeometry(0.22, 0.38, 0.14, 6);
  cap.translate(0, 0.85, 0);
  const collar = new CylinderGeometry(0.12, 0.16, 0.08, 6);
  collar.translate(0, 0.04, 0);
  return mergeFaceted([body, cap, collar]);
}

/** Causeway / entrance post with a small laterite foot. */
export function createLampPostGeometry(): BufferGeometry {
  const foot = new CylinderGeometry(0.16, 0.2, 0.18, 6);
  foot.translate(0, 0.09, 0);
  const post = new CylinderGeometry(0.055, 0.07, 2.35, 6);
  post.translate(0, 1.3, 0);
  const arm = new CylinderGeometry(0.035, 0.035, 0.28, 5);
  arm.rotateZ(Math.PI * 0.5);
  arm.translate(0.12, 2.42, 0);
  return mergeFaceted([foot, post, arm]);
}

/** Amber lamp head with a simple roof, hung from the post. */
export function createLampHeadGeometry(): BufferGeometry {
  const roof = new ConeGeometry(0.22, 0.14, 6);
  roof.translate(0.22, 2.58, 0);
  const glass = new CylinderGeometry(0.13, 0.11, 0.28, 6);
  glass.translate(0.22, 2.36, 0);
  const base = new CylinderGeometry(0.14, 0.14, 0.04, 6);
  base.translate(0.22, 2.2, 0);
  return mergeFaceted([roof, glass, base]);
}

export function createGlowGeometry(): BufferGeometry {
  const glow = new IcosahedronGeometry(0.48, 0);
  facetGeometry(glow);
  return glow;
}
