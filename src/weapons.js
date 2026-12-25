// 多武器配置表：每把武器绑定真实 3D 模型(.glb)、手部握持位置、刀光配色与专属骨骼动作表
// 骨骼坐标系说明（UAL 标准人形素体）：
// - hand_r / hand_l 的 +Y 从手腕指向指关节，+Z 指向拇指/食指方向（即刀尖朝向）
// - hand_r 掌心朝 -X；hand_l 掌心朝 +X（左手持盾贴在手背 -X 侧）

export const WEAPONS = [
  {
    id: "katana",
    name: "流影长剑",
    category: "高速单手剑",
    desc: "起手极快的三段斩击，战技为居合突进斩，可随时闪避打断。",
    rightHand: {
      file: "./assets/weapons/sword.glb",
      targetLength: 1.12,
      gripRatio: 0.16,
      pos: [-0.028, 0.082, 0.01],
      rotDeg: [90, 0, 0]
    },
    leftHand: null,
    trailColor: "#38bdf8",
    accentColor: "#e0f2fe",
    range: 2.35,
    speedMul: 1.12,
    dodgeClip: "Roll",
    idleClip: "Sword_Idle",
    guardClip: "Sword_Block",
    combos: [
      { clip: "Sword_Regular_A", speed: 1.28, dmg: 118, hitWindow: [0.2, 0.55], lunge: 1.0, hitstop: 1.0, knockback: 0.45 },
      { clip: "Sword_Regular_B", speed: 1.32, dmg: 142, hitWindow: [0.18, 0.55], lunge: 1.1, hitstop: 1.05, knockback: 0.55 },
      { clip: "Sword_Regular_C", speed: 1.25, dmg: 215, hitWindow: [0.22, 0.62], lunge: 1.35, hitstop: 1.35, knockback: 1.15, heavyHit: true }
    ],
    skill: {
      name: "居合·闪袭",
      clip: "Sword_Dash",
      cooldown: 3.2,
      speed: 1.35,
      dmg: 310,
      hitWindow: [0.16, 0.62],
      lunge: 2.8,
      hitstop: 1.5,
      knockback: 1.6,
      heavyHit: true
    }
  },
  {
    id: "dual_daggers",
    name: "疾风双刃",
    category: "双持短刃",
    desc: "左右双持匕首，极速四段贴身连击，闪避切换为战术滑铲。",
    rightHand: {
      file: "./assets/weapons/dagger.glb",
      targetLength: 0.56,
      gripRatio: 0.22,
      pos: [-0.026, 0.08, 0.01],
      rotDeg: [90, 0, 0]
    },
    leftHand: {
      file: "./assets/weapons/dagger.glb",
      targetLength: 0.56,
      gripRatio: 0.22,
      pos: [0.026, 0.08, 0.01],
      rotDeg: [90, 0, 0],
      isBlade: true
    },
    trailColor: "#f59e0b",
    accentColor: "#fef3c7",
    range: 1.95,
    speedMul: 1.34,
    dodgeClip: "Slide_Start",
    idleClip: "Sword_Idle",
    guardClip: "Sword_Block",
    combos: [
      { clip: "Sword_Regular_A", speed: 1.52, dmg: 86, hitWindow: [0.16, 0.5], lunge: 1.15, hitstop: 0.75, knockback: 0.3 },
      { clip: "Punch_Cross", speed: 1.58, dmg: 94, hitWindow: [0.16, 0.48], lunge: 1.1, hitstop: 0.75, knockback: 0.35 },
      { clip: "Melee_Hook", speed: 1.48, dmg: 128, hitWindow: [0.18, 0.54], lunge: 1.25, hitstop: 0.9, knockback: 0.5 },
      { clip: "Sword_Attack", speed: 1.45, dmg: 196, hitWindow: [0.2, 0.58], lunge: 1.5, hitstop: 1.25, knockback: 1.0, heavyHit: true }
    ],
    skill: {
      name: "旋刃突袭",
      clip: "Sword_Regular_Combo",
      cooldown: 3.5,
      speed: 1.5,
      dmg: 340,
      hitWindow: [0.15, 0.78],
      multiHit: [0.2, 0.48, 0.74],
      lunge: 2.3,
      hitstop: 1.1,
      knockback: 1.35,
      heavyHit: true
    }
  },
  {
    id: "claymore",
    name: "破城巨剑",
    category: "双手重剑",
    desc: "大尺寸重型巨剑，挥砍势大力沉，拥有高顿帧、强震屏与大击退。",
    rightHand: {
      file: "./assets/weapons/claymore.glb",
      targetLength: 1.58,
      gripRatio: 0.17,
      pos: [-0.03, 0.085, 0.01],
      rotDeg: [90, 0, 0]
    },
    leftHand: null,
    trailColor: "#ef4444",
    accentColor: "#fee2e2",
    range: 2.85,
    speedMul: 0.86,
    dodgeClip: "Roll",
    idleClip: "Sword_Idle",
    guardClip: "Sword_Block",
    combos: [
      { clip: "Sword_Regular_B", speed: 0.92, dmg: 210, hitWindow: [0.24, 0.62], lunge: 0.95, hitstop: 1.55, knockback: 1.1, heavyHit: true },
      { clip: "Sword_Regular_C", speed: 0.9, dmg: 265, hitWindow: [0.25, 0.65], lunge: 1.15, hitstop: 1.7, knockback: 1.45, heavyHit: true },
      { clip: "Sword_Heavy_Combo", speed: 1.02, dmg: 420, hitWindow: [0.25, 0.78], multiHit: [0.3, 0.68], lunge: 1.5, hitstop: 2.0, knockback: 2.1, heavyHit: true }
    ],
    skill: {
      name: "裂地重斩",
      clip: "Sword_Heavy_Combo",
      cooldown: 4.5,
      speed: 1.15,
      dmg: 520,
      hitWindow: [0.2, 0.8],
      multiHit: [0.28, 0.66],
      lunge: 2.1,
      hitstop: 2.15,
      knockback: 2.4,
      heavyHit: true
    }
  },
  {
    id: "sword_shield",
    name: "皇家剑盾",
    category: "攻防剑盾",
    desc: "右手骑士剑、左手纹章盾。持盾格挡稳健，战技可发动盾冲破甲。",
    rightHand: {
      file: "./assets/weapons/sword_golden.glb",
      targetLength: 1.08,
      gripRatio: 0.17,
      pos: [-0.028, 0.082, 0.01],
      rotDeg: [90, 0, 0]
    },
    leftHand: {
      file: "./assets/weapons/shield_heater.glb",
      targetLength: 0.74,
      gripRatio: 0.5,
      pos: [-0.055, 0.055, 0.0],
      rotDeg: [0, -90, -90],
      isShield: true
    },
    trailColor: "#eab308",
    accentColor: "#fef9c3",
    range: 2.25,
    speedMul: 1.04,
    dodgeClip: "Roll",
    idleClip: "Idle_Shield_Loop",
    guardClip: "Sword_Block",
    combos: [
      { clip: "Sword_Regular_A", speed: 1.18, dmg: 125, hitWindow: [0.2, 0.56], lunge: 0.95, hitstop: 1.05, knockback: 0.5 },
      { clip: "Shield_OneShot", speed: 1.24, dmg: 155, hitWindow: [0.18, 0.54], lunge: 1.15, hitstop: 1.35, knockback: 1.3, heavyHit: true },
      { clip: "Sword_Regular_C", speed: 1.18, dmg: 220, hitWindow: [0.22, 0.62], lunge: 1.25, hitstop: 1.4, knockback: 1.2, heavyHit: true }
    ],
    skill: {
      name: "圣盾突进",
      clip: "Shield_Dash",
      cooldown: 3.6,
      speed: 1.28,
      dmg: 295,
      hitWindow: [0.14, 0.68],
      lunge: 3.0,
      hitstop: 1.65,
      knockback: 2.2,
      heavyHit: true
    }
  },
  {
    id: "spear",
    name: "贯虹长枪",
    category: "长柄武器",
    desc: "超长攻击半径，擅长中距离高速突刺与大角度横扫控场。",
    rightHand: {
      file: "./assets/weapons/spear.glb",
      targetLength: 2.12,
      gripRatio: 0.34,
      pos: [-0.028, 0.08, 0.02],
      rotDeg: [90, 0, 0]
    },
    leftHand: null,
    trailColor: "#2dd4bf",
    accentColor: "#ccfbf1",
    range: 3.1,
    speedMul: 1.15,
    dodgeClip: "Slide_Start",
    idleClip: "Sword_Idle",
    guardClip: "Sword_Block",
    combos: [
      { clip: "Sword_Dash", speed: 1.36, dmg: 135, hitWindow: [0.16, 0.55], lunge: 1.35, hitstop: 1.0, knockback: 0.6 },
      { clip: "Sword_Regular_B", speed: 1.26, dmg: 152, hitWindow: [0.18, 0.56], lunge: 1.05, hitstop: 1.05, knockback: 0.7 },
      { clip: "Sword_Regular_C", speed: 1.28, dmg: 235, hitWindow: [0.2, 0.62], lunge: 1.4, hitstop: 1.35, knockback: 1.35, heavyHit: true }
    ],
    skill: {
      name: "破军龙枪",
      clip: "Sword_Dash",
      cooldown: 3.0,
      speed: 1.52,
      dmg: 335,
      hitWindow: [0.14, 0.62],
      lunge: 3.3,
      hitstop: 1.55,
      knockback: 1.85,
      heavyHit: true
    }
  },
  {
    id: "war_axe",
    name: "狂战巨斧",
    category: "重斧 / 战镰",
    desc: "双刃战斧大开大合，每一击都带有强烈破甲硬直。",
    rightHand: {
      file: "./assets/weapons/axe_double.glb",
      targetLength: 1.32,
      gripRatio: 0.24,
      pos: [-0.03, 0.082, 0.01],
      rotDeg: [90, 90, 0]
    },
    leftHand: null,
    trailColor: "#fb7185",
    accentColor: "#ffe4e6",
    range: 2.55,
    speedMul: 0.95,
    dodgeClip: "Roll",
    idleClip: "Sword_Idle",
    guardClip: "Sword_Block",
    combos: [
      { clip: "Sword_Attack", speed: 1.05, dmg: 185, hitWindow: [0.22, 0.58], lunge: 1.05, hitstop: 1.4, knockback: 1.0 },
      { clip: "Melee_Hook", speed: 1.12, dmg: 210, hitWindow: [0.2, 0.56], lunge: 1.15, hitstop: 1.45, knockback: 1.25, heavyHit: true },
      { clip: "Sword_Heavy_Combo", speed: 1.06, dmg: 390, hitWindow: [0.22, 0.78], multiHit: [0.3, 0.67], lunge: 1.45, hitstop: 1.9, knockback: 2.0, heavyHit: true }
    ],
    skill: {
      name: "断岳旋斩",
      clip: "Sword_Regular_Combo",
      cooldown: 4.0,
      speed: 1.18,
      dmg: 450,
      hitWindow: [0.18, 0.78],
      multiHit: [0.24, 0.52, 0.75],
      lunge: 2.0,
      hitstop: 1.75,
      knockback: 2.1,
      heavyHit: true
    }
  },
  {
    id: "pistol_magic",
    name: "战术铳枪",
    category: "远程射击 & 秘术",
    desc: "中远距离精准点射与秘术能量爆发，支持战术换弹与滑铲拉开身位。",
    rightHand: {
      file: "./assets/weapons/pistol.glb",
      targetLength: 0.3,
      gripRatio: 0.25,
      pos: [-0.02, 0.068, -0.01],
      rotDeg: [0, 90, 90],
      isPistol: true
    },
    leftHand: null,
    trailColor: "#34d399",
    accentColor: "#d1fae5",
    range: 9.5,
    isRanged: true,
    speedMul: 1.22,
    dodgeClip: "Slide_Start",
    idleClip: "Pistol_Idle_Loop",
    guardClip: "Pistol_Reload",
    combos: [
      { clip: "Pistol_Shoot", speed: 1.45, dmg: 128, hitWindow: [0.12, 0.32], projectile: "bullet", lunge: 0.0, hitstop: 0.45, knockback: 0.35 },
      { clip: "Pistol_Shoot", speed: 1.55, dmg: 136, hitWindow: [0.12, 0.32], projectile: "bullet", lunge: 0.0, hitstop: 0.45, knockback: 0.35 },
      { clip: "Spell_Simple_Shoot", speed: 1.38, dmg: 248, hitWindow: [0.2, 0.45], projectile: "orb", lunge: -0.35, hitstop: 0.8, knockback: 1.25, heavyHit: true }
    ],
    skill: {
      name: "超载爆裂弹",
      clip: "Spell_Simple_Shoot",
      cooldown: 3.2,
      speed: 1.42,
      dmg: 365,
      hitWindow: [0.18, 0.45],
      projectile: "burst",
      lunge: -0.5,
      hitstop: 1.0,
      knockback: 1.8,
      heavyHit: true
    }
  }
];

// 动作分类索引（供游戏内“动作库浏览器”快速检索）
export const ANIMATION_CATEGORIES = [
  { key: "all", label: "全部动作" },
  { key: "sword", label: "刀剑/近战", match: ["Sword", "Shield", "Melee", "Punch", "TreeChopping"] },
  { key: "move", label: "跑跳/闪避", match: ["Idle", "Walk", "Jog", "Sprint", "Roll", "Slide", "Jump", "NinjaJump", "Crouch", "Climb"] },
  { key: "ranged", label: "射击/法术", match: ["Pistol", "Spell", "OverhandThrow"] },
  { key: "hit", label: "受击/AI", match: ["Hit", "Death", "LayToIdle", "Zombie"] }
];
