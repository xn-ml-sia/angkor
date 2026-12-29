import {
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  SphereGeometry,
} from "three";
import { landmarkScenePosition } from "../geo/coordinates";
import { facetGeometry } from "../kit/geometry";
import type { QualityTier } from "../render/quality";

const LIGHT_COUNTS: Record<QualityTier, number> = {
  high: 8,
  balanced: 5,
  lite: 3,
};

export interface LanternRig {
  group: Group;
  setQuality: (tier: QualityTier) => void;
  setHeights: (groundY: number) => void;
  setGlow: (lamps: number, flash: number) => void;
  dispose: () => void;
}

interface LanternSpot {
  x: number;
  z: number;
  lift: number;
}

function lanternSpots(): LanternSpot[] {
  const sanctuary = landmarkScenePosition("centralSanctuary");
  const westGate = landmarkScenePosition("westGate");
  const causeway = landmarkScenePosition("westernCauseway");
  return [
    { x: sanctuary.x + 18, z: sanctuary.z + 16, lift: 6.4 },
    { x: sanctuary.x - 18, z: sanctuary.z + 16, lift: 6.4 },
    { x: sanctuary.x + 18, z: sanctuary.z - 16, lift: 6.4 },
    { x: sanctuary.x - 18, z: sanctuary.z - 16, lift: 6.4 },
    { x: westGate.x + 8, z: westGate.z + 7, lift: 4.8 },
    { x: westGate.x + 8, z: westGate.z - 7, lift: 4.8 },
    { x: causeway.x, z: causeway.z + 8, lift: 4.2 },
    { x: causeway.x, z: causeway.z - 8, lift: 4.2 },
    { x: sanctuary.x + 62, z: sanctuary.z + 4, lift: 3.6 },
    { x: sanctuary.x - 62, z: sanctuary.z - 4, lift: 3.6 },
  ];
}

export function createLanternRig(): LanternRig {
  const group = new Group();
  group.name = "weather-lanterns";
  group.visible = false;

  const bodyGeo = new CylinderGeometry(0.62, 0.74, 1.35, 6);
  facetGeometry(bodyGeo);
  const capGeo = new SphereGeometry(0.32, 6, 4);
  facetGeometry(capGeo);
  const bodyMat = new MeshStandardMaterial({
    color: 0x6a3a22,
    roughness: 0.72,
    metalness: 0.04,
    flatShading: true,
    emissive: new Color(0x000000),
  });
  const glowMat = new MeshStandardMaterial({
    color: 0xffc27a,
    roughness: 0.4,
    metalness: 0,
    flatShading: true,
    emissive: new Color(0xffb15a),
    emissiveIntensity: 0,
  });

  const spots = lanternSpots();
  const lights: PointLight[] = [];
  let groundY = 0;
  let quality: QualityTier = "high";

  for (const spot of spots) {
    const lantern = new Group();
    const body = new Mesh(bodyGeo, glowMat);
    const cap = new Mesh(capGeo, bodyMat);
    cap.position.y = 0.78;
    lantern.add(body, cap);
    lantern.position.set(spot.x, spot.lift, spot.z);
    lantern.userData.lift = spot.lift;
    group.add(lantern);
  }

  const applyLights = () => {
    const want = LIGHT_COUNTS[quality];
    while (lights.length < want) {
      const light = new PointLight(0xffb15a, 0, 240, 1.15);
      group.add(light);
      lights.push(light);
    }
    lights.forEach((light, index) => {
      const spot = spots[index];
      light.visible = index < want && Boolean(spot);
      if (spot) light.position.set(spot.x, groundY + spot.lift, spot.z);
    });
  };
  applyLights();

  return {
    group,
    setQuality: (tier) => {
      quality = tier;
      applyLights();
    },
    setHeights: (nextGround) => {
      groundY = nextGround;
      group.children.forEach((child, index) => {
        const spot = spots[index];
        if (!spot || child instanceof PointLight) return;
        child.position.y = groundY + spot.lift;
      });
      applyLights();
    },
    setGlow: (lamps, flash) => {
      const glow = Math.max(0, lamps);
      group.visible = glow > 0.02;
      glowMat.emissiveIntensity = glow * 3.4 + flash * 0.4;
      glowMat.color.setRGB(1, 0.76 + flash * 0.1, 0.42);
      lights.forEach((light, index) => {
        if (index >= LIGHT_COUNTS[quality]) {
          light.intensity = 0;
          return;
        }
        light.intensity = glow * (quality === "lite" ? 42 : 68) + flash * 40;
      });
    },
    dispose: () => {
      bodyGeo.dispose();
      capGeo.dispose();
      bodyMat.dispose();
      glowMat.dispose();
    },
  };
}
