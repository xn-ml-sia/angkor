import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import type { WatQuality } from "../host";

export interface StarField {
  group: Group;
  follow: (cameraPosition: Vector3) => void;
  update: (time: number, dt: number, night: number, storm: number) => void;
  dispose: () => void;
}

function starCount(quality: WatQuality): number {
  if (quality === "lite") return 280;
  if (quality === "balanced") return 620;
  return 980;
}

function hash(n: number): number {
  const x = Math.sin(n * 91.7 + 47.3) * 23421.631;
  return x - Math.floor(x);
}

export function createStarField(quality: WatQuality): StarField {
  const group = new Group();
  group.name = "warmwat-stars";

  const count = starCount(quality);
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const radius = 8200;

  for (let i = 0; i < count; i += 1) {
    const u = hash(i + 1);
    const v = hash(i + 80);
    const theta = u * Math.PI * 2;
    const y = 0.08 + v * 0.9;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    positions[i * 3] = Math.cos(theta) * r * radius;
    positions[i * 3 + 1] = y * radius;
    positions[i * 3 + 2] = Math.sin(theta) * r * radius;
    sizes[i] = 1.4 + hash(i + 140) * 2.8;
    phases[i] = hash(i + 200) * Math.PI * 2;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("starSize", new BufferAttribute(sizes, 1));
  geometry.setAttribute("phase", new BufferAttribute(phases, 1));

  const starMaterial = new ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      amount: { value: 0 },
      color: { value: new Color(0xf4f0dc) },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
    vertexShader: /* glsl */ `
      attribute float starSize;
      attribute float phase;
      uniform float time;
      uniform float amount;
      varying float vAlpha;
      void main() {
        float twinkle = 0.55 + 0.45 * sin(time * (1.3 + phase) + phase * 12.0);
        vAlpha = amount * twinkle;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = starSize * (0.7 + twinkle * 0.6);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float d = dot(p, p);
        if (d > 1.0) discard;
        float glow = pow(1.0 - d, 1.6);
        gl_FragColor = vec4(color, glow * vAlpha);
      }
    `,
  });

  const points = new Points(geometry, starMaterial);
  points.frustumCulled = false;
  points.renderOrder = -7;
  points.raycast = () => {};
  group.add(points);

  const streakGeometry = new BufferGeometry();
  const streakPositions = new Float32Array(6);
  streakGeometry.setAttribute("position", new BufferAttribute(streakPositions, 3));
  const streakMaterial = new ShaderMaterial({
    uniforms: {
      color: { value: new Color(0xfff4d2) },
      amount: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float amount;
      void main() {
        gl_FragColor = vec4(color, amount);
      }
    `,
  });
  const streak = new Line(streakGeometry, streakMaterial);
  streak.frustumCulled = false;
  streak.visible = false;
  streak.renderOrder = -6;
  streak.raycast = () => {};
  group.add(streak);

  let cooldown = 3.5;
  let life = 0;
  let duration = 0.85;
  const start = new Vector3();
  const end = new Vector3();
  const cursor = new Vector3();

  const spawn = () => {
    const theta = Math.random() * Math.PI * 2;
    const y0 = 0.42 + Math.random() * 0.38;
    const y1 = y0 - 0.12 - Math.random() * 0.16;
    const r0 = Math.sqrt(Math.max(0.05, 1 - y0 * y0));
    const r1 = Math.sqrt(Math.max(0.05, 1 - y1 * y1));
    start.set(Math.cos(theta) * r0, y0, Math.sin(theta) * r0).multiplyScalar(radius * 0.92);
    end.set(Math.cos(theta + 0.18) * r1, y1, Math.sin(theta + 0.18) * r1).multiplyScalar(radius * 0.92);
    duration = 0.7 + Math.random() * 0.45;
    life = duration;
  };

  return {
    group,
    follow: (cameraPosition) => {
      group.position.copy(cameraPosition);
    },
    update: (time, dt, night, storm) => {
      const amount = Math.max(0, night * (1 - storm * 0.8));
      starMaterial.uniforms.time.value = time;
      starMaterial.uniforms.amount.value = amount;
      points.visible = amount > 0.02;

      if (amount < 0.28) {
        streak.visible = false;
        life = 0;
        return;
      }

      if (life <= 0) {
        cooldown -= dt;
        if (cooldown <= 0) {
          spawn();
          cooldown = 4.5 + Math.random() * 8;
        }
      }

      if (life > 0) {
        life -= dt;
        const t = 1 - Math.max(life, 0) / duration;
        const head = Math.min(1, t * 1.15);
        const tail = Math.max(0, head - 0.28);
        cursor.copy(start).lerp(end, tail);
        streakPositions[0] = cursor.x;
        streakPositions[1] = cursor.y;
        streakPositions[2] = cursor.z;
        cursor.copy(start).lerp(end, head);
        streakPositions[3] = cursor.x;
        streakPositions[4] = cursor.y;
        streakPositions[5] = cursor.z;
        streakGeometry.attributes.position.needsUpdate = true;
        streakMaterial.uniforms.amount.value = Math.sin(Math.min(1, t) * Math.PI) * amount;
        streak.visible = true;
      } else {
        streak.visible = false;
      }
    },
    dispose: () => {
      geometry.dispose();
      starMaterial.dispose();
      streakGeometry.dispose();
      streakMaterial.dispose();
    },
  };
}
