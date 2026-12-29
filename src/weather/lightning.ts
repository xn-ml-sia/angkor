import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  LineSegments,
  Vector3,
} from "three";

export interface LightningRig {
  mesh: LineSegments;
  flash: number;
  update: (dt: number, storm: number, origin: Vector3) => number;
  strikeNow: (origin: Vector3) => void;
  dispose: () => void;
}

export function createLightningRig(): LightningRig {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(48 * 6), 3));
  const material = new LineBasicMaterial({
    color: new Color(0xf4f1e4),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mesh = new LineSegments(geometry, material);
  mesh.name = "weather-lightning";
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  mesh.visible = false;
  mesh.raycast = () => {};

  let cooldown = 3.4;
  let flash = 0;
  let boltLife = 0;

  const writeBolt = (origin: Vector3) => {
    const positions = geometry.getAttribute("position") as BufferAttribute;
    const array = positions.array as Float32Array;
    let x = origin.x + (Math.random() - 0.5) * 180;
    let y = origin.y + 210 + Math.random() * 40;
    let z = origin.z + (Math.random() - 0.5) * 180;
    const segments = 18;
    for (let i = 0; i < segments; i += 1) {
      const nx = x + (Math.random() - 0.5) * 18;
      const ny = y - 9 - Math.random() * 8;
      const nz = z + (Math.random() - 0.5) * 18;
      const p = i * 6;
      array[p] = x;
      array[p + 1] = y;
      array[p + 2] = z;
      array[p + 3] = nx;
      array[p + 4] = ny;
      array[p + 5] = nz;
      x = nx;
      y = ny;
      z = nz;
    }
    for (let i = segments; i < 48; i += 1) {
      const p = i * 6;
      array[p] = x;
      array[p + 1] = y;
      array[p + 2] = z;
      array[p + 3] = x;
      array[p + 4] = y;
      array[p + 5] = z;
    }
    positions.needsUpdate = true;
  };

  const strike = (origin: Vector3) => {
    writeBolt(origin);
    flash = 1;
    boltLife = 0.18;
    mesh.visible = true;
    material.opacity = 0.95;
    cooldown = 4.2 + Math.random() * 5.5;
  };

  return {
    mesh,
    get flash() {
      return flash;
    },
    strikeNow: (origin) => {
      strike(origin);
    },
    update: (dt, storm, origin) => {
      if (storm < 0.45) {
        flash = Math.max(0, flash - dt * 4);
        boltLife = 0;
        mesh.visible = false;
        material.opacity = 0;
        return flash;
      }
      cooldown -= dt;
      if (cooldown <= 0) strike(origin);
      boltLife -= dt;
      flash = Math.max(0, flash - dt * 3.4);
      if (boltLife <= 0) {
        mesh.visible = false;
        material.opacity = 0;
      } else {
        mesh.visible = true;
        material.opacity = Math.min(1, boltLife * 6);
      }
      return flash;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
