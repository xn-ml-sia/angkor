import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
} from "three";

function rng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStrokeTexture(size: number, anisotropy: number): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Warm look needs a 2D canvas.");
  const random = rng(5);
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, size, size);
  const dabs = Math.round(size * 3);
  for (let i = 0; i < dabs; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const length = 18 + random() * 36;
    const width = 6 + random() * 8;
    const angle = (random() - 0.5) * 0.55;
    const r = (random() * 255) | 0;
    const g = (random() * 255) | 0;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -80 || py < -80 || px > size + 80 || py > size + 80) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);
        for (let k = 0; k < 7; k += 1) {
          const f = (k - 3) / 3.5;
          const b = ((((i * 37 + k * 91) % 97) / 97) * 255) | 0;
          ctx.fillStyle = `rgba(${r},${g},${b},0.9)`;
          const l = length * (1 - 0.22 * f * f);
          ctx.fillRect(-l / 2, (f * width) / 2 - width / 14, l, width / 6.2);
        }
        ctx.restore();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = anisotropy;
  texture.colorSpace = NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createNoiseTexture(size: number): DataTexture {
  const random = rng(11);
  const data = new Uint8Array(size * size * 4);
  const lattice = (n: number, seed: number) => {
    const r = rng(seed);
    const values = new Float32Array(n * n);
    for (let i = 0; i < n * n; i += 1) values[i] = r();
    return (x: number, y: number) => {
      x *= n;
      y *= n;
      const i = Math.floor(x);
      const j = Math.floor(y);
      const f = x - i;
      const g = y - j;
      const u = f * f * (3 - 2 * f);
      const v = g * g * (3 - 2 * g);
      const q = (a: number, b: number) =>
        values[((b % n) + n) % n * n + (((a % n) + n) % n)] ?? 0;
      return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
    };
  };
  const soft = [lattice(4, 1), lattice(8, 2), lattice(16, 3), lattice(32, 4)];
  const fine = [lattice(12, 5), lattice(24, 6), lattice(48, 7)];
  const n = 9;
  const points = Array.from({ length: n * n }, (_, i) => [
    ((i % n) + 0.15 + random() * 0.7) / n,
    (((i / n) | 0) + 0.15 + random() * 0.7) / n,
  ]);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      const k = (y * size + x) * 4;
      const r =
        (soft[0]?.(u, v) ?? 0) * 0.5 +
        (soft[1]?.(u, v) ?? 0) * 0.27 +
        (soft[2]?.(u, v) ?? 0) * 0.15 +
        (soft[3]?.(u, v) ?? 0) * 0.08;
      const g =
        (fine[0]?.(u, v) ?? 0) * 0.55 +
        (fine[1]?.(u, v) ?? 0) * 0.3 +
        (fine[2]?.(u, v) ?? 0) * 0.15;
      let a = 9;
      let b = 9;
      const ci = (u * n) | 0;
      const cj = (v * n) | 0;
      for (let j = -1; j < 2; j += 1) {
        for (let i = -1; i < 2; i += 1) {
          const p = points[(((cj + j + n) % n) * n + ((ci + i + n) % n))];
          if (!p) continue;
          let dx = Math.abs((p[0] ?? 0) - u);
          let dy = Math.abs((p[1] ?? 0) - v);
          if (dx > 0.5) dx = 1 - dx;
          if (dy > 0.5) dy = 1 - dy;
          const d = Math.hypot(dx, dy) * n;
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) {
            b = d;
          }
        }
      }
      data[k] = r * 255;
      data[k + 1] = g * 255;
      data[k + 2] = 255 * Math.max(0, 1 - (b - a) * 1.9);
      data[k + 3] = random() * 255;
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  texture.colorSpace = NoColorSpace;
  return texture;
}

export function createFoamTexture(size: number): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Warm look needs a 2D canvas.");
  const image = ctx.createImageData(size, size);
  const hash = (x: number, y: number, n: number) => {
    const px = ((x % n) + n) % n;
    const py = ((y % n) + n) % n;
    const v = Math.sin(px * 127.1 + py * 311.7 + n) * 43758.5453;
    return v - Math.floor(v);
  };
  const voronoi = (u: number, v: number, n: number) => {
    const x = u * n;
    const y = v * n;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    let a = 9;
    let b = 9;
    for (let oy = -1; oy <= 1; oy += 1) {
      for (let ox = -1; ox <= 1; ox += 1) {
        const gx = ix + ox;
        const gy = iy + oy;
        const jx = hash(gx, gy, n);
        const jy = hash(gx + 19, gy + 7, n);
        const dx = gx + jx * 0.86 + 0.07 - x;
        const dy = gy + jy * 0.86 + 0.07 - y;
        const d = Math.hypot(dx, dy);
        if (d < a) {
          b = a;
          a = d;
        } else if (d < b) {
          b = d;
        }
      }
    }
    return [a, b] as const;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      const a = voronoi(u, v, 7);
      const b = voronoi(u + 0.13, v, 17);
      const c = voronoi(u, v, 41);
      const lace = Math.max(
        (1 - Math.min(1, (a[1] - a[0]) / 0.34)) * 0.92,
        (1 - Math.min(1, (b[1] - b[0]) / 0.38)) * 0.74,
        (1 - Math.min(1, (c[1] - c[0]) / 0.45)) * 0.5,
      );
      const bubbles = Math.max(0, 1 - c[0] / 0.28);
      const i = (y * size + x) * 4;
      image.data[i] = Math.min(255, lace * 255);
      image.data[i + 1] = Math.min(255, bubbles * 255);
      image.data[i + 2] = Math.min(255, ((a[0] + b[0]) * 0.5) * 255);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}
