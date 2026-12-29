import {
  AdditiveBlending,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PointLight,
  Quaternion,
  Vector3,
} from "three";
import type { WatHost, WatModule } from "../host";
import {
  createGlowGeometry,
  createLampHeadGeometry,
  createLampPostGeometry,
  createPaperLanternGeometry,
} from "./geometry";
import {
  collectLampPoses,
  collectWaterSeats,
  pointLightBudget,
  skyLanternBudget,
  skySpawnPoint,
  waterLanternBudget,
} from "./placement";

interface Floater {
  alive: boolean;
  kind: "sky" | "water";
  age: number;
  delay: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  seed: number;
  scale: number;
}

const PAPER = 0xffc070;
const PAPER_EMISSIVE = 0xff8a30;
const AMBER = 0xffd07a;
const WOOD = 0x8a5340;
const GLOW = 0xff9a3c;

function hash01(i: number, salt: number): number {
  const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hideInstance(mesh: InstancedMesh, index: number, dummy: Object3D): void {
  dummy.position.set(0, -999, 0);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(0.0001);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

export function createLanterns(host: WatHost): WatModule {
  const group = new Group();
  group.name = "warmwat-lanterns";
  host.scene.add(group);

  const skyCap = skyLanternBudget(host.quality);
  const waterCap = waterLanternBudget(host.quality);
  const floatCap = skyCap + waterCap;
  const lampPoses = collectLampPoses(host);
  const lampCap = Math.max(lampPoses.length, 1);

  const lanternGeometry = createPaperLanternGeometry();
  const postGeometry = createLampPostGeometry();
  const headGeometry = createLampHeadGeometry();
  const glowGeometry = createGlowGeometry();

  const lanternMaterial = new MeshStandardMaterial({
    color: PAPER,
    emissive: PAPER_EMISSIVE,
    emissiveIntensity: 1.55,
    roughness: 0.62,
    metalness: 0,
    flatShading: true,
  });
  const postMaterial = new MeshStandardMaterial({
    color: WOOD,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: true,
  });
  const headMaterial = new MeshStandardMaterial({
    color: AMBER,
    emissive: AMBER,
    emissiveIntensity: 1.85,
    roughness: 0.4,
    metalness: 0,
    flatShading: true,
  });
  const glowMaterial = new MeshBasicMaterial({
    color: GLOW,
    transparent: true,
    opacity: 0.2,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });

  const lanterns = new InstancedMesh(lanternGeometry, lanternMaterial, floatCap);
  lanterns.name = "warmwat-sky-water-lanterns";
  lanterns.frustumCulled = false;
  lanterns.castShadow = false;
  lanterns.instanceMatrix.setUsage(DynamicDrawUsage);

  const glows = new InstancedMesh(glowGeometry, glowMaterial, floatCap + lampCap);
  glows.name = "warmwat-lantern-glows";
  glows.frustumCulled = false;
  glows.instanceMatrix.setUsage(DynamicDrawUsage);

  const posts = new InstancedMesh(postGeometry, postMaterial, lampCap);
  posts.name = "warmwat-lamp-posts";
  posts.castShadow = host.quality !== "lite";
  posts.receiveShadow = true;

  const heads = new InstancedMesh(headGeometry, headMaterial, lampCap);
  heads.name = "warmwat-lamp-heads";
  heads.frustumCulled = false;

  const lampGlows = new InstancedMesh(glowGeometry, glowMaterial, lampCap);
  lampGlows.name = "warmwat-lamp-glows";
  lampGlows.frustumCulled = false;

  group.add(lanterns, glows, posts, heads, lampGlows);

  const dummy = new Object3D();
  const tint = new Color();
  const lights: PointLight[] = [];
  const lightCount = pointLightBudget(host.quality);
  for (let i = 0; i < lightCount; i += 1) {
    const light = new PointLight(0xffb15a, 0, 28, 1.6);
    light.name = `warmwat-lamp-light-${i}`;
    group.add(light);
    lights.push(light);
  }

  const floaters: Floater[] = [];
  for (let i = 0; i < floatCap; i += 1) {
    floaters.push({
      alive: false,
      kind: i < skyCap ? "sky" : "water",
      age: 0,
      delay: 0,
      x: 0,
      y: 0,
      z: 0,
      vy: 0.55,
      seed: hash01(i, 3),
      scale: 1,
    });
    hideInstance(lanterns, i, dummy);
    hideInstance(glows, i, dummy);
  }
  lanterns.instanceMatrix.needsUpdate = true;
  glows.instanceMatrix.needsUpdate = true;

  const poseMatrix = new Matrix4();
  const poseQuat = new Quaternion();
  const posePos = new Vector3();
  const poseScale = new Vector3(1, 1, 1);
  for (let i = 0; i < lampPoses.length; i += 1) {
    const pose = lampPoses[i];
    if (!pose) continue;
    posePos.set(pose.x, pose.y, pose.z);
    poseQuat.setFromAxisAngle(new Vector3(0, 1, 0), pose.yaw);
    poseMatrix.compose(posePos, poseQuat, poseScale);
    posts.setMatrixAt(i, poseMatrix);
    heads.setMatrixAt(i, poseMatrix);
    dummy.position.set(pose.x, pose.y + 2.36, pose.z);
    dummy.rotation.set(0, pose.yaw, 0);
    dummy.scale.setScalar(0.72);
    dummy.updateMatrix();
    lampGlows.setMatrixAt(i, dummy.matrix);
  }
  posts.count = lampPoses.length;
  heads.count = lampPoses.length;
  lampGlows.count = lampPoses.length;
  posts.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  lampGlows.instanceMatrix.needsUpdate = true;

  let eventActive = false;
  let eventAge = 0;
  let spawnSerial = 0;

  const setLampsVisible = (visible: boolean, intensity: number) => {
    posts.visible = visible;
    heads.visible = visible;
    lampGlows.visible = visible;
    headMaterial.emissiveIntensity = 0.35 + intensity * 1.25;
    glowMaterial.opacity = 0.1 + intensity * 0.12;
    for (let i = 0; i < lights.length; i += 1) {
      const light = lights[i];
      const pose = lampPoses[Math.floor((i + 0.5) * (lampPoses.length / Math.max(lights.length, 1)))];
      if (!light) continue;
      if (!visible || !pose) {
        light.intensity = 0;
        continue;
      }
      light.position.set(pose.x, pose.y + 2.4, pose.z);
      light.intensity = 1.1 * intensity;
    }
  };

  const releaseLanterns = () => {
    host.sound("lantern");
    eventActive = true;
    eventAge = 0;
    const skyWanted = skyCap;
    const waterWanted = waterCap;
    const waterSeats = collectWaterSeats(host, waterWanted);

    for (let i = 0; i < skyWanted; i += 1) {
      const floater = floaters[i];
      if (!floater) continue;
      const spawn = skySpawnPoint(host, spawnSerial + i);
      floater.alive = true;
      floater.kind = "sky";
      floater.age = 0;
      floater.delay = i * 0.07 + hash01(i, 8) * 0.16;
      floater.x = spawn.x;
      floater.y = spawn.y;
      floater.z = spawn.z;
      floater.vy = 0.48 + hash01(i, 12) * 0.42;
      floater.seed = hash01(spawnSerial + i, 14);
      floater.scale = 1.25 + hash01(i, 16) * 0.4;
    }

    for (let i = 0; i < waterWanted; i += 1) {
      const floater = floaters[skyCap + i];
      if (!floater) continue;
      const seat = waterSeats[i];
      if (!seat) {
        floater.alive = false;
        continue;
      }
      floater.alive = true;
      floater.kind = "water";
      floater.age = 0;
      floater.delay = 0.4 + i * 0.05;
      floater.x = seat.x;
      floater.y = host.waterY + 0.16;
      floater.z = seat.z;
      floater.vy = 0;
      floater.seed = hash01(spawnSerial + i, 21);
      floater.scale = 0.85 + hash01(i, 18) * 0.3;
    }
    spawnSerial += 17;
  };

  const unsubscribe = host.on((event) => {
    if (event === "lanterns") releaseLanterns();
  });

  setLampsVisible(host.mood.lamps > 0.001, host.mood.lamps);

  return {
    update(time: number, dt: number) {
      const lamps = host.mood.lamps;
      let living = 0;

      const step = Math.max(0, dt);
      if (eventActive) eventAge += step;

      for (let i = 0; i < floaters.length; i += 1) {
        const floater = floaters[i];
        if (!floater || !floater.alive) {
          hideInstance(lanterns, i, dummy);
          hideInstance(glows, i, dummy);
          continue;
        }

        floater.age += step;
        const t = floater.age - floater.delay;
        if (t < 0) {
          hideInstance(lanterns, i, dummy);
          hideInstance(glows, i, dummy);
          continue;
        }

        const fadeIn = smoothstep(0, 0.7, t);
        const fadeOut = 1 - smoothstep(26, 34, t);
        const envelope = fadeIn * fadeOut * floater.scale;
        if (envelope < 0.02 || t > 34) {
          floater.alive = false;
          hideInstance(lanterns, i, dummy);
          hideInstance(glows, i, dummy);
          continue;
        }

        living += 1;
        const flicker = 0.94 + 0.06 * Math.sin(time * 3.1 + floater.seed * 30);
        if (floater.kind === "sky") {
          const up = t;
          const climb =
            floater.vy * (up < 1.2 ? (up * up) / 2.4 : up - 0.6);
          dummy.position.set(
            floater.x +
              Math.sin(t * 0.55 + floater.seed * 40) * 0.55 * Math.min(1, up) +
              up * 0.18,
            floater.y + climb,
            floater.z +
              Math.cos(t * 0.45 + floater.seed * 30) * 0.5 * Math.min(1, up),
          );
          dummy.rotation.set(
            Math.sin(t * 1.1 + floater.seed * 9) * 0.12,
            floater.seed * 6 + t * 0.15,
            Math.cos(t * 0.9 + floater.seed * 7) * 0.12,
          );
        } else {
          const bob = Math.sin(time * 1.4 + floater.seed * 12) * 0.05;
          dummy.position.set(
            floater.x + Math.sin(time * 0.35 + floater.seed * 8) * 0.35,
            host.waterY + 0.16 + bob,
            floater.z + Math.cos(time * 0.28 + floater.seed * 6) * 0.35,
          );
          dummy.rotation.set(
            Math.sin(time * 0.8 + floater.seed) * 0.06,
            floater.seed * 4,
            Math.cos(time * 0.7 + floater.seed) * 0.06,
          );
        }
        dummy.scale.setScalar(Math.max(0.05, envelope * flicker));
        dummy.updateMatrix();
        lanterns.setMatrixAt(i, dummy.matrix);
        dummy.position.y += 0.08;
        dummy.scale.setScalar(Math.max(0.05, envelope * 1.2));
        dummy.updateMatrix();
        glows.setMatrixAt(i, dummy.matrix);
        tint.setRGB(1, 0.9 + floater.seed * 0.08, 0.78);
        lanterns.setColorAt(i, tint);
      }

      lanterns.instanceMatrix.needsUpdate = true;
      glows.instanceMatrix.needsUpdate = true;
      if (lanterns.instanceColor) lanterns.instanceColor.needsUpdate = true;

      if (eventActive && living === 0 && eventAge > 1) {
        eventActive = false;
      }

      const lampsOn = lamps > 0.001 || eventActive;
      const lampIntensity = Math.max(lamps, eventActive ? 0.85 : 0);
      setLampsVisible(lampsOn, lampIntensity);

      if (lampGlows.visible) {
        for (let i = 0; i < lampPoses.length; i += 1) {
          const pose = lampPoses[i];
          if (!pose) continue;
          const flicker = 0.94 + 0.06 * Math.sin(time * 3.1 + i * 1.7);
          dummy.position.set(pose.x, pose.y + 2.36, pose.z);
          dummy.rotation.set(0, pose.yaw, 0);
          dummy.scale.setScalar(0.62 * flicker * (0.7 + lampIntensity * 0.45));
          dummy.updateMatrix();
          lampGlows.setMatrixAt(i, dummy.matrix);
        }
        lampGlows.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      unsubscribe();
      host.scene.remove(group);
      lanternGeometry.dispose();
      postGeometry.dispose();
      headGeometry.dispose();
      glowGeometry.dispose();
      lanternMaterial.dispose();
      postMaterial.dispose();
      headMaterial.dispose();
      glowMaterial.dispose();
      lanterns.dispose();
      glows.dispose();
      posts.dispose();
      heads.dispose();
      lampGlows.dispose();
    },
  };
}
