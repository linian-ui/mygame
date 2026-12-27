import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { DEFAULT_PARAMS, FEEL_PRESETS } from "./params.js";
import { WEAPONS } from "./weapons.js";
import { ANIMATION_CATEGORIES, ANIMATION_META, getAnimationMeta, getAnimationDisplayName } from "./animations.js";
import { BladeTrail, CombatVFXManager } from "./vfx.js";
import {
  postureConfig,
  getEffectiveWeaponSlot,
  getPreferredIdleClip,
  getPreferredMoveClip,
  cachePostureBones,
  revertGracefulPosture,
  applyGracefulPosture
} from "./posture_override.js";
import { initSourceSwitcher, resolveExternalClipName } from "./source_switcher.js";

const params = { ...DEFAULT_PARAMS };

// DOM 引用
const container = document.getElementById("canvas-container");
const worldUiLayer = document.getElementById("world-ui-layer");
const loadingOverlay = document.getElementById("loading-overlay");
const loadingText = document.getElementById("loading-text");
const loadingBar = document.getElementById("loading-bar");

const weaponStripEl = document.getElementById("weapon-strip");
const hudWeaponName = document.getElementById("hud-weapon-name");
const hudWeaponCat = document.getElementById("hud-weapon-cat");
const hudWeaponDesc = document.getElementById("hud-weapon-desc");
const hudCurrentAnim = document.getElementById("hud-current-anim");
const hudTotalDmg = document.getElementById("hud-total-dmg");
const comboBanner = document.getElementById("combo-banner");
const comboCountEl = document.getElementById("combo-count");
const comboLabelEl = document.getElementById("combo-label");

// Three.js 场景、渲染器与灯光
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111621);
scene.fog = new THREE.FogExp2(0x111621, 0.024);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
container.appendChild(renderer.domElement);

// 灯光布置（暖主光 + 冷天空半球光 + 轮廓背光，突出素体骨骼肌肉体积感）
const hemiLight = new THREE.HemisphereLight(0xbfd8ff, 0x262b36, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
sunLight.position.set(11, 18, 10);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 48;
const d = 16;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.05);
rimLight.position.set(-12, 8, -12);
scene.add(rimLight);

// 搭建圆形石质武道竞技场
const ARENA_RADIUS = 13.5;
function buildArena() {
  const arenaGroup = new THREE.Group();

  // 程序化细腻石板纹理（不依赖外部贴图、不用廉价网格线）
  const texCanvas = document.createElement("canvas");
  texCanvas.width = 512;
  texCanvas.height = 512;
  const ctx = texCanvas.getContext("2d");
  ctx.fillStyle = "#222936";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    const v = 28 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${v + 12}, ${v + 18}, ${v + 28}, 0.24)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
  ctx.lineWidth = 2;
  for (let r = 80; r <= 240; r += 80) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const floorTex = new THREE.CanvasTexture(texCanvas);
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3, 3);

  const floorGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.6, 0.6, 64);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.82,
    metalness: 0.12
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.3;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  // 外圈青铜嵌环与石柱（提供移动与镜头旋转时的空间参照）
  const trimGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.32, ARENA_RADIUS - 0.08, 64);
  trimGeo.rotateX(-Math.PI / 2);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.42,
    metalness: 0.68
  });
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.position.y = 0.01;
  trim.receiveShadow = true;
  arenaGroup.add(trim);

  const centerRingGeo = new THREE.RingGeometry(2.6, 2.72, 48);
  centerRingGeo.rotateX(-Math.PI / 2);
  const centerRing = new THREE.Mesh(centerRingGeo, trimMat);
  centerRing.position.y = 0.01;
  arenaGroup.add(centerRing);

  const pillarGeo = new THREE.BoxGeometry(0.95, 4.2, 0.95);
  const pillarCapGeo = new THREE.BoxGeometry(1.18, 0.3, 1.18);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x2a3241,
    roughness: 0.72,
    metalness: 0.18
  });

  const pillarCount = 8;
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + Math.PI / 8;
    const dist = ARENA_RADIUS + 0.15;
    const pGroup = new THREE.Group();
    pGroup.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    pGroup.lookAt(0, 0, 0);

    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.y = 2.1;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    pGroup.add(pillar);

    const cap = new THREE.Mesh(pillarCapGeo, trimMat);
    cap.position.y = 4.25;
    cap.castShadow = true;
    pGroup.add(cap);

    arenaGroup.add(pGroup);
  }

  scene.add(arenaGroup);
}
buildArena();

// 特效系统
const bladeTrail = new BladeTrail(scene, 18);
const bladeTrailLeft = new BladeTrail(scene, 14);
const vfx = new CombatVFXManager(scene, worldUiLayer);

// 全局资产与状态
const gltfLoader = new GLTFLoader();
let baseMannequinScene = null;
const clipMap = new Map();
const allClipNames = [];
const weaponTemplateCache = new Map();

let sparringAiEnabled = false;
let totalDamageDealt = 0;
let comboCounter = 0;
let comboResetTimer = 0;
let hitstopTimer = 0;
let cameraShakeTimer = 0;
let cameraShakeAmp = 0;

// 锁定环模型
const lockRingGeo = new THREE.RingGeometry(0.58, 0.7, 32);
lockRingGeo.rotateX(-Math.PI / 2);
const lockRingMat = new THREE.MeshBasicMaterial({
  color: 0xf59e0b,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.88
});
const lockRingMesh = new THREE.Mesh(lockRingGeo, lockRingMat);
lockRingMesh.position.y = 0.03;
lockRingMesh.visible = false;
scene.add(lockRingMesh);

// 玩家对象
const player = {
  root: new THREE.Group(),
  model: null,
  mixer: null,
  actions: new Map(),
  activeAction: null,
  activeClipName: "",
  handR: null,
  handL: null,
  rightWeaponMount: null,
  leftWeaponMount: null,
  bladeBaseR: null,
  bladeTipR: null,
  bladeBaseL: null,
  bladeTipL: null,
  weaponIndex: 0,
  weapon: WEAPONS[0],

  state: "locomotion", // locomotion | attack | skill | dodge | guard | jump | preview
  stateTime: 0,
  stateDuration: 0,
  comboIndex: 0,
  comboQueued: false,
  currentAttackCfg: null,
  hitTriggeredSteps: new Set(),
  skillCooldown: 0,
  guardTimer: 0,
  vy: 0,
  onGround: true,
  facingYaw: 0,
  moveVelocity: new THREE.Vector3(),
  dashDir: new THREE.Vector3(),
  dashSpeed: 0,
  lockedEnemy: null
};
scene.add(player.root);

// 敌人列表
const enemies = [];

// 去除骨骼动画中水平方向的 Root 漂移，保证移动距离完全由手感参数精准控制
function sanitizeClipInPlace(clip) {
  for (const track of clip.tracks) {
    if (track.name === "root.position") {
      const vals = track.values;
      for (let i = 0; i < vals.length; i += 3) {
        vals[i] = 0;
        vals[i + 2] = 0;
      }
    }
  }
  return clip;
}

// 美化素体材质（做成类似 UE5 标准假人的高级哑光钛灰 + 关节深色质感）
function styleMannequinMaterials(rootObj, tintHex = 0xd8dee9, emissiveHex = 0x000000) {
  rootObj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        child.material = child.material.clone();
        child.material.color = new THREE.Color(tintHex);
        child.material.roughness = 0.46;
        child.material.metalness = 0.24;
        if (child.material.emissive) {
          child.material.emissive = new THREE.Color(emissiveHex);
        }
      }
    }
  });
}

// 支持一键切换的同骨架 CC0 角色素体列表（均与 85 个 UAL 骨骼动作 100% 兼容）
const CHARACTER_BODIES = [
  { id: "mannequin_f", label: "纯白女偶", file: "./assets/characters/mannequin_female.glb", isTextured: false, tintHex: 0xf1f5f9 },
  { id: "mannequin", label: "纯白男偶", file: "./assets/characters/mannequin_base.glb", isTextured: false, tintHex: 0xe2e8f0 },
  { id: "female", label: "写实女素体", file: "./assets/characters/female_base.glb", isTextured: true },
  { id: "male", label: "写实男素体", file: "./assets/characters/male_base.glb", isTextured: true }
];
const bodyTemplateCache = new Map();
let currentBodyIndex = 0;
let bodySwitchToken = 0;
let sourceSwitcher = null;
let refreshAnimBrowser = null;

function loadGLB(url) {
  return new Promise((resolve, reject) => {
    gltfLoader.load(url, resolve, undefined, reject);
  });
}

async function getBodyTemplate(bodyCfg) {
  if (bodyCfg.id === "mannequin" && baseMannequinScene) {
    return baseMannequinScene;
  }
  if (bodyTemplateCache.has(bodyCfg.file)) {
    return bodyTemplateCache.get(bodyCfg.file);
  }
  const gltf = await loadGLB(bodyCfg.file);
  bodyTemplateCache.set(bodyCfg.file, gltf.scene);
  return gltf.scene;
}

