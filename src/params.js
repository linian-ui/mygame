// 集中管理所有“灵动手感”参数 —— 可在游戏内面板实时拖动调节，也可复制给其他 AI 继续迭代
export const DEFAULT_PARAMS = {
  moveSpeed: 5.8,          // 基础奔跑速度 (m/s)
  sprintMultiplier: 1.48,  // 冲刺倍率
  attackSpeed: 1.32,       // 出刀动作播放倍率（越高越干脆）
  lungeDistance: 1.35,     // 普攻自动追击贴脸步幅 (m)
  blendDuration: 0.11,     // 动作切换平滑融合时间 (s)
  hitstopMs: 58,           // 命中顿帧时长 (ms)
  cameraShake: 0.22,       // 命中镜头震动强度
  trailOpacity: 0.82,      // 弧形刀光亮度
  weaponScaleMul: 1.0,     // 武器整体尺寸微调倍率
  dodgeCancel: true,       // 允许闪避/滑铲随时打断任何攻击后摇
  autoLock: true           // 出刀自动转向最近目标
};

export const FEEL_PRESETS = {
  zzz: {
    label: "高速灵动（类绝区零）",
    values: {
      moveSpeed: 6.4,
      sprintMultiplier: 1.55,
      attackSpeed: 1.48,
      lungeDistance: 1.65,
      blendDuration: 0.08,
      hitstopMs: 52,
      cameraShake: 0.26,
      trailOpacity: 0.9,
      weaponScaleMul: 1.0
    }
  },
  genshin: {
    label: "均衡流畅（类原神）",
    values: {
      moveSpeed: 5.5,
      sprintMultiplier: 1.42,
      attackSpeed: 1.24,
      lungeDistance: 1.2,
      blendDuration: 0.13,
      hitstopMs: 48,
      cameraShake: 0.18,
      trailOpacity: 0.78,
      weaponScaleMul: 1.0
    }
  },
  heavy: {
    label: "厚重硬核（强顿帧）",
    values: {
      moveSpeed: 4.8,
      sprintMultiplier: 1.35,
      attackSpeed: 0.98,
      lungeDistance: 0.95,
      blendDuration: 0.16,
      hitstopMs: 92,
      cameraShake: 0.36,
      trailOpacity: 0.85,
      weaponScaleMul: 1.08
    }
  }
};
