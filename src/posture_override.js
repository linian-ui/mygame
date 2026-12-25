// 独立可删的「优雅站姿 / 行走 / 持剑朝向修正」小模块
// 如不需要此效果，在「手感调参」关闭开关，或直接删除本文件与 main.js 中的 3 处调用即可完全还原。

import * as THREE from "three";

export const postureConfig = {
  enabled: true,        // 总开关：优雅站姿 + 剑身朝向修正
  preferWalk: false     // true 时默认优雅行走（Walk_Formal_Loop），false 时轻推摇杆优雅走、满推奔跑
};

// 1. 武器握持与剑身朝向修正：
// 原配置 [90, 0, 0] 会让刀剑宽面朝前、刃口朝侧；改为 [90, 90, 0] 后刃口与护手顺着劈砍平面朝前，剑面平行手掌。
const WEAPON_GRIP_FIXES = {
  katana: {
    rightHand: { rotDeg: [90, 90, 0], pos: [-0.024, 0.082, 0.012] }
  },
  dual_daggers: {
    rightHand: { rotDeg: [90, 90, 0], pos: [-0.024, 0.08, 0.012] },
    leftHand: { rotDeg: [90, -90, 0], pos: [0.024, 0.08, 0.012] }
  },
  claymore: {
    rightHand: { rotDeg: [90, 90, 0], pos: [-0.026, 0.086, 0.014] }
  },
  sword_shield: {
    rightHand: { rotDeg: [90, 90, 0], pos: [-0.024, 0.082, 0.012] }
  },
  spear: {
    rightHand: { rotDeg: [90, 90, 0], pos: [-0.024, 0.08, 0.018] }
  }
};

export function getEffectiveWeaponSlot(weaponId, handKey, baseSlotCfg) {
  if (!postureConfig.enabled || !baseSlotCfg) return baseSlotCfg;
  const fix = WEAPON_GRIP_FIXES[weaponId]?.[handKey];
  if (!fix) return baseSlotCfg;
  return { ...baseSlotCfg, ...fix };
}

// 2. 优雅站立与行走动作选择（复用库内已有高质量动作，避免弯腰驼背的 Sword_Idle）
export function getPreferredIdleClip(weapon) {
  if (!postureConfig.enabled) {
    return weapon?.idleClip || "Sword_Idle";
  }
  // 剑盾与手枪保留专属架势，其余近战武器使用挺拔自然的 Idle_Loop
  if (weapon?.id === "sword_shield") return "Idle_Shield_Loop";
  if (weapon?.id === "pistol_magic") return "Pistol_Idle_Loop";
  return "Idle_Loop";
}

export function getPreferredMoveClip(moveLen) {
  if (!postureConfig.enabled) {
    const isSprinting = moveLen > 0.78;
    return {
      clip: isSprinting ? "Sprint_Loop" : "Jog_Fwd_Loop",
      speed: isSprinting ? 1.16 : 1.05,
      speedScale: isSprinting ? 1.0 : 0.78
    };
  }

  // 优雅行走模式，或轻推摇杆 (< 0.56) 时使用库内 Walk_Formal_Loop（抬头挺胸优雅步行）
  if (postureConfig.preferWalk || moveLen < 0.56) {
    return {
      clip: "Walk_Formal_Loop",
      speed: 1.06,
      speedScale: 0.42
    };
  }

  const isSprinting = moveLen > 0.84;
  return {
    clip: isSprinting ? "Sprint_Loop" : "Jog_Fwd_Loop",
    speed: isSprinting ? 1.14 : 1.02,
    speedScale: isSprinting ? 1.0 : 0.76
  };
}

// 3. 轻量骨骼挺胸抬头微调（仅在站立/行走/奔跑时生效，不影响攻击、闪避和动作库预览）
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

export function cachePostureBones(model) {
  const bones = {};
  const wanted = new Set([
    "spine_01",
    "spine_02",
    "spine_03",
    "neck_01",
    "Head",
    "clavicle_l",
    "clavicle_r"
  ]);
  model.traverse((n) => {
    if (wanted.has(n.name)) {
      bones[n.name] = n;
    }
  });
  return bones;
}

function addLocalEuler(bone, rxDeg, ryDeg, rzDeg) {
  if (!bone) return;
  tmpEuler.set(
    THREE.MathUtils.degToRad(rxDeg),
    THREE.MathUtils.degToRad(ryDeg),
    THREE.MathUtils.degToRad(rzDeg),
    "XYZ"
  );
  tmpQuat.setFromEuler(tmpEuler);
  bone.quaternion.multiply(tmpQuat);
}

export function applyGracefulPosture(bones, playerState, isMoving) {
  if (!postureConfig.enabled || !bones) return;
  // 仅在自由移动/待机时微调，动作库预览和攻击连招保持 100% 原动画
  if (playerState !== "locomotion") return;

  // 轻微向后挺直胸椎与颈部，消除低头驼背感；移动时幅度更轻以免僵硬
  const k = isMoving ? 0.65 : 1.0;
  addLocalEuler(bones.spine_01, -4.5 * k, 0, 0);
  addLocalEuler(bones.spine_02, -6.0 * k, 0, 0);
  addLocalEuler(bones.spine_03, -5.5 * k, 0, 0);
  addLocalEuler(bones.neck_01, -4.0 * k, 0, 0);
  addLocalEuler(bones.Head, 3.0 * k, 0, 0);
}