async function switchPlayerBody(index, { equip = true } = {}) {
  const safeIdx = ((index % CHARACTER_BODIES.length) + CHARACTER_BODIES.length) % CHARACTER_BODIES.length;
  const bodyCfg = CHARACTER_BODIES[safeIdx];
  const myToken = ++bodySwitchToken;

  const tpl = await getBodyTemplate(bodyCfg);
  if (myToken !== bodySwitchToken) return;

  const wasExternal = Boolean(player.externalProfile);
  const prevClip = player.activeClipName;
  const prevState = player.state;
  const prevTime = player.activeAction ? player.activeAction.time : 0;

  // 先清理旧素体与旧骨骼状态
  revertGracefulPosture(player.postureBones);
  if (player.mixer) {
    player.mixer.stopAllAction();
  }
  if (player.model) {
    player.root.remove(player.model);
  }
  player.externalProfile = null;
  player.actions.clear();
  player.activeAction = null;
  player.rightWeaponMount = null;
  player.leftWeaponMount = null;
  player.bladeBaseR = null;
  player.bladeTipR = null;
  player.bladeBaseL = null;
  player.bladeTipL = null;
  player.handR = null;
  player.handL = null;

  const newModel = SkeletonUtils.clone(tpl);
  if (bodyCfg.isTextured) {
    newModel.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  } else {
    styleMannequinMaterials(newModel, bodyCfg.tintHex ?? 0xe2e8f0, 0x000000);
  }

  newModel.traverse((n) => {
    if (n.name === "hand_r") player.handR = n;
    if (n.name === "hand_l") player.handL = n;
  });

  player.model = newModel;
  player.root.add(newModel);
  player.postureBones = cachePostureBones(newModel);
  player.mixer = new THREE.AnimationMixer(newModel);
  currentBodyIndex = safeIdx;

  // 同步按钮显示
  const topBtn = document.getElementById("btn-switch-body");
  if (topBtn) {
    topBtn.textContent = `素体：${bodyCfg.label}`;
  }
  document.querySelectorAll("[data-body-idx]").forEach((btn) => {
    btn.classList.toggle("primary", parseInt(btn.dataset.bodyIdx, 10) === safeIdx);
  });

  if (wasExternal) {
    sourceSwitcher?.markMainActive();
    refreshAnimBrowser?.();
  }

  if (equip) {
    await equipWeapon(player.weaponIndex);
    if (!wasExternal && prevState === "preview" && prevClip) {
      player.state = "preview";
      playPlayerClip(prevClip, {
        loop: previewCtrl.loop,
        speed: previewCtrl.speed,
        fade: 0.05,
        forceRestart: true
      });
      if (player.activeAction) {
        player.activeAction.time = prevTime;
        player.activeAction.paused = previewCtrl.paused;
        player.mixer.update(0);
      }
    }
  }
}

// 切换到全网素材库中的任意外部来源角色及其配套原生动作（可随时一键恢复主力素体）
async function activateExternalCharacter({ row, sceneTemplate, profile }) {
  ++bodySwitchToken;
  revertGracefulPosture(player.postureBones);
  if (player.mixer) {
    player.mixer.stopAllAction();
  }
  if (player.model) {
    player.root.remove(player.model);
  }
  bladeTrail.stop();
  bladeTrailLeft.stop();
  player.actions.clear();
  player.activeAction = null;
  player.rightWeaponMount = null;
  player.leftWeaponMount = null;
  player.bladeBaseR = null;
  player.bladeTipR = null;
  player.bladeBaseL = null;
  player.bladeTipL = null;
  player.handR = null;
  player.handL = null;
  player.postureBones = null;

  const cloned = SkeletonUtils.clone(sceneTemplate);
  player.model = cloned;
  player.root.add(cloned);
  player.externalProfile = profile;
  player.mixer = new THREE.AnimationMixer(cloned);
  player.state = "locomotion";

  const topBtn = document.getElementById("btn-switch-body");
  if (topBtn) {
    topBtn.textContent = `来源：${row.provider}`;
  }
  refreshAnimBrowser?.();
  playPlayerClip(profile.slots.idle || profile.clipNames[0] || "", {
    loop: true,
    speed: 1.0,
    fade: 0.08,
    forceRestart: true
  });
}

async function getWeaponTemplate(url) {
  if (weaponTemplateCache.has(url)) {
    return weaponTemplateCache.get(url);
  }
  const gltf = await loadGLB(url);
  weaponTemplateCache.set(url, gltf.scene);
  return gltf.scene;
}

// 统一归一化武器长度并对齐握柄支点，附带刀根与刀尖采样点
function buildNormalizedWeaponMount(templateScene, slotCfg) {
  const holder = new THREE.Group();
  const model = templateScene.clone(true);

  model.traverse((c) => {
    if (c.isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
      if (c.material) {
        c.material = c.material.clone();
        c.material.roughness = Math.min(0.55, c.material.roughness ?? 0.5);
        c.material.metalness = Math.max(0.35, c.material.metalness ?? 0.35);
      }
    }
  });

  // 先测量原始包围盒
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const desiredLen = slotCfg.targetLength * params.weaponScaleMul;
  const scaleFactor = desiredLen / maxDim;
  model.scale.multiplyScalar(scaleFactor);

  model.updateMatrixWorld(true);
  box.setFromObject(model);
  const center = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  if (slotCfg.isShield) {
    model.position.set(-center.x, -center.y, -center.z);
  } else if (slotCfg.isPistol) {
    const gripX = box.min.x + size.x * 0.26;
    const gripY = box.min.y + size.y * 0.32;
    model.position.set(-gripX, -gripY, -center.z);
  } else {
    // 握柄对齐到局部原点 (0,0,0)，刀尖沿 +Y 延伸
    const gripY = box.min.y + size.y * (slotCfg.gripRatio ?? 0.18);
    model.position.set(-center.x, -gripY, -center.z);
  }
  holder.add(model);

  const bladeBase = new THREE.Object3D();
  const bladeTip = new THREE.Object3D();
  bladeBase.position.set(0, desiredLen * 0.16, 0);
  bladeTip.position.set(0, desiredLen * 0.92, 0);
  holder.add(bladeBase);
  holder.add(bladeTip);

  if (slotCfg.pos) {
    holder.position.set(slotCfg.pos[0], slotCfg.pos[1], slotCfg.pos[2]);
  }
  if (slotCfg.rotDeg) {
    holder.rotation.set(
      THREE.MathUtils.degToRad(slotCfg.rotDeg[0]),
      THREE.MathUtils.degToRad(slotCfg.rotDeg[1]),
      THREE.MathUtils.degToRad(slotCfg.rotDeg[2])
    );
  }

  return { holder, bladeBase, bladeTip };
}

// 切换并挂载武器到素体左右手骨骼
let equipToken = 0;
async function equipWeapon(index) {
  const myToken = ++equipToken;
  const weapon = WEAPONS[index];
  if (!weapon || !player.handR) return;

  player.weaponIndex = index;
  player.weapon = weapon;
  player.comboIndex = 0;
  bladeTrail.setColors(weapon.trailColor, weapon.accentColor);
  bladeTrailLeft.setColors(weapon.trailColor, weapon.accentColor);

  // UI 更新
  document.querySelectorAll(".weapon-pill").forEach((el, idx) => {
    el.classList.toggle("active", idx === index);
  });
  hudWeaponName.textContent = weapon.name;
  hudWeaponCat.textContent = weapon.category;
  hudWeaponDesc.textContent = weapon.desc;
  document.getElementById("lbl-skill").textContent = weapon.skill.name.slice(0, 2);

  // 清理旧挂载
  if (player.rightWeaponMount) {
    player.handR.remove(player.rightWeaponMount);
    player.rightWeaponMount = null;
    player.bladeBaseR = null;
    player.bladeTipR = null;
  }
  if (player.leftWeaponMount && player.handL) {
    player.handL.remove(player.leftWeaponMount);
    player.leftWeaponMount = null;
    player.bladeBaseL = null;
    player.bladeTipL = null;
  }

  if (weapon.rightHand) {
    const tpl = await getWeaponTemplate(weapon.rightHand.file);
    if (myToken !== equipToken) return;
    const mounted = buildNormalizedWeaponMount(tpl, getEffectiveWeaponSlot(weapon.id, "rightHand", weapon.rightHand));
    player.handR.add(mounted.holder);
    player.rightWeaponMount = mounted.holder;
    player.bladeBaseR = mounted.bladeBase;
    player.bladeTipR = mounted.bladeTip;
  }

  if (weapon.leftHand && player.handL) {
    const tplL = await getWeaponTemplate(weapon.leftHand.file);
    if (myToken !== equipToken) return;
    const mountedL = buildNormalizedWeaponMount(tplL, getEffectiveWeaponSlot(weapon.id, "leftHand", weapon.leftHand));
    player.handL.add(mountedL.holder);
    player.leftWeaponMount = mountedL.holder;
    if (weapon.leftHand.isBlade) {
      player.bladeBaseL = mountedL.bladeBase;
      player.bladeTipL = mountedL.bladeTip;
    }
  }

  if (player.state === "locomotion") {
    playPlayerClip(getPreferredIdleClip(weapon), { loop: true, speed: 1.0 });
  }
}

// 动作库详细预览状态
const previewCtrl = {
  paused: false,
  loop: true,
  speed: 1.0,
  closeUp: false,
  autoOrbit: false,
  scrubbing: false,
  wasPausedBeforeScrub: false,
  savedCamDist: null,
  savedCamPitch: null,
  filteredClips: []
};

function updateAnimDetailCard(clipName) {
  const titleEl = document.getElementById("anim-detail-title");
  if (!titleEl) return;
  const meta = getAnimationMeta(clipName);
  titleEl.textContent = meta.zh;
  const catEl = document.getElementById("anim-detail-cat");
  const loopEl = document.getElementById("anim-detail-loop");
  const descEl = document.getElementById("anim-detail-desc");
  const idEl = document.getElementById("anim-detail-id");
  if (catEl) catEl.textContent = meta.catLabel;
  if (loopEl) loopEl.textContent = meta.loop ? "循环动作" : "单次动作";
  if (descEl) descEl.textContent = meta.desc;
  if (idEl) idEl.textContent = meta.id;
}

// 播放并平滑融合玩家骨骼动作
function playPlayerClip(clipName, { loop = true, speed = 1.0, fade = params.blendDuration, forceRestart = false } = {}) {
  if (!player.mixer) return 0.6;
  const activeMap = player.externalProfile ? player.externalProfile.clipMap : clipMap;
  const fallback = player.externalProfile
    ? resolveExternalClipName(player.externalProfile, clipName)
    : (clipMap.has(clipName) ? clipName : "Idle_Loop");
  let action = player.actions.get(fallback);
  if (!action) {
    const clip = activeMap.get(fallback);
    if (!clip) return 0.6;
    action = player.mixer.clipAction(clip);
    player.actions.set(fallback, action);
  }

  if (player.activeAction === action && !forceRestart && loop) {
    action.paused = false;
    action.setEffectiveTimeScale(speed);
    return action.getClip().duration / Math.max(0.1, speed);
  }

  action.enabled = true;
  action.paused = false;
  action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  action.clampWhenFinished = !loop;
  action.setEffectiveTimeScale(speed);

  if (forceRestart || !loop || player.activeAction !== action) {
    action.reset();
  }

  if (player.activeAction && player.activeAction !== action) {
    player.activeAction.crossFadeTo(action, fade, false);
  }
  action.play();

  player.activeAction = action;
  player.activeClipName = fallback;
  hudCurrentAnim.textContent = getAnimationDisplayName(fallback);
  updateAnimDetailCard(fallback);

  document.querySelectorAll(".anim-chip").forEach((chip) => {
    chip.classList.toggle("playing", chip.dataset.clip === fallback);
  });

  return action.getClip().duration / Math.max(0.1, speed);
}

