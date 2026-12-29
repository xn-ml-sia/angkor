import * as THREE from "three";
import {
  DAY_MOOD,
  type LandDisc,
  type MoodDials,
  type PieceFamily,
  type PieceSpot,
  type SurfaceKind,
  type WarmIsland,
  type WarmKit,
  type WarmLife,
  type WarmLook,
  type WarmPiece,
  type WarmQuality,
  type WarmSound,
} from "../contract";

const FAMILIES: PieceFamily[] = ["stone", "living", "wood", "lamp", "water"];

function hashSeed(text: string, index: number, seed: number): number {
  let h = seed ^ (index * 374761393);
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 668265263);
  }
  return h >>> 0;
}

function rng(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 2246822519);
    s = Math.imul(s ^ (s >>> 13), 3266489917);
    return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
  };
}

function familyForLetter(letter: string): PieceFamily {
  const ch = letter.toLowerCase();
  if ("aeiouy".includes(ch)) return "living";
  if ("ln".includes(ch)) return "lamp";
  if ("bdgjmpw".includes(ch)) return "wood";
  if (".,;:!?".includes(ch) || ch === " ") return "water";
  if ("kstxhr".includes(ch)) return "stone";
  return FAMILIES[ch.charCodeAt(0) % FAMILIES.length] ?? "stone";
}

function mixMood(mood: MoodDials): { sky: THREE.Color; water: THREE.Color; sun: THREE.Color; ambient: number } {
  const sky = new THREE.Color(0x7ec8e3);
  const water = new THREE.Color(0x2a8f9a);
  const sun = new THREE.Color(0xfff1d0);
  sky.lerp(new THREE.Color(0xf0a07a), mood.dawn);
  sky.lerp(new THREE.Color(0xf08a4a), mood.gold);
  sky.lerp(new THREE.Color(0x3a4658), mood.storm);
  sky.lerp(new THREE.Color(0x0b1630), mood.night);
  water.lerp(new THREE.Color(0x3a7d88), mood.dawn * 0.6);
  water.lerp(new THREE.Color(0xc47848), mood.gold * 0.45);
  water.lerp(new THREE.Color(0x1b3340), Math.max(mood.storm, mood.rain) * 0.7);
  water.lerp(new THREE.Color(0x102038), mood.night);
  sun.lerp(new THREE.Color(0xffc48a), mood.dawn);
  sun.lerp(new THREE.Color(0xffb060), mood.gold);
  sun.lerp(new THREE.Color(0x8899aa), mood.storm);
  sun.lerp(new THREE.Color(0x8aa0d8), mood.night);
  const ambient = 0.55 + mood.dawn * 0.1 + mood.gold * 0.08 - mood.storm * 0.22 - mood.night * 0.28 + mood.flash * 0.5;
  return { sky, water, sun, ambient };
}

function pixelRatioFor(quality: WarmQuality): number {
  const dpr = window.devicePixelRatio || 1;
  if (quality === "lite") return Math.min(dpr, 1);
  if (quality === "balanced") return Math.min(dpr, 1.35);
  return Math.min(dpr, 2);
}

