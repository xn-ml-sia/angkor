import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  NormalBlending,
  Points,
  PointsMaterial,
  Vector3,
} from "three";
import type { WindField } from "./windField";

interface DriftParticle {
  position: Vector3;
  velocity: Vector3;
  seed: number;
  life: number;
  maxLife: number;
}

export interface GalleryAtmosphere {
  group: Group;
  origin: Vector3;
  update: (dt: number, wind: WindField, time: number) => void;
  setOrigin: (origin: Vector3) => void;
  dispose: () => void;
}

function makeSpriteTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to create gallery particle sprite");
  }
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.45, "rgba(255,236,200,0.55)");
  gradient.addColorStop(1, "rgba(255,236,200,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function makePoints(
  count: number,
  color: Color,
  size: number,
  opacity: number,
  map: CanvasTexture,
  blending: typeof AdditiveBlending | typeof NormalBlending = AdditiveBlending,
): { points: Points; positions: Float32Array } {
  const positions = new Float32Array(count * 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const material = new PointsMaterial({
    color,
    size,
    map,
    transparent: true,
    opacity,
    depthWrite: false,
    blending,
    sizeAttenuation: true,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return { points, positions };
}

export function createGalleryAtmosphere(origin: Vector3): GalleryAtmosphere {
  const group = new Group();
  group.name = "gallery-atmosphere";
  const worldOrigin = origin.clone();

  const dustCount = 520;
  const smokeCount = 150;
  const sprite = makeSpriteTexture();
  const dust = makePoints(dustCount, new Color(0xffe2b0), 0.055, 0.9, sprite);
  const smoke = makePoints(
    smokeCount,
    new Color(0xe6dccb),
    0.26,
    0.7,
    sprite,
    NormalBlending,
  );
  const dishLocal = new Vector3(1.22, 1.2, -1.575);
  group.add(dust.points, smoke.points);

  const dustParticles: DriftParticle[] = [];
  const smokeParticles: DriftParticle[] = [];

  const resetDust = (particle: DriftParticle, index: number) => {
    const shaft = index % 4;
    particle.position.set(
      1.12 + (shaft % 2) * 0.12 + (Math.random() - 0.5) * 0.28,
      0.85 + Math.random() * 1.7,
      -4.725 + shaft * 3.15 + (Math.random() - 0.5) * 0.55,
    );
    particle.velocity.set(0, 0, 0);
    particle.seed = Math.random() * 20;
    particle.life = Math.random() * 4;
    particle.maxLife = 3.5 + Math.random() * 3;
  };

  const resetSmoke = (particle: DriftParticle) => {
    particle.position.set(
      dishLocal.x + (Math.random() - 0.5) * 0.04,
      dishLocal.y,
      dishLocal.z + (Math.random() - 0.5) * 0.04,
    );
    particle.velocity.set(0, 0.22 + Math.random() * 0.12, 0);
    particle.seed = Math.random() * 12;
    particle.life = 0;
    particle.maxLife = 3.1 + Math.random() * 1.8;
  };

  for (let i = 0; i < dustCount; i += 1) {
    const particle: DriftParticle = {
      position: new Vector3(),
      velocity: new Vector3(),
      seed: 0,
      life: 0,
      maxLife: 1,
    };
    resetDust(particle, i);
    dustParticles.push(particle);
  }
  for (let i = 0; i < smokeCount; i += 1) {
    const particle: DriftParticle = {
      position: new Vector3(),
      velocity: new Vector3(),
      seed: 0,
      life: 0,
      maxLife: 1,
    };
    resetSmoke(particle);
    particle.life = Math.random() * particle.maxLife;
    particle.position.y += particle.life * 0.18;
    smokeParticles.push(particle);
  }

  const write = (particles: DriftParticle[], positions: Float32Array) => {
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i]?.position;
      if (!p) continue;
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
    }
  };

  return {
    group,
    origin: worldOrigin,
    setOrigin: (next) => {
      worldOrigin.copy(next);
      group.position.copy(next);
    },
    update: (dt, wind, time) => {
      group.position.copy(worldOrigin);
      const world = new Vector3();

      for (let i = 0; i < dustParticles.length; i += 1) {
        const particle = dustParticles[i];
        if (!particle) continue;
        particle.life += dt;
        world.copy(worldOrigin).add(particle.position);
        const breeze = wind.sample(world);
        particle.velocity.x += (breeze.x * 0.18 + Math.sin(time * 0.7 + particle.seed) * 0.04) * dt;
        particle.velocity.y += (0.03 + Math.sin(time * 1.1 + particle.seed) * 0.02) * dt;
        particle.velocity.z += (breeze.z * 0.18 + Math.cos(time * 0.6 + particle.seed) * 0.04) * dt;
        particle.velocity.multiplyScalar(0.92);
        particle.position.addScaledVector(particle.velocity, dt * 8);
        particle.position.y += dt * 0.04;
        if (
          particle.life < 0 ||
          particle.life > particle.maxLife ||
          particle.position.y > 3.1 ||
          Math.abs(particle.position.x) > 2.4
        ) {
          resetDust(particle, i);
        }
      }

      for (const particle of smokeParticles) {
        particle.life += dt;
        world.copy(worldOrigin).add(particle.position);
        const breeze = wind.sample(world);
        const rise = 0.28 + particle.life * 0.05;
        particle.velocity.x += breeze.x * 0.48 * dt;
        particle.velocity.z += breeze.z * 0.48 * dt;
        particle.velocity.y += rise * dt;
        particle.velocity.x += Math.sin(time * 1.6 + particle.seed) * 0.05 * dt;
        particle.position.addScaledVector(particle.velocity, dt * 6);
        particle.velocity.multiplyScalar(0.96);
        if (
          particle.life < 0 ||
          particle.life > particle.maxLife ||
          particle.position.y > 3.05 ||
          Math.abs(particle.position.x - dishLocal.x) > 1.4 ||
          Math.abs(particle.position.z - dishLocal.z) > 1.4
        ) {
          resetSmoke(particle);
        }
      }

      write(dustParticles, dust.positions);
      write(smokeParticles, smoke.positions);
      dust.points.geometry.attributes.position.needsUpdate = true;
      smoke.points.geometry.attributes.position.needsUpdate = true;
    },
    dispose: () => {
      dust.points.geometry.dispose();
      smoke.points.geometry.dispose();
      (dust.points.material as PointsMaterial).dispose();
      (smoke.points.material as PointsMaterial).dispose();
      sprite.dispose();
    },
  };
}