// 创建带骨骼动画与头顶血条的假人对手
async function spawnEnemyDummy({ name, pos, maxHp, isSparring, weaponFile, shieldFile, tint }) {
  const cloned = SkeletonUtils.clone(baseMannequinScene);
  styleMannequinMaterials(cloned, tint, 0x000000);

  const root = new THREE.Group();
  root.position.copy(pos);
  root.add(cloned);
  scene.add(root);

  let handR = null;
  let handL = null;
  const meshes = [];
  cloned.traverse((n) => {
    if (n.name === "hand_r") handR = n;
    if (n.name === "hand_l") handL = n;
    if (n.isMesh) meshes.push(n);
  });

  if (weaponFile && handR) {
    const tpl = await getWeaponTemplate(weaponFile);
    const m = buildNormalizedWeaponMount(tpl, {
      targetLength: 1.1,
      gripRatio: 0.17,
      pos: [-0.028, 0.082, 0.01],
      rotDeg: [90, 0, 0]
    });
    handR.add(m.holder);
  }
  if (shieldFile && handL) {
    const tplS = await getWeaponTemplate(shieldFile);
    const ms = buildNormalizedWeaponMount(tplS, {
      targetLength: 0.72,
      pos: [-0.055, 0.06, 0.0],
      rotDeg: [0, -90, 90],
      isShield: true
    });
    handL.add(ms.holder);
  }

  const mixer = new THREE.AnimationMixer(cloned);
  const actions = new Map();
  function playClip(nameKey, loop = true, speed = 1.0) {
    const clip = clipMap.get(nameKey) || clipMap.get("Idle_Loop");
    if (!clip) return 0.6;
    let act = actions.get(clip.name);
    if (!act) {
      act = mixer.clipAction(clip);
      actions.set(clip.name, act);
    }
    if (enemy.activeAction === act && loop) return clip.duration / speed;
    act.enabled = true;
    act.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    act.clampWhenFinished = !loop;
    act.setEffectiveTimeScale(speed);
    act.reset();
    if (enemy.activeAction && enemy.activeAction !== act) {
      enemy.activeAction.crossFadeTo(act, 0.12, false);
    }
    act.play();
    enemy.activeAction = act;
    return clip.duration / speed;
  }

  // 头顶 UI
  const hudEl = document.createElement("div");
  hudEl.className = "enemy-hud";
  hudEl.innerHTML = `
    <div class="enemy-name"><span class="lock-dot"></span><span>${name}</span></div>
    <div class="enemy-hp-track"><div class="enemy-hp-fill"></div></div>
    <div class="enemy-warn">⚡ 黄光破绽 · 可弹反!</div>
  `;
  worldUiLayer.appendChild(hudEl);

  // 脚下黄光预警圈
  const warnGeo = new THREE.RingGeometry(0.7, 0.92, 32);
  warnGeo.rotateX(-Math.PI / 2);
  const warnMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85
  });
  const warnRing = new THREE.Mesh(warnGeo, warnMat);
  warnRing.position.y = 0.04;
  warnRing.visible = false;
  root.add(warnRing);

  const enemy = {
    name,
    root,
    spawnPos: pos.clone(),
    mixer,
    activeAction: null,
    playClip,
    meshes,
    baseTint: new THREE.Color(tint),
    flashTimer: 0,
    hp: maxHp,
    maxHp,
    dead: false,
    isSparring,
    aiState: "idle", // idle | chase | telegraph | swing | stagger | dead
    aiTimer: 1.5,
    knockVel: new THREE.Vector3(),
    hudEl,
    hpFillEl: hudEl.querySelector(".enemy-hp-fill"),
    warnRing
  };

  enemy.root.lookAt(0, 0, 0);
  enemy.playClip(shieldFile ? "Idle_Shield_Loop" : "Sword_Idle", true, 1.0);
  enemies.push(enemy);
  return enemy;
}

// 寻找最近敌人
function findNearestEnemy(maxDist = 14) {
  let best = null;
  let bestD = maxDist;
  for (const e of enemies) {
    if (e.dead) continue;
    const dist = e.root.position.distanceTo(player.root.position);
    if (dist < bestD) {
      bestD = dist;
      best = e;
    }
  }
  return best;
}

// 对敌人造成伤害、受击闪白、顿帧、震屏与击退
function applyHitToEnemy(enemy, { dmg, hitstop = 1.0, knockback = 0.8, heavyHit = false, label = "" }) {
  if (enemy.dead) return;

  const isCrit = Math.random() < (heavyHit ? 0.48 : 0.25);
  const finalDmg = Math.round(dmg * (isCrit ? 1.55 : 1.0) * (0.94 + Math.random() * 0.12));
  enemy.hp = Math.max(0, enemy.hp - finalDmg);
  enemy.hpFillEl.style.width = `${(enemy.hp / enemy.maxHp) * 100}%`;

  totalDamageDealt += finalDmg;
  hudTotalDmg.textContent = totalDamageDealt.toLocaleString();

  comboCounter += 1;
  comboResetTimer = 3.2;
  comboCountEl.textContent = `${comboCounter} HIT`;
  comboLabelEl.textContent = label || (heavyHit ? "重击破防" : "灵动连斩");
  comboBanner.classList.add("visible");

  // 受击闪白
  enemy.flashTimer = 0.11;
  for (const m of enemy.meshes) {
    if (m.material && m.material.emissive) {
      m.material.emissive.setHex(0x8899aa);
    }
  }

  // 击退向量
  const pushDir = enemy.root.position.clone().sub(player.root.position);
  pushDir.y = 0;
  if (pushDir.lengthSq() < 0.001) pushDir.set(0, 0, -1);
  pushDir.normalize();
  enemy.knockVel.copy(pushDir).multiplyScalar(knockback * 4.6);

  // 命中位置特效与跳字
  const hitPos = enemy.root.position.clone();
  hitPos.y += 1.15;
  vfx.spawnHitSparks(hitPos, player.weapon.trailColor, heavyHit);
  vfx.spawnDamageNumber(hitPos, finalDmg, isCrit, label);

  // 顿帧与镜头微震
  if (params.hitstopMs > 0) {
    hitstopTimer = Math.max(hitstopTimer, (params.hitstopMs / 1000) * hitstop);
  }
  if (params.cameraShake > 0) {
    cameraShakeTimer = 0.14;
    cameraShakeAmp = params.cameraShake * (heavyHit ? 1.45 : 0.85);
  }

  enemy.warnRing.visible = false;
  enemy.hudEl.classList.remove("telegraph");

  if (enemy.hp <= 0) {
    enemy.dead = true;
    enemy.aiState = "dead";
    enemy.aiTimer = 2.2;
    enemy.playClip("Death01", false, 1.05);
  } else {
    enemy.aiState = "stagger";
    enemy.aiTimer = heavyHit ? 0.85 : 0.52;
    enemy.playClip(heavyHit ? "Hit_Knockback" : (comboCounter % 2 === 0 ? "Hit_Head" : "Hit_Chest"), false, 1.25);
  }
}

// 触发普攻连招
function triggerAttack() {
  if (player.state === "dodge") return;

  if (player.state === "attack") {
    // 连招预输入缓冲
    if (player.stateTime > player.stateDuration * 0.26) {
      player.comboQueued = true;
    }
    return;
  }
  if (player.state === "skill") return;

  startComboStep(player.comboIndex);
}

function startComboStep(stepIdx) {
  const combos = player.weapon.combos;
  const idx = stepIdx % combos.length;
  const cfg = combos[idx];

  player.state = "attack";
  player.comboIndex = (idx + 1) % combos.length;
  player.comboQueued = false;
  player.currentAttackCfg = cfg;
  player.hitTriggeredSteps.clear();
  player.stateTime = 0;

  // 自动转向锁定敌人或最近敌人
  const target = player.lockedEnemy && !player.lockedEnemy.dead
    ? player.lockedEnemy
    : (params.autoLock ? findNearestEnemy(player.weapon.isRanged ? 12 : 5.2) : null);

  if (target) {
    const dx = target.root.position.x - player.root.position.x;
    const dz = target.root.position.z - player.root.position.z;
    player.facingYaw = Math.atan2(dx, dz);
  } else if (inputState.moveLen > 0.15) {
    player.facingYaw = getWorldMoveAngle();
  }

  // 出刀突进脉冲
  const forward = new THREE.Vector3(Math.sin(player.facingYaw), 0, Math.cos(player.facingYaw));
  let lungeDist = params.lungeDistance * (cfg.lunge ?? 1.0);
  if (target && lungeDist > 0) {
    const distToTarget = target.root.position.distanceTo(player.root.position);
    lungeDist = Math.min(lungeDist, Math.max(0, distToTarget - 1.15));
  }
  player.dashDir.copy(forward);
  player.dashSpeed = lungeDist * 4.2;

  const finalSpeed = cfg.speed * params.attackSpeed;
  const clipDur = playPlayerClip(cfg.clip, {
    loop: false,
    speed: finalSpeed,
    fade: Math.min(params.blendDuration, 0.09),
    forceRestart: true
  });
  player.stateDuration = Math.max(0.24, clipDur * 0.86);

  if (!player.weapon.isRanged) {
    bladeTrail.start();
    if (player.bladeTipL) bladeTrailLeft.start();
  }

  document.getElementById("lbl-combo-step").textContent = `连招 ${idx + 1}/${combos.length}`;
}