export function createWarmLook(canvas: HTMLCanvasElement, quality: WarmQuality): WarmLook {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality !== "lite",
    alpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(pixelRatioFor(quality));
  renderer.shadowMap.enabled = quality !== "lite";
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 240);
  camera.position.set(12, 9, 16);
  camera.lookAt(0, 0.6, 0);

  const hemi = new THREE.HemisphereLight(0xfff2dc, 0x245868, 0.85);
  const sun = new THREE.DirectionalLight(0xfff1d0, 1.15);
  sun.position.set(10, 16, 8);
  sun.castShadow = quality !== "lite";
  scene.add(hemi, sun);

  const waterMat = new THREE.MeshLambertMaterial({ color: 0x2a8f9a, flatShading: true });
  const water = new THREE.Mesh(new THREE.CircleGeometry(90, quality === "lite" ? 24 : 48), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  scene.add(water);

  const shallowGroup = new THREE.Group();
  scene.add(shallowGroup);

  const wordScene = new THREE.Scene();
  const wordCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  wordCamera.position.z = 1;
  const wordMat = new THREE.MeshBasicMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const wordMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.38), wordMat);
  wordMesh.position.set(0, -0.72, 0);
  wordScene.add(wordMesh);

  const ripples: Array<{ mesh: THREE.Mesh; born: number; strength: number }> = [];
  const materials = new Map<string, THREE.MeshLambertMaterial>();
  let mood: MoodDials = { ...DAY_MOOD };
  let words: HTMLCanvasElement | null = null;
  let wordTexture: THREE.CanvasTexture | null = null;
  let width = 1;
  let height = 1;
  let timeNow = 0;

  const applyMood = () => {
    const painted = mixMood(mood);
    scene.background = painted.sky;
    scene.fog = new THREE.Fog(painted.sky.getHex(), 42, 120);
    waterMat.color.copy(painted.water);
    hemi.intensity = painted.ambient;
    sun.color.copy(painted.sun);
    sun.intensity = 0.55 + painted.ambient;
  };
  applyMood();

  const look: WarmLook = {
    scene,
    camera,
    renderer,
    quality,
    material(kind: SurfaceKind, color: number) {
      const glow = kind === "glow" ? 0.25 + mood.lamps * 0.9 : 0;
      const key = `${kind}:${color}:${glow.toFixed(2)}`;
      const cached = materials.get(key);
      if (cached) return cached;
      const mat = new THREE.MeshLambertMaterial({
        color,
        flatShading: true,
        emissive: kind === "glow" ? color : 0x000000,
        emissiveIntensity: glow,
      });
      materials.set(key, mat);
      return mat;
    },
    setMood(next) {
      mood = { ...next };
      applyMood();
      for (const [key, mat] of materials) {
        if (key.startsWith("glow:")) {
          mat.emissiveIntensity = 0.25 + mood.lamps * 0.9;
        }
      }
    },
    setLand(discs: LandDisc[]) {
      while (shallowGroup.children.length) {
        const child = shallowGroup.children[0];
        shallowGroup.remove(child);
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
        }
      }
      for (const disc of discs) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(disc.radius * 0.92, disc.radius * 1.28, 18),
          new THREE.MeshBasicMaterial({
            color: 0xb7efe4,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(disc.x, 0.03, disc.z);
        shallowGroup.add(ring);
      }
    },
    ripple(x, z, strength) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.2, 0.38, 20),
        new THREE.MeshBasicMaterial({
          color: 0xe8fff8,
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.04, z);
      scene.add(mesh);
      ripples.push({ mesh, born: timeNow, strength });
    },
    waterHeight(x, z) {
      return Math.sin(x * 0.35 + timeNow * 1.4) * 0.05 + Math.cos(z * 0.28 + timeNow * 1.1) * 0.04;
    },
    setWords(canvasEl) {
      words = canvasEl;
      if (!canvasEl) {
        wordMat.map = null;
        wordMat.needsUpdate = true;
        wordMesh.visible = false;
        return;
      }
      const stale =
        !wordTexture ||
        wordTexture.image !== canvasEl ||
        wordTexture.userData.w !== canvasEl.width ||
        wordTexture.userData.h !== canvasEl.height;
      if (stale) {
        wordTexture?.dispose();
        wordTexture = new THREE.CanvasTexture(canvasEl);
        wordTexture.colorSpace = THREE.SRGBColorSpace;
        wordTexture.generateMipmaps = false;
        wordTexture.minFilter = THREE.LinearFilter;
        wordTexture.magFilter = THREE.LinearFilter;
        wordTexture.userData.w = canvasEl.width;
        wordTexture.userData.h = canvasEl.height;
        wordMat.map = wordTexture;
        const aspect = canvasEl.width / Math.max(1, canvasEl.height);
        wordMesh.scale.set(Math.min(1.85, aspect * 0.28), 1, 1);
      }
      if (wordTexture) wordTexture.needsUpdate = true;
      wordMat.needsUpdate = true;
      wordMesh.visible = true;
    },
    resize(nextWidth, nextHeight) {
      width = Math.max(1, nextWidth);
      height = Math.max(1, nextHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    },
    render(time, dt) {
      timeNow = time;
      water.position.y = Math.sin(time * 0.7) * 0.015;
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const ripple = ripples[i];
        const age = time - ripple.born;
        const scale = 1 + age * (2.4 + ripple.strength * 2);
        ripple.mesh.scale.setScalar(scale);
        const mat = ripple.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 0.7 - age * 0.55);
        if (age > 1.4) {
          scene.remove(ripple.mesh);
          ripple.mesh.geometry.dispose();
          mat.dispose();
          ripples.splice(i, 1);
        }
      }
      if (words && wordTexture) wordTexture.needsUpdate = true;
      renderer.autoClear = true;
      renderer.render(scene, camera);
      if (wordMesh.visible) {
        renderer.autoClear = false;
        renderer.render(wordScene, wordCamera);
        renderer.autoClear = true;
      }
      void dt;
    },
    snapshot(snapWidth, snapHeight) {
      const prev = { w: width, h: height, ratio: renderer.getPixelRatio() };
      const wordsVisible = wordMesh.visible;
      wordMesh.visible = false;
      renderer.setPixelRatio(1);
      look.resize(snapWidth, snapHeight);
      renderer.render(scene, camera);
      const out = document.createElement("canvas");
      out.width = snapWidth;
      out.height = snapHeight;
      out.getContext("2d")?.drawImage(renderer.domElement, 0, 0, snapWidth, snapHeight);
      wordMesh.visible = wordsVisible;
      renderer.setPixelRatio(prev.ratio);
      look.resize(prev.w, prev.h);
      look.render(timeNow, 0);
      return out;
    },
    dispose() {
      renderer.dispose();
      water.geometry.dispose();
      waterMat.dispose();
      wordTexture?.dispose();
      wordMat.dispose();
      for (const mat of materials.values()) mat.dispose();
    },
  };

  look.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
  return look;
}

