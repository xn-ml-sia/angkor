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
  createGlowSpriteGeometry,
  createGlowSpriteTexture,
  createLampHeadGeometry,
  createLampPostGeometry,
  createPaperLanternGeometry,
  createRailLampHeadGeometry,
  createRailLampPostGeometry,
} from "./geometry";
import {
  collectLampPoses,
  collectWaterSeats,
  pointLightBudget,
  skyLanternBudget,
  skySpawnPoint,
  waterLanternBudget,
} from "./placement";
import { cameraNearAngkor } from "../near";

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
  western: boolean;
}

const PAPER = 0xffc070;
const PAPER_EMISSIVE = 0xff8a30;
const AMBER = 0xffd07a;
const WOOD = 0x8a5340;
const GLOW = 0xff9a3c;
const ENTRANCE_HEAD_Y = 3.16;
const RAIL_HEAD_Y = 0.72;
const WEST_APPROACH_X = 480;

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
  dummy.quaternion.identity();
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
  const railPostGeometry = createRailLampPostGeometry();
  const railHeadGeometry = createRailLampHeadGeometry();
  const railPoses = lampPoses.filter((pose) => pose.kind === "rail");
  const entrancePoses = lampPoses.filter((pose) => pose.kind === "entrance");
  const glowGeometry = createGlowSpriteGeometry();
  const glowTexture = createGlowSpriteTexture();

  const lanternMaterial = new MeshStandardMaterial({
    color: PAPER,
    emissive: PAPER_EMISSIVE,
    emissiveIntensity: 1.7,
    roughness: 0.58,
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
    emissiveIntensity: 2.1,
    roughness: 0.38,
    metalness: 0,
    flatShading: true,
  });
  const glowMaterial = new MeshBasicMaterial({
    color: GLOW,
    map: glowTexture,
    transparent: true,
    opacity: 0.85,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });

  const lanterns = new InstancedMesh(lanternGeometry, lanternMaterial, floatCap);
  lanterns.name = "warmwat-sky-water-lanterns";
  lanterns.frustumCulled = false;
  lanterns.castShadow = false;
  lanterns.visible = false;
  lanterns.instanceMatrix.setUsage(DynamicDrawUsage);

  const glows = new InstancedMesh(glowGeometry, glowMaterial, floatCap);
  glows.name = "warmwat-lantern-glows";
  glows.frustumCulled = false;
  glows.renderOrder = 3;
  glows.visible = false;
  glows.instanceMatrix.setUsage(DynamicDrawUsage);

  const posts = new InstancedMesh(
    postGeometry,
    postMaterial,
    Math.max(entrancePoses.length, 1),
  );
  posts.name = "warmwat-lamp-posts";
  posts.castShadow = host.quality !== "lite";
  posts.receiveShadow = true;

  const heads = new InstancedMesh(
    headGeometry,
    headMaterial,
    Math.max(entrancePoses.length, 1),
  );
  heads.name = "warmwat-lamp-heads";
  heads.frustumCulled = false;

  const railPosts = new InstancedMesh(
    railPostGeometry,
    postMaterial,
    Math.max(railPoses.length, 1),
  );
  railPosts.name = "warmwat-rail-lamp-posts";
  railPosts.castShadow = host.quality !== "lite";
  railPosts.receiveShadow = true;

  const railHeads = new InstancedMesh(
    railHeadGeometry,
    headMaterial,
    Math.max(railPoses.length, 1),
  );
  railHeads.name = "warmwat-rail-lamp-heads";
  railHeads.frustumCulled = false;

  const lampGlows = new InstancedMesh(glowGeometry, glowMaterial, lampCap);
  lampGlows.name = "warmwat-lamp-glows";
  lampGlows.frustumCulled = false;
  lampGlows.renderOrder = 3;
  lampGlows.visible = false;

  group.add(lanterns, glows, posts, heads, railPosts, railHeads, lampGlows);

  const dummy = new Object3D();
  const tint = new Color();
  const lights: PointLight[] = [];
  const lightCount = pointLightBudget(host.quality);
  for (let i = 0; i < lightCount; i += 1) {
    const light = new PointLight(0xffb15a, 0, 36, 1.6);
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
      vy: 2.6,
      seed: hash01(i, 3),
      scale: 1,
      western: false,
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
  const up = new Vector3(0, 1, 0);
  for (let i = 0; i < entrancePoses.length; i += 1) {
    const pose = entrancePoses[i];
    if (!pose) continue;
    posePos.set(pose.x, pose.y, pose.z);
    poseQuat.setFromAxisAngle(up, pose.yaw);
    poseMatrix.compose(posePos, poseQuat, poseScale);
    posts.setMatrixAt(i, poseMatrix);
    heads.setMatrixAt(i, poseMatrix);
  }
  for (let i = 0; i < railPoses.length; i += 1) {
    const pose = railPoses[i];
    if (!pose) continue;
    posePos.set(pose.x, pose.y, pose.z);
    poseQuat.identity();
    poseMatrix.compose(posePos, poseQuat, poseScale);
    railPosts.setMatrixAt(i, poseMatrix);
    railHeads.setMatrixAt(i, poseMatrix);
  }
  posts.count = entrancePoses.length;
  heads.count = entrancePoses.length;
  railPosts.count = railPoses.length;
  railHeads.count = railPoses.length;
  lampGlows.count = lampPoses.length;
  posts.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  railPosts.instanceMatrix.needsUpdate = true;
  railHeads.instanceMatrix.needsUpdate = true;

  let eventActive = false;
  let eventAge = 0;
  let spawnSerial = 0;
  let floatersLive = false;

  const faceCamera = (x: number, y: number, z: number, size: number) => {
    dummy.position.set(x, y, z);
    dummy.quaternion.copy(host.camera.quaternion);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
  };

  const setLampsVisible = (visible: boolean, intensity: number) => {
    posts.visible = visible;
    heads.visible = visible;
    railPosts.visible = visible;
    railHeads.visible = visible;
    lampGlows.visible = visible;
    if (!visible) {
      for (const light of lights) light.intensity = 0;
      return;
    }
    headMaterial.emissiveIntensity = 0.45 + intensity * 1.7;
    glowMaterial.opacity = 0.55 + intensity * 0.35;
    for (let i = 0; i < lights.length; i += 1) {
      const light = lights[i];
      const pose =
        lampPoses[
          Math.floor((i + 0.5) * (lampPoses.length / Math.max(lights.length, 1)))
        ];
      if (!light) continue;
      if (!visible || !pose) {
        light.intensity = 0;
        continue;
      }
      light.position.set(
        pose.x,
        pose.y + (pose.kind === "rail" ? RAIL_HEAD_Y : ENTRANCE_HEAD_Y),
        pose.z,
      );
      light.intensity = 1.35 * intensity;
    }
  };

  const releaseLanterns = () => {
    host.sound("lantern");
    eventActive = true;
    eventAge = 0;
    floatersLive = true;
    lanterns.visible = true;
    glows.visible = true;
    const waterSeats = collectWaterSeats(host, waterCap);

    for (let i = 0; i < skyCap; i += 1) {
      const floater = floaters[i];
      if (!floater) continue;
      const spawn = skySpawnPoint(host, spawnSerial + i);
      floater.alive = true;
      floater.kind = "sky";
      floater.age = 0;
      floater.delay = i * 0.045 + hash01(i, 8) * 0.12;
      floater.x = spawn.x;
      floater.y = spawn.y;
      floater.z = spawn.z;
      floater.vy = 6.1 + hash01(i, 12) * 1.8;
      floater.seed = hash01(spawnSerial + i, 14);
      floater.scale = 2.55 + hash01(i, 16) * 0.55;
      floater.western = spawn.x >= WEST_APPROACH_X;
    }

    for (let i = 0; i < waterCap; i += 1) {
      const floater = floaters[skyCap + i];
      if (!floater) continue;
      const seat = waterSeats[i];
      if (!seat || !host.isWater(seat.x, seat.z)) {
        floater.alive = false;
        continue;
      }
      floater.alive = true;
      floater.kind = "water";
      floater.age = 0;
      floater.delay = 0.25 + i * 0.04;
      floater.x = seat.x;
      floater.y = host.waterY + 0.18;
      floater.z = seat.z;
      floater.vy = 0;
      floater.seed = hash01(spawnSerial + i, 21);
      floater.scale = 0.72 + hash01(i, 18) * 0.22;
      floater.western = false;
    }
    spawnSerial += 17;
  };

  const unsubscribe = host.on((event) => {
    if (event === "lanterns") releaseLanterns();
  });

  setLampsVisible(host.mood.lamps > 0.001, host.mood.lamps);

  return {
    update(time: number, dt: number) {
      if (!cameraNearAngkor(host)) {
        group.visible = false;
        for (const light of lights) light.intensity = 0;
        return;
      }
      group.visible = true;

      const lamps = host.mood.lamps;
      let living = 0;
      const step = Math.max(0, dt);
      if (eventActive) eventAge += step;

      if (floatersLive) {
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

          const fadeIn = smoothstep(0, 0.55, t);
          const fadeOut = 1 - smoothstep(28, 36, t);
          const envelope = fadeIn * fadeOut * floater.scale;
          if (envelope < 0.02 || t > 36) {
            floater.alive = false;
            hideInstance(lanterns, i, dummy);
            hideInstance(glows, i, dummy);
            continue;
          }

          living += 1;
          const flicker = 0.94 + 0.06 * Math.sin(time * 3.1 + floater.seed * 30);
          let x = floater.x;
          let y = floater.y;
          let z = floater.z;
          if (floater.kind === "sky") {
            x =
              floater.x +
              Math.sin(t * 0.55 + floater.seed * 40) * 0.7 * Math.min(1, t) +
              t * 0.22;
            y = floater.y + floater.vy * t;
            z =
              floater.z +
              Math.cos(t * 0.45 + floater.seed * 30) * 0.65 * Math.min(1, t);
            dummy.position.set(x, y, z);
            dummy.rotation.set(
              Math.sin(t * 1.1 + floater.seed * 9) * 0.1,
              floater.seed * 6 + t * 0.15,
              Math.cos(t * 0.9 + floater.seed * 7) * 0.1,
            );
          } else {
            const driftX = Math.sin(time * 0.35 + floater.seed * 8) * 0.28;
            const driftZ = Math.cos(time * 0.28 + floater.seed * 6) * 0.28;
            const nextX = floater.x + driftX;
            const nextZ = floater.z + driftZ;
            if (host.isWater(nextX, nextZ)) {
              x = nextX;
              z = nextZ;
            }
            y = host.waterY + 0.18 + Math.sin(time * 1.4 + floater.seed * 12) * 0.05;
            dummy.position.set(x, y, z);
            dummy.rotation.set(
              Math.sin(time * 0.8 + floater.seed) * 0.06,
              floater.seed * 4,
              Math.cos(time * 0.7 + floater.seed) * 0.06,
            );
          }
          const westernScale = floater.kind === "sky" && floater.western ? 0.28 : 1;
          dummy.scale.setScalar(Math.max(0.05, envelope * flicker * westernScale));
          dummy.updateMatrix();
          lanterns.setMatrixAt(i, dummy.matrix);

          const dist = dummy.position.distanceTo(host.camera.position);
          const glowSize =
            floater.kind === "sky"
              ? envelope * (5.2 + dist * 0.032)
              : envelope * 1.35;
          const glowCap = floater.kind === "sky" && floater.western ? 3.4 : 18;
          faceCamera(x, y + 0.7, z, Math.min(glowCap, Math.max(0.2, glowSize * flicker)));
          glows.setMatrixAt(i, dummy.matrix);
          tint.setRGB(1, 0.9 + floater.seed * 0.08, 0.78);
          lanterns.setColorAt(i, tint);
        }

        lanterns.instanceMatrix.needsUpdate = true;
        glows.instanceMatrix.needsUpdate = true;
        if (lanterns.instanceColor) lanterns.instanceColor.needsUpdate = true;

        if (eventActive && living === 0 && eventAge > 1) {
          eventActive = false;
          floatersLive = false;
          lanterns.visible = false;
          glows.visible = false;
        }
      } else {
        lanterns.visible = false;
        glows.visible = false;
      }

      const lampsOn = lamps > 0.001 || eventActive;
      const lampIntensity = Math.max(lamps, eventActive ? 0.9 : 0);
      setLampsVisible(lampsOn, lampIntensity);

      if (lampGlows.visible) {
        for (let i = 0; i < lampPoses.length; i += 1) {
          const pose = lampPoses[i];
          if (!pose) continue;
          const flicker = 0.94 + 0.06 * Math.sin(time * 3.1 + i * 1.7);
          const dist = Math.hypot(
            pose.x - host.camera.position.x,
            pose.z - host.camera.position.z,
          );
          faceCamera(
            pose.x,
            pose.y + (pose.kind === "rail" ? RAIL_HEAD_Y : ENTRANCE_HEAD_Y),
            pose.z,
            (pose.kind === "rail" ? 0.42 : 0.85 + dist * 0.0035) *
              flicker *
              (0.75 + lampIntensity * 0.35),
          );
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
      railPostGeometry.dispose();
      railHeadGeometry.dispose();
      glowGeometry.dispose();
      glowTexture.dispose();
      lanternMaterial.dispose();
      postMaterial.dispose();
      headMaterial.dispose();
      glowMaterial.dispose();
      lanterns.dispose();
      glows.dispose();
      posts.dispose();
      heads.dispose();
      railPosts.dispose();
      railHeads.dispose();
      lampGlows.dispose();
    },
  };
}