// 触发武器战技（若敌人在黄光预警中还能直接触发战技破招）
function triggerSkill() {
  if (player.skillCooldown > 0 || player.state === "dodge") return;

  const skill = player.weapon.skill;
  player.skillCooldown = skill.cooldown;
  player.state = "skill";
  player.currentAttackCfg = skill;
  player.hitTriggeredSteps.clear();
  player.comboQueued = false;
  player.stateTime = 0;

  const target = player.lockedEnemy && !player.lockedEnemy.dead
    ? player.lockedEnemy
    : findNearestEnemy(player.weapon.isRanged ? 13 : 6.8);

  if (target) {
    const dx = target.root.position.x - player.root.position.x;
    const dz = target.root.position.z - player.root.position.z;
    player.facingYaw = Math.atan2(dx, dz);
  }

  const forward = new THREE.Vector3(Math.sin(player.facingYaw), 0, Math.cos(player.facingYaw));
  let lungeDist = (skill.lunge ?? 2.0) * Math.max(0.75, params.lungeDistance / 1.35);
  if (target && lungeDist > 0) {
    const distToTarget = target.root.position.distanceTo(player.root.position);
    lungeDist = Math.min(lungeDist, Math.max(0, distToTarget - 1.1));
  }
  player.dashDir.copy(forward);
  player.dashSpeed = lungeDist * 4.5;

  const finalSpeed = skill.speed * params.attackSpeed;
  const clipDur = playPlayerClip(skill.clip, {
    loop: false,
    speed: finalSpeed,
    fade: 0.08,
    forceRestart: true
  });
  player.stateDuration = Math.max(0.32, clipDur * 0.9);

  if (!player.weapon.isRanged) {
    bladeTrail.start();
    if (player.bladeTipL) bladeTrailLeft.start();
  }
}

// 触发闪避 / 战术滑铲（支持随时打断攻击后摇）
function triggerDodge() {
  if (player.state === "dodge") return;
  if ((player.state === "attack" || player.state === "skill") && !params.dodgeCancel) return;

  bladeTrail.stop();
  bladeTrailLeft.stop();

  // 检查是否触发极限闪避（陪练假人正处于出刀预警）
  for (const e of enemies) {
    if (!e.dead && e.aiState === "telegraph" && e.root.position.distanceTo(player.root.position) < 3.6) {
      vfx.spawnDamageNumber(player.root.position.clone().add(new THREE.Vector3(0, 1.6, 0)), 0, true, "极限闪避");
      hitstopTimer = 0.06;
    }
  }

  if (inputState.moveLen > 0.15) {
    player.facingYaw = getWorldMoveAngle();
  }

  player.state = "dodge";
  player.stateTime = 0;
  player.comboQueued = false;
  player.dashDir.set(Math.sin(player.facingYaw), 0, Math.cos(player.facingYaw));
  player.dashSpeed = params.moveSpeed * 2.15;

  const dodgeClip = player.weapon.dodgeClip || "Roll";
  const dur = playPlayerClip(dodgeClip, {
    loop: false,
    speed: 1.42,
    fade: 0.06,
    forceRestart: true
  });
  player.stateDuration = Math.min(0.46, Math.max(0.32, dur * 0.78));
  vfx.spawnDodgePulse(player.root.position, player.weapon.trailColor);
}

// 触发格挡 / 极限弹反（黄光瞬间按下直接弹反反击！）
function triggerGuard() {
  if (player.state === "dodge") return;
  bladeTrail.stop();
  bladeTrailLeft.stop();

  // 检测周围是否有黄光预警敌人 -> 触发《绝区零》式黄光弹反！
  for (const e of enemies) {
    if (!e.dead && (e.aiState === "telegraph" || e.aiState === "swing") && e.root.position.distanceTo(player.root.position) < 3.8) {
      const dx = e.root.position.x - player.root.position.x;
      const dz = e.root.position.z - player.root.position.z;
      player.facingYaw = Math.atan2(dx, dz);

      player.state = "attack";
      player.stateTime = 0;
      player.stateDuration = 0.48;
      player.currentAttackCfg = null;
      playPlayerClip("Sword_Dash", { loop: false, speed: 1.5, fade: 0.05, forceRestart: true });
      bladeTrail.start();

      applyHitToEnemy(e, {
        dmg: 380,
        hitstop: 2.1,
        knockback: 2.3,
        heavyHit: true,
        label: "极限弹反!"
      });
      return;
    }
  }

  player.state = "guard";
  player.stateTime = 0;
  player.stateDuration = player.weapon.isRanged ? 0.68 : 0.52;
  playPlayerClip(player.weapon.guardClip || "Sword_Block", {
    loop: false,
    speed: 1.25,
    fade: 0.08,
    forceRestart: true
  });
}

// 触发忍者空翻跳跃
function triggerJump() {
  if (!player.onGround) return;
  bladeTrail.stop();
  bladeTrailLeft.stop();
  player.onGround = false;
  player.vy = 7.4;
  player.state = "jump";
  player.stateTime = 0;
  player.stateDuration = 0.75;
  playPlayerClip("NinjaJump_Start", { loop: false, speed: 1.2, fade: 0.08, forceRestart: true });
}

// 判定近战攻击命中扇区或发射远程弹体
function evaluateAttackHitbox(cfg, stepKey = "main") {
  if (player.hitTriggeredSteps.has(stepKey)) return;
  player.hitTriggeredSteps.add(stepKey);

  const forward = new THREE.Vector3(Math.sin(player.facingYaw), 0, Math.cos(player.facingYaw));

  if (cfg.projectile) {
    const origin = player.root.position.clone().add(new THREE.Vector3(0, 1.22, 0)).addScaledVector(forward, 0.55);
    const target = player.lockedEnemy && !player.lockedEnemy.dead ? player.lockedEnemy : findNearestEnemy(12);
    const aimDir = target
      ? target.root.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin).normalize()
      : forward.clone();

    const count = cfg.projectile === "burst" ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const spreadDir = aimDir.clone();
      if (count > 1) {
        spreadDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - 1) * 0.14);
      }
      vfx.spawnProjectile({
        origin,
        dir: spreadDir,
        kind: cfg.projectile,
        colorHex: player.weapon.trailColor,
        dmg: count > 1 ? cfg.dmg * 0.45 : cfg.dmg,
        knockback: cfg.knockback,
        onHit: (enemy, proj) => {
          applyHitToEnemy(enemy, {
            dmg: proj.dmg,
            hitstop: cfg.hitstop,
            knockback: proj.knockback,
            heavyHit: proj.heavy
          });
        }
      });
    }
    return;
  }

  // 近战扇形+距离判定
  const maxRange = player.weapon.range * params.weaponScaleMul + 0.35;
  for (const e of enemies) {
    if (e.dead) continue;
    const toEnemy = e.root.position.clone().sub(player.root.position);
    toEnemy.y = 0;
    const dist = toEnemy.length();
    if (dist > maxRange) continue;
    if (dist > 0.4) {
      toEnemy.normalize();
      if (forward.dot(toEnemy) < -0.15) continue;
    }
    applyHitToEnemy(e, cfg);
  }
}

// 镜头轨道与输入系统（同时支持平板多点触控与电脑键鼠）
const camOrbit = {
  yaw: 0.32,
  pitch: 0.34,
  distance: 4.8,
  targetPos: new THREE.Vector3(0, 1.15, 0)
};

const inputState = {
  keys: new Set(),
  joyX: 0,
  joyY: 0,
  moveX: 0,
  moveY: 0,
  moveLen: 0
};

function getWorldMoveAngle() {
  return Math.atan2(inputState.moveX, inputState.moveY) + camOrbit.yaw;
}

function setupControls() {
  // 键盘输入
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    const code = e.code;
    inputState.keys.add(code);

    if (code === "KeyJ") triggerAttack();
    else if (code === "KeyK" || code === "KeyE") triggerSkill();
    else if (code === "ShiftLeft" || code === "ShiftRight") triggerDodge();
    else if (code === "KeyL") triggerGuard();
    else if (code === "Space") {
      e.preventDefault();
      triggerJump();
    } else if (code === "Tab") {
      e.preventDefault();
      toggleLockEnemy();
    } else if (code.startsWith("Digit")) {
      const num = parseInt(code.replace("Digit", ""), 10);
      if (num >= 1 && num <= WEAPONS.length) {
        equipWeapon(num - 1);
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    inputState.keys.delete(e.code);
  });

  // 电脑鼠标滚轮缩放 + 拖拽视角 / 点击攻击
  let camPointerId = null;
  let camStartX = 0;
  let camStartY = 0;
  let camMoved = false;

  renderer.domElement.addEventListener("pointerdown", (e) => {
    if (e.button === 2) {
      triggerGuard();
      return;
    }
    if (camPointerId === null) {
      camPointerId = e.pointerId;
      camStartX = e.clientX;
      camStartY = e.clientY;
      camMoved = false;
      if (previewCtrl.autoOrbit) {
        previewCtrl.autoOrbit = false;
        const orbitBtn = document.getElementById("btn-anim-orbit");
        if (orbitBtn) orbitBtn.classList.remove("primary");
      }
      renderer.domElement.setPointerCapture(e.pointerId);
    }
  });

  renderer.domElement.addEventListener("pointermove", (e) => {
    if (e.pointerId !== camPointerId) return;
    const dx = e.clientX - camStartX;
    const dy = e.clientY - camStartY;
    if (Math.abs(dx) + Math.abs(dy) > 5) camMoved = true;
    camStartX = e.clientX;
    camStartY = e.clientY;

    camOrbit.yaw -= dx * 0.0065;
    camOrbit.pitch = THREE.MathUtils.clamp(camOrbit.pitch + dy * 0.005, 0.08, 1.05);
  });

  const endCamDrag = (e) => {
    if (e.pointerId !== camPointerId) return;
    // 电脑鼠标左键轻点画面中央直接出刀（触屏则用右下大普攻按钮避免误触）
    if (!camMoved && e.pointerType === "mouse" && e.button === 0) {
      triggerAttack();
    }
    camPointerId = null;
  };
  renderer.domElement.addEventListener("pointerup", endCamDrag);
  renderer.domElement.addEventListener("pointercancel", endCamDrag);
  renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

  renderer.domElement.addEventListener(
    "wheel",
    (e) => {
      camOrbit.distance = THREE.MathUtils.clamp(camOrbit.distance + e.deltaY * 0.0035, 2.5, 8.8);
    },
    { passive: true }
  );

  // 左下虚拟摇杆（多点触控独立 pointerId）
  const joyZone = document.getElementById("joystick-zone");
  const joyStick = document.getElementById("joy-stick");
  let joyPointerId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  const maxJoyRadius = 42;

  joyZone.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    joyPointerId = e.pointerId;
    const rect = joyZone.getBoundingClientRect();
    joyCenterX = rect.left + rect.width / 2;
    joyCenterY = rect.top + rect.height / 2;
    joyZone.setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });

  joyZone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== joyPointerId) return;
    updateJoy(e.clientX, e.clientY);
  });

  const resetJoy = (e) => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    inputState.joyX = 0;
    inputState.joyY = 0;
    joyStick.style.transform = "translate(0px, 0px)";
  };
  joyZone.addEventListener("pointerup", resetJoy);
  joyZone.addEventListener("pointercancel", resetJoy);

  function updateJoy(cx, cy) {
    let dx = cx - joyCenterX;
    let dy = cy - joyCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxJoyRadius) {
      dx = (dx / dist) * maxJoyRadius;
      dy = (dy / dist) * maxJoyRadius;
    }
    joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
    inputState.joyX = dx / maxJoyRadius;
    inputState.joyY = dy / maxJoyRadius;
  }

  // 右下动作按键（用 pointerdown 零延迟触发）
  const bindActionBtn = (id, fn) => {
    const el = document.getElementById(id);
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.add("pressed");
      fn();
    });
    const clear = () => el.classList.remove("pressed");
    el.addEventListener("pointerup", clear);
    el.addEventListener("pointercancel", clear);
    el.addEventListener("pointerleave", clear);
  };

  bindActionBtn("btn-attack", triggerAttack);
  bindActionBtn("btn-skill", triggerSkill);
  bindActionBtn("btn-dodge", triggerDodge);
  bindActionBtn("btn-guard", triggerGuard);
  bindActionBtn("btn-jump", triggerJump);
  bindActionBtn("btn-lock", toggleLockEnemy);
}