function islandCentre(index: number): { x: number; z: number; radius: number } {
  if (index === 0) return { x: 0, z: 0, radius: 5.1 };
  const ring = Math.floor((index - 1) / 6) + 1;
  const slot = (index - 1) % 6;
  const angle = slot * (Math.PI / 3) + ring * 0.41;
  const dist = 10.4 + (ring - 1) * 7.2;
  return {
    x: Math.cos(angle) * dist,
    z: Math.sin(angle) * dist,
    radius: 4.15,
  };
}

function makeSlots(cx: number, cz: number, radius: number, count: number): PieceSpot[] {
  const slots: PieceSpot[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + 0.3;
    const r = radius * (i === 0 ? 0.08 : 0.52);
    slots.push({
      x: cx + Math.cos(angle) * r,
      y: 0.62,
      z: cz + Math.sin(angle) * r,
      yaw: angle + Math.PI,
    });
  }
  return slots;
}

function growObject(object: THREE.Object3D, t: number, restY: number): void {
  const k = Math.max(0, Math.min(1, t));
  const eased = 1 - (1 - k) ** 3;
  object.visible = k > 0.001;
  object.scale.setScalar(0.08 + eased * 0.92);
  object.position.y = restY - (1 - eased) * 1.4;
}

export function createWarmKit(look: WarmLook): WarmKit {
  return {
    createIsland(index: number): WarmIsland {
      const pose = islandCentre(index);
      const group = new THREE.Group();
      group.position.set(pose.x, 0, pose.z);
      const land = new THREE.Mesh(
        new THREE.CylinderGeometry(pose.radius, pose.radius * 1.08, 1.15, 7),
        look.material("land", index % 2 === 0 ? 0xc4a46a : 0xb89258),
      );
      land.position.y = 0.05;
      land.castShadow = true;
      land.receiveShadow = true;
      const grass = new THREE.Mesh(
        new THREE.CylinderGeometry(pose.radius * 0.92, pose.radius * 0.96, 0.18, 7),
        look.material("foliage", 0x6f9a45),
      );
      grass.position.y = 0.62;
      grass.receiveShadow = true;
      group.add(land, grass);
      const restY = 0;
      return {
        object: group,
        disc: { x: pose.x, z: pose.z, radius: pose.radius },
        slots: makeSlots(pose.x, pose.z, pose.radius, 8),
        grow(t: number) {
          growObject(group, t, restY);
        },
        dispose() {
          group.traverse((node) => {
            if (node instanceof THREE.Mesh) node.geometry.dispose();
          });
        },
      };
    },
    createPiece(letter: string, index: number, seed: number): WarmPiece {
      const family = familyForLetter(letter);
      const rand = rng(hashSeed(letter, index, seed));
      const group = new THREE.Group();
      let height = 1.4;
      let radius = 0.45;
      let glow = 0;
      let name: string = family;

      if (family === "stone") {
        name = "prasat";
        height = 1.8 + rand() * 0.8;
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.9), look.material("stone", 0xc4a070));
        base.position.y = 0.18;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, height * 0.55, 6), look.material("stone", 0xd8b888));
        shaft.position.y = 0.35 + height * 0.28;
        const bud = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 6), look.material("stone", 0xe0c090));
        bud.position.y = 0.35 + height * 0.55 + 0.22;
        group.add(base, shaft, bud);
      } else if (family === "living") {
        name = rand() > 0.5 ? "sugar-palm" : "jungle-tree";
        height = 1.6 + rand() * 0.7;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, height * 0.7, 5), look.material("wood", 0x7a5230));
        trunk.position.y = height * 0.35;
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48 + rand() * 0.12, 0), look.material("foliage", rand() > 0.5 ? 0xd45a32 : 0x3f8a3a));
        crown.position.y = height * 0.78;
        group.add(trunk, crown);
      } else if (family === "wood") {
        name = "stilt-house";
        height = 1.35;
        radius = 0.55;
        for (const [x, z] of [[-0.28, -0.22], [0.28, -0.22], [-0.28, 0.22], [0.28, 0.22]] as const) {
          const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.45, 5), look.material("wood", 0x6a4428));
          stilt.position.set(x, 0.22, z);
          group.add(stilt);
        }
        const hut = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 0.7), look.material("wood", 0xb57a42));
        hut.position.y = 0.7;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.4, 4), look.material("cloth", 0x8a3a32));
        roof.position.y = 1.12;
        roof.rotation.y = Math.PI / 4;
        group.add(hut, roof);
      } else if (family === "lamp") {
        name = "lantern";
        height = 1.5;
        glow = 1;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.05, 5), look.material("wood", 0x5a3a22));
        post.position.y = 0.52;
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), look.material("glow", 0xffc878));
        lamp.position.y = 1.15;
        group.add(post, lamp);
      } else {
        name = "lotus";
        height = 0.28;
        radius = 0.5;
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 7), look.material("foliage", 0x3f8f62));
        pad.position.y = 0.04;
        const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 6), look.material("cloth", 0xf0b0c0));
        bloom.position.y = 0.16;
        group.add(pad, bloom);
      }

      group.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });

      return {
        object: group,
        family,
        name,
        radius,
        height,
        glow,
        grow(t: number) {
          growObject(group, t, group.userData.restY ?? 0);
        },
        update(time: number) {
          if (family === "living") {
            group.rotation.z = Math.sin(time * 1.3 + index) * 0.04;
          }
        },
        dispose() {
          group.traverse((node) => {
            if (node instanceof THREE.Mesh) node.geometry.dispose();
          });
        },
      };
    },
  };
}

