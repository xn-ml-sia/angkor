import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshPhysicalMaterial,
  Vector3,
} from "three";
import type { WindField } from "./windField";

export interface ClothOptions {
  width: number;
  height: number;
  cols: number;
  rows: number;
  color: string;
  origin: Vector3;
  yaw?: number;
  worldOffset?: Vector3;
}

interface Particle {
  position: Vector3;
  previous: Vector3;
  pinned: boolean;
}

export interface LivingCloth {
  mesh: Mesh;
  update: (dt: number, wind: WindField) => void;
  reset: () => void;
  beginPull: (worldPoint: Vector3) => boolean;
  dragPull: (worldPoint: Vector3) => void;
  endPull: () => void;
  dispose: () => void;
}

export function createCloth(options: ClothOptions): LivingCloth {
  const { width, height, cols, rows, color, origin } = options;
  const yaw = options.yaw ?? 0;
  const worldOffset = options.worldOffset ?? new Vector3();
  const particles: Particle[] = [];
  const restPositions: Vector3[] = [];
  const restX = width / (cols - 1);
  const restY = height / (rows - 1);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const localX = -width / 2 + col * restX;
      const localY = -row * restY;
      const position = new Vector3(
        origin.x + localX * cos,
        origin.y + localY,
        origin.z + localX * sin,
      );
      particles.push({
        position,
        previous: position.clone(),
        pinned: row === 0 && (col === 0 || col === cols - 1 || col % 3 === 0),
      });
      restPositions.push(position.clone());
    }
  }

  const geometry = new BufferGeometry();
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const i = row * cols + col;
      uvs[i * 2] = col / (cols - 1);
      uvs[i * 2 + 1] = 1 - row / (rows - 1);
      if (row < rows - 1 && col < cols - 1) {
        const a = i;
        const b = i + 1;
        const c = i + cols;
        const d = i + cols + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  writePositions(particles, positions);
  geometry.computeVertexNormals();

  const material = new MeshPhysicalMaterial({
    color: new Color(color),
    roughness: 0.68,
    metalness: 0,
    sheen: 0.7,
    sheenColor: new Color("#ffe7bf"),
    sheenRoughness: 0.4,
    transmission: 0.22,
    thickness: 0.4,
    transparent: true,
    opacity: 0.96,
    side: DoubleSide,
    shadowSide: DoubleSide,
  });

  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  let grabbed: Particle | null = null;
  const grabTarget = new Vector3();
  const windSample = new Vector3();
  const scratch = new Vector3();
  const worldPos = new Vector3();

  const satisfy = (a: Particle, b: Particle, rest: number) => {
    scratch.copy(b.position).sub(a.position);
    const dist = scratch.length() || 0.0001;
    const diff = (dist - rest) / dist;
    if (!a.pinned && !b.pinned) {
      a.position.addScaledVector(scratch, diff * 0.5);
      b.position.addScaledVector(scratch, -diff * 0.5);
    } else if (!a.pinned) {
      a.position.addScaledVector(scratch, diff);
    } else if (!b.pinned) {
      b.position.addScaledVector(scratch, -diff);
    }
  };

  return {
    mesh,
    reset: () => {
      grabbed = null;
      for (let i = 0; i < particles.length; i += 1) {
        const rest = restPositions[i];
        const particle = particles[i];
        if (!rest || !particle) continue;
        particle.position.copy(rest);
        particle.previous.copy(rest);
      }
      writePositions(particles, positions);
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
    update: (dt, wind) => {
      const step = Math.min(dt, 0.033);
      const stepSq = step * step;

      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const particle = particles[row * cols + col];
          if (particle.pinned) continue;

          worldPos.copy(particle.position).add(worldOffset);
          wind.sample(worldPos, windSample);

          scratch.copy(particle.position).sub(particle.previous);
          particle.previous.copy(particle.position);

          // Freer lower tips keep more inertia, so they lag when the wind reverses.
          const tip = row / (rows - 1);
          const inertia = 0.92 + tip * 0.06;
          particle.position.addScaledVector(scratch, inertia);
          particle.position.y -= 9.8 * stepSq;
          particle.position.addScaledVector(windSample, (3.4 + tip * 4.2) * stepSq);
        }
      }

      if (grabbed) {
        grabbed.position.lerp(grabTarget, 0.4);
      }

      for (let iter = 0; iter < 7; iter += 1) {
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < cols; col += 1) {
            const i = row * cols + col;
            if (col < cols - 1) satisfy(particles[i], particles[i + 1], restX);
            if (row < rows - 1) satisfy(particles[i], particles[i + cols], restY);
            if (col < cols - 1 && row < rows - 1) {
              satisfy(particles[i], particles[i + cols + 1], Math.hypot(restX, restY));
            }
          }
        }
      }

      writePositions(particles, positions);
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
    beginPull: (worldPoint) => {
      const localPoint = worldPoint.clone().sub(worldOffset);
      let best: Particle | null = null;
      let bestDist = 0.7;
      for (const particle of particles) {
        if (particle.pinned) continue;
        const dist = particle.position.distanceTo(localPoint);
        if (dist < bestDist) {
          best = particle;
          bestDist = dist;
        }
      }
      grabbed = best;
      if (grabbed) grabTarget.copy(localPoint);
      return Boolean(grabbed);
    },
    dragPull: (worldPoint) => {
      grabTarget.copy(worldPoint).sub(worldOffset);
    },
    endPull: () => {
      grabbed = null;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

function writePositions(particles: Particle[], positions: Float32Array): void {
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i].position;
    positions[i * 3] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = p.z;
  }
}