function toggleLockEnemy() {
  const lockBtn = document.getElementById("btn-lock");
  if (player.lockedEnemy && !player.lockedEnemy.dead) {
    player.lockedEnemy = null;
    lockBtn.classList.remove("active");
  } else {
    player.lockedEnemy = findNearestEnemy(16);
    lockBtn.classList.toggle("active", Boolean(player.lockedEnemy));
  }
}

// 初始化 UI 面板（武器栏、动作库抽屉、实时手感调参抽屉）
function setupUI() {
  // 顶部武器栏
  weaponStripEl.innerHTML = "";
  WEAPONS.forEach((w, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `weapon-pill ${idx === 0 ? "active" : ""}`;
    btn.innerHTML = `<span class="weapon-key">${idx + 1}</span><span>${w.name}</span>`;
    btn.addEventListener("click", () => equipWeapon(idx));
    weaponStripEl.appendChild(btn);
  });

  // 陪练 AI 开关
  const btnAi = document.getElementById("btn-toggle-ai");
  btnAi.addEventListener("click", () => {
    sparringAiEnabled = !sparringAiEnabled;
    btnAi.textContent = sparringAiEnabled ? "陪练AI：主动攻击" : "陪练AI：木桩";
    btnAi.classList.toggle("active", sparringAiEnabled);
  });

  // 重置场地
  document.getElementById("btn-reset-arena").addEventListener("click", () => {
    player.root.position.set(0, 0, 3.2);
    player.facingYaw = Math.PI;
    player.state = "locomotion";
    totalDamageDealt = 0;
    comboCounter = 0;
    hudTotalDmg.textContent = "0";
    comboBanner.classList.remove("visible");
    for (const e of enemies) {
      e.dead = false;
      e.hp = e.maxHp;
      e.hpFillEl.style.width = "100%";
      e.root.position.copy(e.spawnPos);
      e.root.lookAt(0, 0, 3.2);
      e.aiState = "idle";
      e.warnRing.visible = false;
      e.hudEl.classList.remove("telegraph");
      e.playClip("Sword_Idle", true, 1.0);
    }
    playPlayerClip(player.weapon.idleClip || "Sword_Idle", { loop: true, speed: 1.0 });
  });

  // 抽屉开关
  const drawerAnims = document.getElementById("drawer-anims");
  const drawerParams = document.getElementById("drawer-params");
  const btnOpenAnims = document.getElementById("btn-open-anims");
  const btnOpenParams = document.getElementById("btn-open-params");

  btnOpenAnims.addEventListener("click", () => {
    const show = drawerAnims.classList.contains("hidden");
    drawerAnims.classList.toggle("hidden", !show);
    drawerParams.classList.add("hidden");
    sourceSwitcher?.close();
    btnOpenAnims.classList.toggle("active", show);
    btnOpenParams.classList.remove("active");
  });

  btnOpenParams.addEventListener("click", () => {
    const show = drawerParams.classList.contains("hidden");
    drawerParams.classList.toggle("hidden", !show);
    drawerAnims.classList.add("hidden");
    sourceSwitcher?.close();
    btnOpenParams.classList.toggle("active", show);
    btnOpenAnims.classList.remove("active");
  });

  document.getElementById("close-anims").addEventListener("click", () => {
    drawerAnims.classList.add("hidden");
    btnOpenAnims.classList.remove("active");
  });
  document.getElementById("close-params").addEventListener("click", () => {
    drawerParams.classList.add("hidden");
    btnOpenParams.classList.remove("active");
  });

  // 初始化独立可恢复的「多来源素体切换器」
  sourceSwitcher = initSourceSwitcher({
    gltfLoader,
    onActivateExternal: activateExternalCharacter,
    onRestoreMain: () => switchPlayerBody(currentBodyIndex),
    onDrawerToggle: (willShow) => {
      if (willShow) {
        drawerAnims.classList.add("hidden");
        drawerParams.classList.add("hidden");
        btnOpenAnims.classList.remove("active");
        btnOpenParams.classList.remove("active");
      }
    }
  });

  // 手感滑块绑定
  const sliderDefs = [
    { key: "attackSpeed", fmt: (v) => `${v.toFixed(2)}x` },
    { key: "lungeDistance", fmt: (v) => `${v.toFixed(2)}m` },
    { key: "hitstopMs", fmt: (v) => `${Math.round(v)}ms` },
    { key: "blendDuration", fmt: (v) => `${v.toFixed(2)}s` },
    { key: "cameraShake", fmt: (v) => `${v.toFixed(2)}` },
    { key: "moveSpeed", fmt: (v) => `${v.toFixed(1)}m/s` },
    { key: "trailOpacity", fmt: (v) => `${v.toFixed(2)}` },
    {
      key: "weaponScaleMul",
      fmt: (v) => `${v.toFixed(2)}x`,
      onChange: () => equipWeapon(player.weaponIndex)
    }
  ];

  function syncSlidersFromParams() {
    for (const def of sliderDefs) {
      const slider = document.getElementById(`slider-${def.key}`);
      const valEl = document.getElementById(`val-${def.key}`);
      if (slider && valEl) {
        slider.value = String(params[def.key]);
        valEl.textContent = def.fmt(Number(params[def.key]));
      }
    }
    document.getElementById("chk-dodgeCancel").checked = params.dodgeCancel;
    document.getElementById("chk-autoLock").checked = params.autoLock;
  }

  for (const def of sliderDefs) {
    const slider = document.getElementById(`slider-${def.key}`);
    const valEl = document.getElementById(`val-${def.key}`);
    slider.addEventListener("input", () => {
      const num = parseFloat(slider.value);
      params[def.key] = num;
      valEl.textContent = def.fmt(num);
      if (def.onChange) def.onChange(num);
    });
  }

  document.getElementById("chk-dodgeCancel").addEventListener("change", (e) => {
    params.dodgeCancel = e.target.checked;
  });
  document.getElementById("chk-autoLock").addEventListener("change", (e) => {
    params.autoLock = e.target.checked;
  });
  const chkPostureFix = document.getElementById("chk-postureFix");
  if (chkPostureFix) {
    chkPostureFix.checked = postureConfig.enabled;
    chkPostureFix.addEventListener("change", (e) => {
      postureConfig.enabled = e.target.checked;
      equipWeapon(player.weaponIndex);
    });
  }
  const chkPreferWalk = document.getElementById("chk-preferWalk");
  if (chkPreferWalk) {
    chkPreferWalk.checked = postureConfig.preferWalk;
    chkPreferWalk.addEventListener("change", (e) => {
      postureConfig.preferWalk = e.target.checked;
    });
  }

  // 素体一键切换（顶部按钮循环切换 + 调参抽屉直选）
  const btnSwitchBody = document.getElementById("btn-switch-body");
  if (btnSwitchBody) {
    btnSwitchBody.addEventListener("click", () => {
      switchPlayerBody((currentBodyIndex + 1) % CHARACTER_BODIES.length);
    });
  }
  document.querySelectorAll("[data-body-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.bodyIdx, 10);
      if (!Number.isNaN(idx)) switchPlayerBody(idx);
    });
  });

  // 预设一键切换
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = FEEL_PRESETS[btn.dataset.preset];
      if (!preset) return;
      Object.assign(params, preset.values);
      syncSlidersFromParams();
      equipWeapon(player.weaponIndex);
    });
  });

  // 复制参数给 AI
  const copyBtn = document.getElementById("btn-copy-params");
  copyBtn.addEventListener("click", async () => {
    const payload = `请将以下我调好的战斗手感参数更新到 src/params.js（当前武器：${player.weapon.name}）：\n` +
      JSON.stringify(params, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      copyBtn.textContent = "✅ 已复制！可直接发给 AI";
      setTimeout(() => {
        copyBtn.textContent = "复制当前参数（发给 AI 保存）";
      }, 2200);
    } catch {
      window.prompt("复制以下参数发给 AI：", payload);
    }
  });
}

function exitAnimationPreview(restoreIdle = true) {
  previewCtrl.paused = false;
  previewCtrl.autoOrbit = false;
  previewCtrl.scrubbing = false;

  if (previewCtrl.closeUp) {
    previewCtrl.closeUp = false;
    if (previewCtrl.savedCamDist !== null) camOrbit.distance = previewCtrl.savedCamDist;
    if (previewCtrl.savedCamPitch !== null) camOrbit.pitch = previewCtrl.savedCamPitch;
    previewCtrl.savedCamDist = null;
    previewCtrl.savedCamPitch = null;
  }

  const pauseBtn = document.getElementById("btn-anim-playpause");
  const closeBtn = document.getElementById("btn-anim-closeup");
  const orbitBtn = document.getElementById("btn-anim-orbit");
  if (pauseBtn) {
    pauseBtn.textContent = "暂停";
    pauseBtn.classList.add("primary");
  }
  if (closeBtn) closeBtn.classList.remove("primary");
  if (orbitBtn) orbitBtn.classList.remove("primary");

  if (player.activeAction) {
    player.activeAction.paused = false;
  }
  player.state = "locomotion";
  if (restoreIdle) {
    playPlayerClip(getPreferredIdleClip(player.weapon), { loop: true, speed: 1.0 });
  }
}

