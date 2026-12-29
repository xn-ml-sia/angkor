import {
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  Vector4,
} from "three";
import type { WatHost, WatModule } from "../host";
import { bakeWaterMask } from "./mask";
import { WATER_OVERLAY_FRAG, WATER_OVERLAY_VERT } from "./shaders";

const MAX_RIPPLES = 12;

export interface WaterModule extends WatModule {
  ripple(x: number, z: number, strength: number): void;
}

interface LiveRipple {
  x: number;
  z: number;
  start: number;
  strength: number;
}

const GRID: Record<WatHost["quality"], number> = {
  high: 160,
  balanced: 112,
  lite: 64,
};

function overlaySize(host: WatHost): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} | null {
  if (host.waterAreas.length === 0) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const area of host.waterAreas) {
    minX = Math.min(minX, area.minX, area.maxX);
    maxX = Math.max(maxX, area.minX, area.maxX);
    minZ = Math.min(minZ, area.minZ, area.maxZ);
    maxZ = Math.max(maxZ, area.minZ, area.maxZ);
  }
  if (!Number.isFinite(minX) || maxX - minX < 1 || maxZ - minZ < 1) return null;
  return { minX, maxX, minZ, maxZ };
}

export function createWater(host: WatHost): WaterModule {
  const group = new Group();
  group.name = "warmwat-water";
  host.scene.add(group);

  const mask = bakeWaterMask(host);
  const bounds = overlaySize(host);
  const ripples: LiveRipple[] = [];
  const rippleUniforms = Array.from({ length: MAX_RIPPLES }, () => new Vector4());
  let mesh: Mesh | null = null;
  let material: ShaderMaterial | null = null;
  let geometry: PlaneGeometry | null = null;
  let clock = 0;

  if (mask && bounds) {
    const width = bounds.maxX - bounds.minX;
    const depth = bounds.maxZ - bounds.minZ;
    const segments = GRID[host.quality];
    geometry = new PlaneGeometry(width, depth, segments, segments);
    geometry.rotateX(-Math.PI / 2);

    material = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uStorm: { value: 0 },
        uRain: { value: 0 },
        uNight: { value: 0 },
        uDawn: { value: 0 },
        uGold: { value: 0 },
        uFlash: { value: 0 },
        uRainbow: { value: 0 },
        uCamPos: { value: new Vector3() },
        uSunDir: { value: new Vector3(-0.42, 0.78, 0.18).normalize() },
        uMask: { value: mask.texture },
        uMaskBounds: {
          value: new Vector4(mask.minX, mask.minZ, mask.sizeX, mask.sizeZ),
        },
        uRipples: { value: rippleUniforms },
        uRippleCount: { value: 0 },
      },
      vertexShader: WATER_OVERLAY_VERT,
      fragmentShader: WATER_OVERLAY_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    mesh = new Mesh(geometry, material);
    mesh.name = "warmwat-water-overlay";
    mesh.position.set(
      (bounds.minX + bounds.maxX) * 0.5,
      host.waterY + 0.04,
      (bounds.minZ + bounds.maxZ) * 0.5,
    );
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  const writeRipples = () => {
    if (!material) return;
    const live = ripples.filter((ripple) => clock - ripple.start < 3.2);
    ripples.length = 0;
    ripples.push(...live);
    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      const ripple = ripples[i];
      if (ripple) {
        rippleUniforms[i]!.set(ripple.x, ripple.z, ripple.start, ripple.strength);
      } else {
        rippleUniforms[i]!.set(0, 0, -999, 0);
      }
    }
    material.uniforms.uRippleCount.value = Math.min(ripples.length, MAX_RIPPLES);
  };

  return {
    ripple: (x, z, strength) => {
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(strength)) {
        return;
      }
      if (strength <= 0) return;
      if (!host.isWater(x, z)) return;
      ripples.push({
        x,
        z,
        start: clock,
        strength: Math.min(strength, 2),
      });
      if (ripples.length > MAX_RIPPLES) ripples.shift();
      if (strength >= 0.55) host.sound("splash");
      writeRipples();
    },
    update: (time, dt) => {
      clock = time;
      void dt;
      if (!material || !mesh) return;
      mesh.position.y = host.waterY + 0.04;
      material.uniforms.uTime.value = time;
      material.uniforms.uStorm.value = host.mood.storm;
      material.uniforms.uRain.value = host.mood.rain;
      material.uniforms.uNight.value = host.mood.night;
      material.uniforms.uDawn.value = host.mood.dawn;
      material.uniforms.uGold.value = host.mood.gold;
      material.uniforms.uFlash.value = host.mood.flash;
      material.uniforms.uRainbow.value = host.mood.rainbow;
      material.uniforms.uCamPos.value.copy(host.camera.position);
      writeRipples();
    },
    dispose: () => {
      host.scene.remove(group);
      geometry?.dispose();
      material?.dispose();
      mask?.dispose();
    },
  };
}
