// 独立可删的「优雅站姿 / 行走 / 持剑朝向修正」小模块
// 如不需要此效果，在「手感调参」关闭开关，或直接删除本文件与 main.js 中的挂钩即可完全还原。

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

// 3. 安全不叠加的优雅站姿骨骼微调：
// 关键机制：每帧在 mixer.update() 之前先撤销上一帧施加的四元数偏移，再在 mixer.update() 之后施加一次。
// 这样即使某些动作（如 Pistol_Idle_Loop）没有脊柱关键帧轨道，也绝对不会累积旋转！
const tmpQuat = new THREE.Quaternion();
const tmpInv = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

export function cachePostureBones(model) {
  const bones = {
    nodes: {},
    applied: new Map() // bone -> last applied delta Quaternion
  };
  const wanted = new Set([
    "spine_01",
    "spine_02",
    "spine_03",
    "neck_01",
    "Head",
    "thigh_l",
    "thigh_r",
    "calf_l",
    "calf_r",
    "foot_l",
    "foot_r"
  ]);
  model.traverse((n) => {
    if (wanted.has(n.name)) {
      bones.nodes[n.name] = n;
    }
  });
  return bones;
}

// 必须在 player.mixer.update() 之前调用，确保零累积、零旋转
export function revertGracefulPosture(bones) {
  if (!bones || bones.applied.size === 0) return;
  for (const [bone, deltaQ] of bones.applied.entries()) {
    tmpInv.copy(deltaQ).invert();
    bone.quaternion.multiply(tmpInv);
  }
  bones.applied.clear();
}

function applyDeltaEuler(bones, name, rxDeg, ryDeg, rzDeg) {
  const bone = bones.nodes[name];
  if (!bone) return;
  tmpEuler.set(
    THREE.MathUtils.degToRad(rxDeg),
    THREE.MathUtils.degToRad(ryDeg),
    THREE.MathUtils.degToRad(rzDeg),
    "XYZ"
  );
  tmpQuat.setFromEuler(tmpEuler);
  bone.quaternion.multiply(tmpQuat);
  bones.applied.set(bone, tmpQuat.clone());
}

export function applyGracefulPosture(bones, playerState, isMoving, activeClipName = "") {
  if (!postureConfig.enabled || !bones) return;
  // 仅在自由站立/移动时微调，动作库预览、攻击、闪避、持枪瞄准保持 100% 原动画
  if (playerState !== "locomotion") return;
  if (activeClipName === "Pistol_Idle_Loop" || activeClipName === "Idle_Shield_Loop") return;

  if (!isMoving) {
    // 静态优雅淑女站姿：
    // 1) 重心端正不后仰（仅极轻微展胸 3.5° 消除驼背，不再大幅后仰）
    applyDeltaEuler(bones, "spine_02", -2.0, 0, 0);
    applyDeltaEuler(bones, "spine_03", -1.5, 0, 0);
    applyDeltaEuler(bones, "neck_01", -1.0, 0, 0);
    applyDeltaEuler(bones, "Head", 1.5, 0, 0);

    // 2) 双腿优雅并拢（大腿内收，脚踝微调保持脚掌平贴地面，修长端庄）
    applyDeltaEuler(bones, "thigh_l", 0, 0, 4.8);
    applyDeltaEuler(bones, "thigh_r", 0, 0, -4.8);
    applyDeltaEuler(bones, "foot_l", 0, 0, -3.2);
    applyDeltaEuler(bones, "foot_r", 0, 0, 3.2);
  } else {
    // 移动时仅做极轻的脊柱挺拔微调，不干扰脚步迈步
    applyDeltaEuler(bones, "spine_02", -1.5, 0, 0);
    applyDeltaEuler(bones, "spine_03", -1.5, 0, 0);
  }
}