function syncPreviewTimelineUI() {
  const drawerAnims = document.getElementById("drawer-anims");
  if (!drawerAnims || drawerAnims.classList.contains("hidden")) return;
  const action = player.activeAction;
  if (!action) return;
  const clip = action.getClip();
  const dur = clip ? clip.duration : 0;
  const cur = dur > 0 ? Math.min(dur, Math.max(0, action.time)) : 0;

  const timeEl = document.getElementById("anim-timeline-time");
  const sliderEl = document.getElementById("anim-timeline");
  if (timeEl) {
    timeEl.textContent = `${cur.toFixed(2)}s / ${dur.toFixed(2)}s`;
  }
  if (sliderEl && !previewCtrl.scrubbing && dur > 0) {
    sliderEl.value = String(cur / dur);
  }
}

// 填充 85 个骨骼动作中文库与详细预览台
function populateAnimationBrowser() {
  document.getElementById("anim-total-count").textContent = String(allClipNames.length);
  const tabsEl = document.getElementById("anim-filter-tabs");
  const searchEl = document.getElementById("anim-search");
  const listEl = document.getElementById("anim-list");
  const speedSlider = document.getElementById("anim-preview-speed");
  const speedVal = document.getElementById("anim-preview-speed-val");
  const timelineSlider = document.getElementById("anim-timeline");
  const btnPrev = document.getElementById("btn-anim-prev");
  const btnPlayPause = document.getElementById("btn-anim-playpause");
  const btnReplay = document.getElementById("btn-anim-replay");
  const btnNext = document.getElementById("btn-anim-next");
  const btnStepBack = document.getElementById("btn-anim-step-back");
  const btnStepFwd = document.getElementById("btn-anim-step-fwd");
  const btnCloseUp = document.getElementById("btn-anim-closeup");
  const btnOrbit = document.getElementById("btn-anim-orbit");
  const btnLoopToggle = document.getElementById("btn-anim-loop-toggle");
  const speedPresetBtns = Array.from(document.querySelectorAll("[data-anim-speed]"));

  // 按中文词典的分类与招式顺序排列，同类动作相邻更易浏览
  const orderMap = new Map(Object.keys(ANIMATION_META).map((k, idx) => [k, idx]));
  const orderedClips = [...allClipNames].sort((a, b) => {
    const ia = orderMap.has(a) ? orderMap.get(a) : 9999;
    const ib = orderMap.has(b) ? orderMap.get(b) : 9999;
    return ia !== ib ? ia - ib : a.localeCompare(b);
  });

  let activeCat = "all";

  function syncSpeedUI(spd) {
    previewCtrl.speed = spd;
    speedSlider.value = String(spd);
    speedVal.textContent = `${spd.toFixed(2)}x`;
    speedPresetBtns.forEach((b) => {
      const target = parseFloat(b.dataset.animSpeed);
      b.classList.toggle("primary", Math.abs(target - spd) < 0.01);
    });
    if (player.state === "preview" && player.activeAction) {
      player.activeAction.setEffectiveTimeScale(spd);
    }
  }

  function setPaused(paused) {
    previewCtrl.paused = paused;
    if (player.activeAction) {
      player.activeAction.paused = paused;
    }
    btnPlayPause.textContent = paused ? "继续" : "暂停";
    btnPlayPause.classList.toggle("primary", !paused);
  }

  function startPreviewClip(clipName, { scrollIntoView = false } = {}) {
    player.state = "preview";
    previewCtrl.paused = false;
    playPlayerClip(clipName, {
      loop: previewCtrl.loop,
      speed: previewCtrl.speed,
      fade: 0.12,
      forceRestart: true
    });
    setPaused(false);
    syncPreviewTimelineUI();
    if (scrollIntoView) {
      const activeChip = listEl.querySelector(`.anim-chip[data-clip="${clipName}"]`);
      if (activeChip) activeChip.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function stepPreviewBy(deltaSec) {
    if (!player.activeAction) return;
    player.state = "preview";
    const clip = player.activeAction.getClip();
    if (!clip || clip.duration <= 0) return;
    setPaused(true);
    let nextTime = player.activeAction.time + deltaSec;
    if (previewCtrl.loop) {
      nextTime = ((nextTime % clip.duration) + clip.duration) % clip.duration;
    } else {
      nextTime = Math.min(clip.duration, Math.max(0, nextTime));
    }
    player.activeAction.time = nextTime;
    player.mixer.update(0);
    syncPreviewTimelineUI();
  }

  function cyclePreviewClip(offset) {
    const list = previewCtrl.filteredClips.length > 0 ? previewCtrl.filteredClips : orderedClips;
    if (list.length === 0) return;
    const idx = list.indexOf(player.activeClipName);
    const nextIdx = idx === -1 ? 0 : (idx + offset + list.length) % list.length;
    startPreviewClip(list[nextIdx], { scrollIntoView: true });
  }

  ANIMATION_CATEGORIES.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `mini-btn ${cat.key === "all" ? "primary" : ""}`;
    btn.textContent = cat.label;
    btn.addEventListener("click", () => {
      activeCat = cat.key;
      tabsEl.querySelectorAll(".mini-btn").forEach((b) => b.classList.remove("primary"));
      btn.classList.add("primary");
      renderList();
    });
    tabsEl.appendChild(btn);
  });

  speedSlider.addEventListener("input", () => {
    syncSpeedUI(parseFloat(speedSlider.value) || 1.0);
  });

  speedPresetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      syncSpeedUI(parseFloat(btn.dataset.animSpeed) || 1.0);
    });
  });

  btnPrev.addEventListener("click", () => cyclePreviewClip(-1));
  btnNext.addEventListener("click", () => cyclePreviewClip(1));

  btnPlayPause.addEventListener("click", () => {
    if (!player.activeAction) return;
    if (player.state !== "preview") {
      player.state = "preview";
    }
    setPaused(!previewCtrl.paused);
  });

  btnReplay.addEventListener("click", () => {
    const clipName = player.activeClipName || orderedClips[0];
    if (clipName) startPreviewClip(clipName);
  });

  btnStepBack.addEventListener("click", () => stepPreviewBy(-0.05));
  btnStepFwd.addEventListener("click", () => stepPreviewBy(0.05));

  btnCloseUp.addEventListener("click", () => {
    previewCtrl.closeUp = !previewCtrl.closeUp;
    btnCloseUp.classList.toggle("primary", previewCtrl.closeUp);
    if (previewCtrl.closeUp) {
      if (previewCtrl.savedCamDist === null) previewCtrl.savedCamDist = camOrbit.distance;
      if (previewCtrl.savedCamPitch === null) previewCtrl.savedCamPitch = camOrbit.pitch;
      camOrbit.distance = 2.75;
      camOrbit.pitch = 0.22;
      camOrbit.yaw = player.facingYaw + 0.38;
    } else {
      if (previewCtrl.savedCamDist !== null) camOrbit.distance = previewCtrl.savedCamDist;
      if (previewCtrl.savedCamPitch !== null) camOrbit.pitch = previewCtrl.savedCamPitch;
      previewCtrl.savedCamDist = null;
      previewCtrl.savedCamPitch = null;
    }
  });

  btnOrbit.addEventListener("click", () => {
    previewCtrl.autoOrbit = !previewCtrl.autoOrbit;
    btnOrbit.classList.toggle("primary", previewCtrl.autoOrbit);
    if (previewCtrl.autoOrbit && player.state !== "preview") {
      player.state = "preview";
    }
  });

  btnLoopToggle.addEventListener("click", () => {
    previewCtrl.loop = !previewCtrl.loop;
    btnLoopToggle.textContent = previewCtrl.loop ? "循环：开" : "循环：关";
    btnLoopToggle.classList.toggle("primary", previewCtrl.loop);
    if (player.state === "preview" && player.activeAction) {
      player.activeAction.setLoop(previewCtrl.loop ? THREE.LoopRepeat : THREE.LoopOnce, previewCtrl.loop ? Infinity : 1);
      player.activeAction.clampWhenFinished = !previewCtrl.loop;
      if (previewCtrl.loop && !previewCtrl.paused) {
        player.activeAction.play();
      }
    }
  });
  btnLoopToggle.classList.add("primary");

  // 进度条拖拽逐帧预览
  const beginScrub = () => {
    if (!player.activeAction) return;
    player.state = "preview";
    previewCtrl.scrubbing = true;
    previewCtrl.wasPausedBeforeScrub = previewCtrl.paused;
    player.activeAction.paused = true;
  };
  const endScrub = () => {
    if (!previewCtrl.scrubbing) return;
    previewCtrl.scrubbing = false;
    if (player.activeAction) {
      player.activeAction.paused = previewCtrl.wasPausedBeforeScrub;
    }
  };
  timelineSlider.addEventListener("pointerdown", beginScrub);
  timelineSlider.addEventListener("touchstart", beginScrub, { passive: true });
  timelineSlider.addEventListener("pointerup", endScrub);
  timelineSlider.addEventListener("touchend", endScrub);
  timelineSlider.addEventListener("change", endScrub);
  timelineSlider.addEventListener("input", () => {
    if (!player.activeAction) return;
    player.state = "preview";
    const clip = player.activeAction.getClip();
    if (!clip || clip.duration <= 0) return;
    const ratio = parseFloat(timelineSlider.value) || 0;
    player.activeAction.time = ratio * clip.duration;
    player.mixer.update(0);
    const timeEl = document.getElementById("anim-timeline-time");
    if (timeEl) {
      timeEl.textContent = `${player.activeAction.time.toFixed(2)}s / ${clip.duration.toFixed(2)}s`;
    }
  });

  searchEl.addEventListener("input", renderList);

  document.getElementById("btn-exit-preview").addEventListener("click", () => {
    exitAnimationPreview(true);
  });

  function getActiveClips() {
    if (player.externalProfile) {
      return {
        map: player.externalProfile.clipMap,
        names: [...player.externalProfile.clipNames].sort((a, b) => a.localeCompare(b)),
        isExternal: true
      };
    }
    return { map: clipMap, names: orderedClips, isExternal: false };
  }

  function renderList() {
    const { map: activeMap, names: activeNames, isExternal } = getActiveClips();
    document.getElementById("anim-total-count").textContent = String(activeNames.length);
    const openBtn = document.getElementById("btn-open-anims");
    if (openBtn) openBtn.textContent = `动作库 (${activeNames.length})`;

    const q = searchEl.value.trim().toLowerCase();
    listEl.innerHTML = "";

    const filtered = activeNames.filter((clipName) => {
      const meta = getAnimationMeta(clipName);
      if (!isExternal && activeCat !== "all" && meta.cat !== activeCat) return false;
      if (q) {
        const hay = `${meta.zh} ${meta.desc} ${meta.catLabel} ${clipName}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    previewCtrl.filteredClips = filtered;

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.style.gridColumn = "1 / -1";
      empty.style.padding = "12px 6px";
      empty.style.fontSize = "12px";
      empty.style.color = "#94a3b8";
      empty.style.textAlign = "center";
      empty.textContent = "没有找到匹配的动作，试试换个关键词（如 斩 / 闪避 / walk / idle）";
      listEl.appendChild(empty);
      return;
    }

    for (const clipName of filtered) {
      const meta = getAnimationMeta(clipName);
      const clip = activeMap.get(clipName);
      const durText = clip ? `${clip.duration.toFixed(2)}秒` : "";
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `anim-chip ${player.activeClipName === clipName ? "playing" : ""}`;
      chip.dataset.clip = clipName;
      chip.title = `${meta.zh}（${clipName}）\n${meta.desc}`;

      const titleSpan = document.createElement("span");
      titleSpan.className = "anim-chip-title";
      titleSpan.textContent = meta.zh;

      const subSpan = document.createElement("span");
      subSpan.className = "anim-chip-sub";
      subSpan.textContent = `${durText} · ${meta.loop ? "循环" : "单次"}`;

      chip.appendChild(titleSpan);
      chip.appendChild(subSpan);
      chip.addEventListener("click", () => startPreviewClip(clipName));
      listEl.appendChild(chip);
    }
  }

  refreshAnimBrowser = () => {
    renderList();
    if (player.activeClipName) {
      updateAnimDetailCard(player.activeClipName);
      syncPreviewTimelineUI();
    }
  };

  refreshAnimBrowser();
}

// 主循环更新
const clock = new THREE.Clock();
const tmpBaseR = new THREE.Vector3();
const tmpTipR = new THREE.Vector3();
const tmpBaseL = new THREE.Vector3();
const tmpTipL = new THREE.Vector3();
const tmpProj = new THREE.Vector3();

function updateInputVector() {
  let kx = 0;
  let ky = 0;
  if (inputState.keys.has("KeyA") || inputState.keys.has("ArrowLeft")) kx -= 1;
  if (inputState.keys.has("KeyD") || inputState.keys.has("ArrowRight")) kx += 1;
  if (inputState.keys.has("KeyW") || inputState.keys.has("ArrowUp")) ky -= 1;
  if (inputState.keys.has("KeyS") || inputState.keys.has("ArrowDown")) ky += 1;

  if (kx !== 0 || ky !== 0) {
    const len = Math.hypot(kx, ky);
    inputState.moveX = kx / len;
    inputState.moveY = ky / len;
    inputState.moveLen = 1;
  } else {
    inputState.moveX = inputState.joyX;
    inputState.moveY = inputState.joyY;
    inputState.moveLen = Math.min(1, Math.hypot(inputState.joyX, inputState.joyY));
  }
}

function clampToArena(pos, margin = 0.85) {
  const maxR = ARENA_RADIUS - margin;
  const rSq = pos.x * pos.x + pos.z * pos.z;
  if (rSq > maxR * maxR) {
    const r = Math.sqrt(rSq);
    pos.x = (pos.x / r) * maxR;
    pos.z = (pos.z / r) * maxR;
  }
}

function updatePlayer(dt, simDt) {
  if (!player.mixer) return;

  // 技能冷却显示
  if (player.skillCooldown > 0) {
    player.skillCooldown = Math.max(0, player.skillCooldown - dt);
    document.getElementById("lbl-skill-cd").textContent =
      player.skillCooldown > 0 ? `${player.skillCooldown.toFixed(1)}s` : "就绪";
  }

  // 连击超时清零
  if (comboResetTimer > 0) {
    comboResetTimer -= dt;
    if (comboResetTimer <= 0) {
      comboCounter = 0;
      comboBanner.classList.remove("visible");
      player.comboIndex = 0;
      document.getElementById("lbl-combo-step").textContent = "连招 1";
    }
  }

  updateInputVector();

  // 如果处于动作库预览状态，推摇杆即自动恢复自由移动
  if (player.state === "preview" && inputState.moveLen > 0.25) {
    exitAnimationPreview(false);
  }

  // 跳跃重力
  if (!player.onGround) {
    player.vy -= 19.5 * dt;
    player.root.position.y += player.vy * dt;
    if (player.root.position.y <= 0) {
      player.root.position.y = 0;
      player.vy = 0;
      player.onGround = true;
      if (player.state === "jump") {
        player.state = "locomotion";
      }
    }
  }

  if (player.state === "locomotion" || player.state === "jump") {
    if (inputState.moveLen > 0.08) {
      const targetAngle = getWorldMoveAngle();
      // 平滑转身
      let diff = targetAngle - player.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.facingYaw += diff * Math.min(1, dt * 15);

      const moveCfg = getPreferredMoveClip(inputState.moveLen);
      const isSprinting = moveCfg.clip === "Sprint_Loop";
      const spd = params.moveSpeed * (player.weapon.speedMul ?? 1.0) * (isSprinting ? params.sprintMultiplier : moveCfg.speedScale) * inputState.moveLen;
      player.root.position.x += Math.sin(targetAngle) * spd * dt;
      player.root.position.z += Math.cos(targetAngle) * spd * dt;

      if (player.state === "locomotion") {
        playPlayerClip(moveCfg.clip, {
          loop: true,
          speed: moveCfg.speed
        });
      }
    } else if (player.state === "locomotion") {
      playPlayerClip(getPreferredIdleClip(player.weapon), { loop: true, speed: 1.0 });
    }
  } else if (player.state === "attack" || player.state === "skill") {
    player.stateTime += simDt;
    const progress = player.stateTime / Math.max(0.01, player.stateDuration);

    // 攻击突进衰减位移
    if (Math.abs(player.dashSpeed) > 0.05) {
      player.root.position.addScaledVector(player.dashDir, player.dashSpeed * simDt);
      player.dashSpeed *= Math.pow(0.03, simDt);
    }

    // 命中帧检测
    const cfg = player.currentAttackCfg;
    if (cfg) {
      if (cfg.multiHit) {
        cfg.multiHit.forEach((p, idx) => {
          if (progress >= p) evaluateAttackHitbox(cfg, `mh_${idx}`);
        });
      } else if (cfg.hitWindow && progress >= cfg.hitWindow[0] && progress <= cfg.hitWindow[1]) {
        evaluateAttackHitbox(cfg, "main");
      }
    }

    if (progress > 0.65) {
      bladeTrail.stop();
      bladeTrailLeft.stop();
    }

    // 连招衔接或收招回待机
    if (player.stateTime >= player.stateDuration) {
      bladeTrail.stop();
      bladeTrailLeft.stop();
      if (player.state === "attack" && player.comboQueued) {
        startComboStep(player.comboIndex);
      } else {
        player.state = "locomotion";
      }
    }
  } else if (player.state === "dodge") {
    player.stateTime += dt;
    player.root.position.addScaledVector(player.dashDir, player.dashSpeed * dt);
    player.dashSpeed *= Math.pow(0.12, dt);
    if (player.stateTime >= player.stateDuration) {
      player.state = "locomotion";
    }
  } else if (player.state === "guard") {
    player.stateTime += dt;
    if (player.stateTime >= player.stateDuration) {
      player.state = "locomotion";
    }
  }

  // 与假人保持最小碰撞体积，避免穿模重叠
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = player.root.position.x - e.root.position.x;
    const dz = player.root.position.z - e.root.position.z;
    const dist = Math.hypot(dx, dz);
    const minSep = 0.78;
    if (dist < minSep && dist > 0.0001) {
      const push = (minSep - dist) * 0.75;
      player.root.position.x += (dx / dist) * push;
      player.root.position.z += (dz / dist) * push;
    }
  }

  clampToArena(player.root.position);
  player.root.rotation.y = player.facingYaw;
  revertGracefulPosture(player.postureBones);
  player.mixer.update(simDt);
  applyGracefulPosture(player.postureBones, player.state, inputState.moveLen > 0.08, player.activeClipName);
}

function updateEnemies(dt, simDt) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  for (const e of enemies) {
    // 受击闪白恢复
    if (e.flashTimer > 0) {
      e.flashTimer -= dt;
      if (e.flashTimer <= 0) {
        for (const m of e.meshes) {
          if (m.material && m.material.emissive) {
            m.material.emissive.setHex(0x000000);
          }
        }
      }
    }

    // 击退物理滑动
    if (e.knockVel.lengthSq() > 0.01) {
      e.root.position.addScaledVector(e.knockVel, simDt);
      e.knockVel.multiplyScalar(Math.pow(0.015, simDt));
      clampToArena(e.root.position, 1.1);
    }

    if (e.dead) {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        // 训练假人自动满血起身复位
        e.dead = false;
        e.hp = e.maxHp;
        e.hpFillEl.style.width = "100%";
        e.aiState = "idle";
        e.aiTimer = 1.0;
        e.playClip("LayToIdle", false, 1.25);
        setTimeout(() => {
          if (!e.dead && e.aiState === "idle") e.playClip("Sword_Idle", true, 1.0);
        }, 700);
      }
    } else if (e.aiState === "stagger") {
      e.aiTimer -= simDt;
      if (e.aiTimer <= 0) {
        e.aiState = "idle";
        e.aiTimer = 1.1;
        e.playClip(e.isSparring ? "Sword_Idle" : "Idle_Shield_Loop", true, 1.0);
      }
    } else if (e.isSparring && sparringAiEnabled) {
      const toPlayer = player.root.position.clone().sub(e.root.position);
      toPlayer.y = 0;
      const dist = toPlayer.length();
      if (dist > 0.1) {
        e.root.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      }

      if (e.aiState === "idle") {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.aiState = dist > 2.25 ? "chase" : "telegraph";
          e.aiTimer = e.aiState === "telegraph" ? 0.62 : 2.5;
          if (e.aiState === "telegraph") {
            e.warnRing.visible = true;
            e.hudEl.classList.add("telegraph");
            e.playClip("Sword_Block", false, 0.85);
          } else {
            e.playClip("Jog_Fwd_Loop", true, 0.95);
          }
        }
      } else if (e.aiState === "chase") {
        if (dist > 2.05) {
          toPlayer.normalize();
          e.root.position.addScaledVector(toPlayer, 3.4 * dt);
          clampToArena(e.root.position, 1.0);
        } else {
          e.aiState = "telegraph";
          e.aiTimer = 0.62;
          e.warnRing.visible = true;
          e.hudEl.classList.add("telegraph");
          e.playClip("Sword_Block", false, 0.85);
        }
      } else if (e.aiState === "telegraph") {
        e.aiTimer -= simDt;
        e.warnRing.rotation.z += dt * 4;
        if (e.aiTimer <= 0) {
          e.warnRing.visible = false;
          e.hudEl.classList.remove("telegraph");
          e.aiState = "swing";
          e.aiTimer = 0.72;
          e.playClip("Sword_Regular_A", false, 1.15);

          // 若玩家未闪避且在近距离内，提示擦伤或格挡成功
          if (dist < 2.35 && player.state !== "dodge") {
            const pPos = player.root.position.clone().add(new THREE.Vector3(0, 1.4, 0));
            if (player.state === "guard") {
              vfx.spawnHitSparks(pPos, "#facc15", false);
              vfx.spawnDamageNumber(pPos, 0, false, "格挡");
            } else {
              vfx.spawnHitSparks(pPos, "#ef4444", false);
              vfx.spawnDamageNumber(pPos, 45, false, "受击");
              cameraShakeTimer = 0.1;
              cameraShakeAmp = 0.18;
            }
          }
        }
      } else if (e.aiState === "swing") {
        e.aiTimer -= simDt;
        if (e.aiTimer <= 0) {
          e.aiState = "idle";
          e.aiTimer = 1.35;
          e.playClip("Sword_Idle", true, 1.0);
        }
      }
    }

    e.mixer.update(simDt);

    // 投影头顶血条
    tmpProj.copy(e.root.position);
    tmpProj.y += 2.02;
    tmpProj.project(camera);
    if (tmpProj.z > 1) {
      e.hudEl.style.display = "none";
    } else {
      e.hudEl.style.display = "block";
      e.hudEl.style.left = `${(tmpProj.x * 0.5 + 0.5) * vw}px`;
      e.hudEl.style.top = `${(-tmpProj.y * 0.5 + 0.5) * vh}px`;
      e.hudEl.classList.toggle("locked", player.lockedEnemy === e);
    }
  }

  // 锁定脚底光圈
  if (player.lockedEnemy && !player.lockedEnemy.dead) {
    lockRingMesh.visible = true;
    lockRingMesh.position.x = player.lockedEnemy.root.position.x;
    lockRingMesh.position.z = player.lockedEnemy.root.position.z;
    lockRingMesh.rotation.z += dt * 2.2;
  } else {
    lockRingMesh.visible = false;
  }
}

function updateCamera(dt) {
  const desiredTarget = player.root.position.clone();
  desiredTarget.y += 1.15;
  camOrbit.targetPos.lerp(desiredTarget, Math.min(1, dt * 14));

  // 动作库 360° 环绕预览
  if (player.state === "preview" && previewCtrl.autoOrbit) {
    camOrbit.yaw += dt * 0.72;
  } else if (player.lockedEnemy && !player.lockedEnemy.dead) {
    // 若开启锁敌，镜头轻微辅助对齐目标方向
    const dx = player.lockedEnemy.root.position.x - player.root.position.x;
    const dz = player.lockedEnemy.root.position.z - player.root.position.z;
    const lockYaw = Math.atan2(-dx, -dz);
    let diff = lockYaw - camOrbit.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    camOrbit.yaw += diff * Math.min(1, dt * 3.5);
  }

  const hDist = Math.cos(camOrbit.pitch) * camOrbit.distance;
  const vDist = Math.sin(camOrbit.pitch) * camOrbit.distance;

  camera.position.set(
    camOrbit.targetPos.x + Math.sin(camOrbit.yaw) * hDist,
    Math.max(0.45, camOrbit.targetPos.y + vDist),
    camOrbit.targetPos.z + Math.cos(camOrbit.yaw) * hDist
  );

  if (cameraShakeTimer > 0) {
    cameraShakeTimer -= dt;
    camera.position.x += (Math.random() - 0.5) * cameraShakeAmp;
    camera.position.y += (Math.random() - 0.5) * cameraShakeAmp;
  }

  camera.lookAt(camOrbit.targetPos);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());

  // 命中顿帧：冻结角色与受击假人的动作推进，但保留镜头与粒子顺滑
  let simDt = dt;
  if (hitstopTimer > 0) {
    hitstopTimer -= dt;
    simDt = dt * 0.04;
  }

  updatePlayer(dt, simDt);
  updateEnemies(dt, simDt);
  updateCamera(dt);
  syncPreviewTimelineUI();

  // 更新左右手刀光丝带
  scene.updateMatrixWorld();
  if (player.bladeBaseR && player.bladeTipR) {
    player.bladeBaseR.getWorldPosition(tmpBaseR);
    player.bladeTipR.getWorldPosition(tmpTipR);
    bladeTrail.update(tmpBaseR, tmpTipR, dt, params.trailOpacity);
  }
  if (player.bladeBaseL && player.bladeTipL) {
    player.bladeBaseL.getWorldPosition(tmpBaseL);
    player.bladeTipL.getWorldPosition(tmpTipL);
    bladeTrailLeft.update(tmpBaseL, tmpTipL, dt, params.trailOpacity);
  } else {
    bladeTrailLeft.update(null, null, dt, 0);
  }

  vfx.update(dt, enemies, camera, window.innerWidth, window.innerHeight);
  renderer.render(scene, camera);
}

// 启动初始化：并行加载 UAL1 + UAL2 标准素体与全部 80+ 骨骼动画、预热武器
async function bootstrap() {
  setupControls();
  setupUI();

  try {
    loadingBar.style.width = "18%";
    loadingText.textContent = "正在分包加载标准人形素体与 85 个骨骼动作 (<2.3MB/包)...";

    const packFiles = [
      "./assets/characters/mannequin_base.glb",
      "./assets/characters/anims_1.glb",
      "./assets/characters/anims_2.glb",
      "./assets/characters/anims_3.glb",
      "./assets/characters/anims_4.glb",
      "./assets/characters/anims_5.glb",
      "./assets/characters/anims_6.glb",
      "./assets/characters/anims_7.glb"
    ];

    let loadedPacks = 0;
    const packs = await Promise.all(
      packFiles.map((url) =>
        loadGLB(url).then((res) => {
          loadedPacks += 1;
          loadingBar.style.width = `${18 + Math.round((loadedPacks / packFiles.length) * 52)}%`;
          return res;
        })
      )
    );

    loadingBar.style.width = "72%";
    loadingText.textContent = "正在合并 85 个骨骼动画与挂载武器系统...";

    baseMannequinScene = packs[0].scene;

    for (const pack of packs) {
      for (const clip of pack.animations) {
        if (!clipMap.has(clip.name)) {
          clipMap.set(clip.name, sanitizeClipInPlace(clip));
          allClipNames.push(clip.name);
        }
      }
    }
    allClipNames.sort();

    // 预加载纯白女偶与写实男女素体，保证一键切换零卡顿
    loadingBar.style.width = "76%";
    loadingText.textContent = "正在加载纯白女偶与 CC0 人物素体...";
    await Promise.all([
      getBodyTemplate(CHARACTER_BODIES[0]),
      getBodyTemplate(CHARACTER_BODIES[2]),
      getBodyTemplate(CHARACTER_BODIES[3])
    ]);

    // 实例化玩家角色（默认纯白女偶，可一键切换纯白男偶/写实男女素体）
    player.root.position.set(0, 0, 3.2);
    player.facingYaw = Math.PI;
    await switchPlayerBody(0, { equip: false });

    // 实例化两个训练对手（1号重甲盾卫木桩 + 2号持剑战术陪练）
    await spawnEnemyDummy({
      name: "重甲测伤假人",
      pos: new THREE.Vector3(-2.1, 0, -2.0),
      maxHp: 5000,
      isSparring: false,
      weaponFile: "./assets/weapons/claymore.glb",
      shieldFile: "./assets/weapons/shield_celtic_golden.glb",
      tint: 0x94a3b8
    });

    await spawnEnemyDummy({
      name: "战术陪练剑士",
      pos: new THREE.Vector3(2.1, 0, -1.8),
      maxHp: 3200,
      isSparring: true,
      weaponFile: "./assets/weapons/sword.glb",
      shieldFile: null,
      tint: 0xfca5a5
    });

    loadingBar.style.width = "82%";
    loadingText.textContent = "正在预加载全部 7 套武器模型...";
    const weaponUrls = new Set();
    for (const w of WEAPONS) {
      if (w.rightHand?.file) weaponUrls.add(w.rightHand.file);
      if (w.leftHand?.file) weaponUrls.add(w.leftHand.file);
    }
    await Promise.all([...weaponUrls].map((u) => getWeaponTemplate(u)));

    loadingBar.style.width = "94%";
    await equipWeapon(0);
    populateAnimationBrowser();

    loadingBar.style.width = "100%";
    setTimeout(() => {
      loadingOverlay.classList.add("hidden");
    }, 180);

    animate();
  } catch (err) {
    console.error("Failed to initialize 3D prototype:", err);
    loadingText.textContent = `加载出错：${err.message || err}`;
  }
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

bootstrap();
