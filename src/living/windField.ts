import { Vector2, Vector3 } from "three";

export interface GustStroke {
  origin: Vector3;
  direction: Vector3;
  strength: number;
  radius: number;
  age: number;
  lifetime: number;
}

export interface WindSample {
  x: number;
  y: number;
  z: number;
  strength: number;
}

const MAX_GUSTS = 12;

/**
 * Shared wind field for living details.
 * Ambient breeze is global; pointer/touch strokes inject local gusts.
 * Direction can reverse so cloth tips lag behind the new heading.
 */
export class WindField {
  readonly ambientDirection = new Vector3(0.82, 0.04, 0.28).normalize();
  ambientStrength = 0.55;
  weatherBoost = 1;
  reversed = false;
  time = 0;

  private readonly gusts: GustStroke[] = [];
  private reverseBlend = 1;

  setTime(time: number): void {
    this.time = time;
  }

  setWeatherBoost(boost: number): void {
    this.weatherBoost = Math.max(0.4, boost);
  }

  update(dt: number): void {
    this.time += dt;
    this.reverseBlend = Math.min(1, this.reverseBlend + dt * 1.35);

    for (let i = this.gusts.length - 1; i >= 0; i -= 1) {
      const gust = this.gusts[i];
      gust.age += dt;
      if (gust.age >= gust.lifetime) {
        this.gusts.splice(i, 1);
      }
    }
  }

  reverse(): void {
    this.reversed = !this.reversed;
    this.reverseBlend = 0;
    this.ambientDirection.multiplyScalar(-1);
  }

  addGust(
    origin: Vector3,
    direction: Vector3,
    strength = 1.4,
    radius = 6.5,
  ): void {
    const gust: GustStroke = {
      origin: origin.clone(),
      direction: direction.clone().setY(0).normalize(),
      strength,
      radius,
      age: 0,
      lifetime: 1.8,
    };

    this.gusts.push(gust);
    if (this.gusts.length > MAX_GUSTS) {
      this.gusts.shift();
    }
  }

  sample(position: Vector3, target = new Vector3()): Vector3 {
    const breezePulse =
      0.72 +
      0.28 * Math.sin(this.time * 0.7) +
      0.12 * Math.sin(this.time * 1.9 + position.x * 0.15);

    const reverseEase = this.reverseBlend * this.reverseBlend * (3 - 2 * this.reverseBlend);
    const signedStrength =
      this.ambientStrength * this.weatherBoost * breezePulse * (0.35 + 0.65 * reverseEase);

    target.copy(this.ambientDirection).multiplyScalar(signedStrength);

    // Soft spatial variation so neighbouring blades do not move as a rigid sheet.
    target.x += Math.sin(this.time * 1.3 + position.z * 0.45) * 0.08;
    target.z += Math.cos(this.time * 1.1 + position.x * 0.4) * 0.08;

    for (const gust of this.gusts) {
      const dx = position.x - gust.origin.x;
      const dz = position.z - gust.origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > gust.radius) continue;

      const falloff = 1 - dist / gust.radius;
      const life = 1 - gust.age / gust.lifetime;
      const envelope = falloff * falloff * life;
      target.addScaledVector(gust.direction, gust.strength * envelope);
    }

    return target;
  }

  sample2D(position: Vector3, target = new Vector2()): Vector2 {
    const wind = this.sample(position);
    return target.set(wind.x, wind.z);
  }

  getGustCount(): number {
    return this.gusts.length;
  }
}