function copyMood(mood: MoodDials): MoodDials {
  return { ...mood };
}

export function createWarmLife(look: WarmLook, sound: WarmSound): WarmLife {
  const mood: MoodDials = { ...DAY_MOOD };
  const target: MoodDials = { ...DAY_MOOD };
  const extras = new THREE.Group();
  look.scene.add(extras);
  let naga: THREE.Group | null = null;
  let nagaAge = 99;
  let flashAge = 99;
  const rain: THREE.Points | null = (() => {
    const count = look.quality === "lite" ? 180 : 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 36;
      positions[i * 3 + 1] = Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xd8e8f0, size: 0.08, transparent: true, opacity: 0 }),
    );
    extras.add(points);
    return points;
  })();
  let rainbow: THREE.Mesh | null = null;
  const lanterns: THREE.Mesh[] = [];

  const clearExtras = () => {
    nagaAge = 99;
    flashAge = 99;
    if (naga) {
      extras.remove(naga);
      naga = null;
    }
    for (const lamp of lanterns) extras.remove(lamp);
    lanterns.length = 0;
    if (rainbow) {
      extras.remove(rainbow);
      rainbow = null;
    }
  };

  return {
    trigger(event) {
      if (event === "naga") {
        sound("naga");
        sound("splash");
        nagaAge = 0;
        if (!naga) {
          naga = new THREE.Group();
          for (let i = 0; i < 7; i += 1) {
            const bead = new THREE.Mesh(
              new THREE.SphereGeometry(0.28 - i * 0.02, 6, 5),
              look.material("skin", 0x2f8a62),
            );
            bead.position.set(Math.sin(i * 0.7) * 0.35, i * 0.38, Math.cos(i * 0.55) * 0.2);
            naga.add(bead);
          }
          naga.position.set(2.4, -2.2, 3.2);
          extras.add(naga);
        }
      } else if (event === "storm") {
        sound("thunder");
        target.storm = 1;
        target.rain = 1;
        flashAge = 0;
      } else if (event === "rain") {
        sound("rain");
        target.rain = 1;
      } else if (event === "night") {
        target.night = 1;
        target.lamps = 1;
        target.dawn = 0;
        target.gold = 0;
      } else if (event === "dawn") {
        target.dawn = 1;
        target.night = 0;
        target.gold = 0;
        target.storm = 0;
        target.rain = 0;
      } else if (event === "evening") {
        sound("evening");
        sound("bell");
        target.gold = 1;
        target.dawn = 0;
        target.night = 0;
        target.lamps = 0.7;
      } else if (event === "lanterns") {
        sound("lantern");
        target.lamps = 1;
        for (let i = 0; i < 10; i += 1) {
          const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), look.material("glow", 0xffc070));
          lamp.position.set((Math.random() - 0.5) * 10, 0.4, (Math.random() - 0.5) * 10);
          extras.add(lamp);
          lanterns.push(lamp);
        }
      } else if (event === "rainbow") {
        target.rainbow = 1;
        target.rain = Math.max(target.rain, 0.25);
        if (!rainbow) {
          rainbow = new THREE.Mesh(
            new THREE.TorusGeometry(7.5, 0.12, 6, 32, Math.PI),
            look.material("glow", 0xf0a0c8),
          );
          rainbow.position.set(0, 0.2, -8);
          extras.add(rainbow);
        }
      }
    },
    mood() {
      return copyMood(mood);
    },
    addIsland(island) {
      look.scene.add(island.object);
    },
    addPiece(piece, spot) {
      piece.object.position.set(spot.x, spot.y, spot.z);
      piece.object.rotation.y = spot.yaw;
      piece.object.userData.restY = spot.y;
      look.scene.add(piece.object);
    },
    clear() {
      Object.assign(mood, DAY_MOOD);
      Object.assign(target, DAY_MOOD);
      clearExtras();
    },
    update(time, dt) {
      const ease = 1 - Math.exp(-dt * 1.6);
      mood.dawn += (target.dawn - mood.dawn) * ease;
      mood.gold += (target.gold - mood.gold) * ease;
      mood.storm += (target.storm - mood.storm) * ease;
      mood.night += (target.night - mood.night) * ease;
      mood.rain += (target.rain - mood.rain) * ease;
      mood.rainbow += (target.rainbow - mood.rainbow) * ease;
      mood.lamps += (target.lamps - mood.lamps) * ease;
      flashAge += dt;
      mood.flash = flashAge < 0.18 ? 1 - flashAge / 0.18 : 0;
      if (target.rain > 0 && target.storm === 0) {
        target.rain = Math.max(0, target.rain - dt * 0.04);
      }
      if (target.rainbow > 0) target.rainbow = Math.max(0, target.rainbow - dt * 0.03);
      nagaAge += dt;
      if (naga) {
        const rise = Math.min(1, nagaAge / 1.4);
        naga.position.y = -2.2 + rise * 2.6;
        naga.rotation.y = time * 0.4;
        naga.visible = nagaAge < 8;
      }
      if (rain) {
        const mat = rain.material as THREE.PointsMaterial;
        mat.opacity = mood.rain * 0.7;
        const pos = rain.geometry.getAttribute("position");
        for (let i = 0; i < pos.count; i += 1) {
          let y = pos.getY(i) - dt * (6 + mood.storm * 4);
          if (y < 0) y = 12;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
      for (let i = 0; i < lanterns.length; i += 1) {
        const lamp = lanterns[i];
        lamp.position.y = 0.5 + Math.sin(time * 0.8 + i) * 0.15 + Math.min(2.4, time * 0.02);
      }
      if (rainbow) rainbow.visible = mood.rainbow > 0.05;
    },
    dispose() {
      clearExtras();
      look.scene.remove(extras);
      rain?.geometry.dispose();
    },
  };
}
