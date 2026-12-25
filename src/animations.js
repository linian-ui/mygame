// 85 个 Quaternius 标准人形骨骼动作的中文名称、分类与详细表现说明

export const ANIMATION_CATEGORIES = [
  { key: "all", label: "全部" },
  { key: "melee", label: "刀剑/近战" },
  { key: "move", label: "跑跳/闪避" },
  { key: "ranged", label: "射击/法术" },
  { key: "hit", label: "受击/AI" },
  { key: "life", label: "日常/交互" }
];

export const ANIMATION_CATEGORY_LABELS = Object.fromEntries(
  ANIMATION_CATEGORIES.map((c) => [c.key, c.label])
);

export const ANIMATION_META = {
  // ===== 刀剑 / 盾牌 / 格斗近战 =====
  Sword_Idle: {
    zh: "持剑·战斗待机",
    cat: "melee",
    loop: true,
    desc: "右手持武器、重心微沉的警戒站姿，呼吸起伏自然，适合单手剑/双刃/长枪的战斗待机。"
  },
  Sword_Attack: {
    zh: "剑术·标准横斩",
    cat: "melee",
    loop: false,
    desc: "由右向左的大幅度挥砍，腰胯发力明显，收刀利落，适合单手剑或斧类主力普攻。"
  },
  Sword_Regular_A: {
    zh: "连斩·第一段（起手斜劈）",
    cat: "melee",
    loop: false,
    desc: "极速起手的斜向斩击，前摇极短，适合作为连招第一段快速抢先手。"
  },
  Sword_Regular_A_Rec: {
    zh: "连斩·第一段收招",
    cat: "melee",
    loop: false,
    desc: "第一段斜劈后的自然回正与收刀姿态，用于未接续连招时的平滑过渡。"
  },
  Sword_Regular_B: {
    zh: "连斩·第二段（反手回斩）",
    cat: "melee",
    loop: false,
    desc: "顺势反手拉回的横向切斩，衔接第一段流畅紧凑，节奏感强。"
  },
  Sword_Regular_B_Rec: {
    zh: "连斩·第二段收招",
    cat: "melee",
    loop: false,
    desc: "第二段反手斩击后的重心回收与归位动作。"
  },
  Sword_Regular_C: {
    zh: "连斩·第三段（终结重劈）",
    cat: "melee",
    loop: false,
    desc: "带转身蓄力的下劈终结技，打击感强、动作舒展，适合三段连招收尾。"
  },
  Sword_Regular_Combo: {
    zh: "剑术·完整三连斩",
    cat: "melee",
    loop: false,
    desc: "一口气打完的三段连续剑技，攻势连绵不断，适合展示整套标准连招节奏。"
  },
  Sword_Heavy_Combo: {
    zh: "重剑·蓄力重击连斩",
    cat: "melee",
    loop: false,
    desc: "大开大合的重型连续挥砍，蓄力与惯性十足，适合巨剑、巨斧的爆发连段或战技。"
  },
  Sword_Dash: {
    zh: "剑术·突进居合斩",
    cat: "melee",
    loop: false,
    desc: "向前迅猛冲刺并顺势拔刀横斩，位移感与爆发力极强，适合战技或追击技。"
  },
  Sword_Block: {
    zh: "持剑·举刀格挡",
    cat: "melee",
    loop: false,
    desc: "横刀护胸的防御架势，双臂发力稳住重心，适合弹反与招架瞬间。"
  },
  Idle_Shield_Loop: {
    zh: "持盾·举盾警戒待机",
    cat: "melee",
    loop: true,
    desc: "左手稳举盾牌护住正面、右手持剑待命的防御站姿，稳重扎实。"
  },
  Idle_Shield_Break: {
    zh: "持盾·破防硬直",
    cat: "melee",
    loop: false,
    desc: "盾牌被强力击开后的大幅后仰硬直，适合敌人破盾或角色受重击反馈。"
  },
  Shield_Dash: {
    zh: "持盾·盾牌冲锋",
    cat: "melee",
    loop: false,
    desc: "压低身姿用盾面顶在身前高速撞击，压迫感强，适合剑盾突进战技。"
  },
  Shield_OneShot: {
    zh: "持盾·盾击重砸",
    cat: "melee",
    loop: false,
    desc: "短促有力的盾牌前顶猛击，可用于打断敌人出招或近身反击。"
  },
  Punch_Jab: {
    zh: "格斗·左直拳刺拳",
    cat: "melee",
    loop: false,
    desc: "快速直线刺拳，出拳干脆利落，适合拳套或徒手轻攻击起手。"
  },
  Punch_Cross: {
    zh: "格斗·右重直拳",
    cat: "melee",
    loop: false,
    desc: "拧腰送肩的爆发重拳，出拳幅度大、力道足，适合连拳第二段。"
  },
  Melee_Hook: {
    zh: "格斗·猛力勾拳",
    cat: "melee",
    loop: false,
    desc: "侧身蓄力挥出的近身重勾拳，打击感突出，适合双刃或拳脚近身突袭。"
  },
  Melee_Hook_Rec: {
    zh: "格斗·勾拳收招",
    cat: "melee",
    loop: false,
    desc: "挥出勾拳后的回防与重心复位动作。"
  },
  TreeChopping_Loop: {
    zh: "重武器·反复劈砍",
    cat: "melee",
    loop: true,
    desc: "双手持柄自上而下的循环重劈，适合斧类重击、蓄力连劈或伐木交互。"
  },

  // ===== 跑跳 / 闪避 / 移动 =====
  Idle_Loop: {
    zh: "基础·自然站立待机",
    cat: "move",
    loop: true,
    desc: "放松自然的常规站立呼吸循环，适合城镇探索或非战斗状态。"
  },
  Walk_Loop: {
    zh: "移动·常规步行",
    cat: "move",
    loop: true,
    desc: "标准步幅的日常行走循环，摆臂与脚步衔接平稳。"
  },
  Walk_Formal_Loop: {
    zh: "移动·优雅正步走",
    cat: "move",
    loop: true,
    desc: "抬头挺胸、姿态端庄的正式行走，适合角色展示或剧情过场。"
  },
  Walk_Carry_Loop: {
    zh: "移动·抱物慢走",
    cat: "move",
    loop: true,
    desc: "双手托举重物前行的负重步行，适合解谜搬运或任务交互。"
  },
  Jog_Fwd_Loop: {
    zh: "移动·向前慢跑",
    cat: "move",
    loop: true,
    desc: "节奏轻快的中速奔跑，适合大世界常规移动与战斗走位。"
  },
  Sprint_Loop: {
    zh: "移动·全速冲刺跑",
    cat: "move",
    loop: true,
    desc: "身体前倾、大步幅高速疾跑，速度感强，适合疾跑与追击。"
  },
  Roll: {
    zh: "闪避·前翻滚",
    cat: "move",
    loop: false,
    desc: "团身贴地的经典战术翻滚，起身迅速，适合闪避打断与无敌帧位移。"
  },
  Slide_Start: {
    zh: "滑铲·起手下压",
    cat: "move",
    loop: false,
    desc: "高速奔跑中突然压低重心切入滑铲的起始动作。"
  },
  Slide_Loop: {
    zh: "滑铲·贴地滑行",
    cat: "move",
    loop: true,
    desc: "单腿前伸的贴地高速滑行循环，帅气且灵活，适合极限闪避或钻过障碍。"
  },
  Slide_Exit: {
    zh: "滑铲·顺势起身",
    cat: "move",
    loop: false,
    desc: "滑铲结束时借惯性蹬地站起，可无缝衔接奔跑或反击。"
  },
  Jump_Start: {
    zh: "跳跃·起跳腾空",
    cat: "move",
    loop: false,
    desc: "屈膝蹬地向上跃起的起跳瞬间。"
  },
  Jump_Loop: {
    zh: "跳跃·滞空下落",
    cat: "move",
    loop: true,
    desc: "双臂微张保持平衡的空中滞空循环，用于跳跃最高点到下落阶段。"
  },
  Jump_Land: {
    zh: "跳跃·屈膝落地",
    cat: "move",
    loop: false,
    desc: "落地瞬间屈膝卸力并迅速站稳的缓冲动作。"
  },
  NinjaJump_Start: {
    zh: "忍者跳·凌空起翻",
    cat: "move",
    loop: false,
    desc: "轻盈迅捷的空中翻腾起跳，动作潇洒，适合二段跳或高机动角色。"
  },
  NinjaJump_Idle_Loop: {
    zh: "忍者跳·空中翻滚滞空",
    cat: "move",
    loop: true,
    desc: "团身高速空中态循环，表现极强的轻功与敏捷感。"
  },
  NinjaJump_Land: {
    zh: "忍者跳·单膝帅气落地",
    cat: "move",
    loop: false,
    desc: "经典的单手扶地缓冲落地姿势，极具二次元动作游戏范儿。"
  },
  Crouch_Idle_Loop: {
    zh: "潜行·下蹲待机",
    cat: "move",
    loop: true,
    desc: "压低身姿的蹲伏警戒循环，适合潜行或掩体后观察。"
  },
  Crouch_Fwd_Loop: {
    zh: "潜行·蹲姿前移",
    cat: "move",
    loop: true,
    desc: "保持低姿缓慢潜行前进，脚步轻巧隐蔽。"
  },
  ClimbUp_1m: {
    zh: "攀爬·翻越 1 米台阶",
    cat: "move",
    loop: false,
    desc: "双手撑住高台边缘借力翻身上去的跑酷攀爬动作。"
  },
  Swim_Idle_Loop: {
    zh: "游泳·水中踩水待机",
    cat: "move",
    loop: true,
    desc: "四肢划水保持漂浮的水面待机循环。"
  },
  Swim_Fwd_Loop: {
    zh: "游泳·向前游动",
    cat: "move",
    loop: true,
    desc: "双臂交替划水、双腿打水的标准游泳前进动作。"
  },

  // ===== 射击 / 法术 / 投掷 =====
  Pistol_Idle_Loop: {
    zh: "手枪·持枪瞄准待机",
    cat: "ranged",
    loop: true,
    desc: "双手稳握铳枪平举瞄准的战术站姿，适合远程枪手角色。"
  },
  Pistol_Shoot: {
    zh: "手枪·开火点射",
    cat: "ranged",
    loop: false,
    desc: "扣动扳机伴随明显枪口上跳后坐力的干脆射击动作。"
  },
  Pistol_Reload: {
    zh: "手枪·战术换弹",
    cat: "ranged",
    loop: false,
    desc: "退弹匣、装填新弹匣并拉栓上膛的完整换弹流程。"
  },
  Pistol_Aim_Neutral: {
    zh: "手枪·水平瞄准姿势",
    cat: "ranged",
    loop: true,
    desc: "正前方水平瞄准定格姿态，可用于瞄准混合空间基准。"
  },
  Pistol_Aim_Up: {
    zh: "手枪·仰角高处瞄准",
    cat: "ranged",
    loop: true,
    desc: "枪口抬高指向斜上方的瞄准姿势，适合锁定空中目标。"
  },
  Pistol_Aim_Down: {
    zh: "手枪·俯角低处瞄准",
    cat: "ranged",
    loop: true,
    desc: "枪口压低指向斜下方的瞄准姿势，适合高台向下射击。"
  },
  Spell_Simple_Enter: {
    zh: "法术·起手吟唱",
    cat: "ranged",
    loop: false,
    desc: "抬手聚能、展开施法架势的起手动作，适合元素战技前摇。"
  },
  Spell_Simple_Idle_Loop: {
    zh: "法术·蓄力维持",
    cat: "ranged",
    loop: true,
    desc: "双手维持能量球或法阵的持续施法循环，可用于长按蓄力。"
  },
  Spell_Simple_Shoot: {
    zh: "法术·释放法球",
    cat: "ranged",
    loop: false,
    desc: "向前推掌或挥手释放元素弹的施法打击动作。"
  },
  Spell_Simple_Exit: {
    zh: "法术·收势归位",
    cat: "ranged",
    loop: false,
    desc: "施法完毕后放下双臂恢复站立的收招动作。"
  },
  OverhandThrow: {
    zh: "投掷·过顶猛掷",
    cat: "ranged",
    loop: false,
    desc: "挥臂过顶用力向前投出的动作，适合手雷、飞刀或道具投掷。"
  },

  // ===== 受击 / 倒地 / 敌人 AI =====
  Hit_Chest: {
    zh: "受击·胸口吃痛硬直",
    cat: "hit",
    loop: false,
    desc: "胸腹中招后的短促向后仰身受击反馈，适合轻攻击命中表现。"
  },
  Hit_Head: {
    zh: "受击·头部受创后仰",
    cat: "hit",
    loop: false,
    desc: "头部遭击打后猛然甩头的受击反馈，适合暴击或精准射击命中。"
  },
  Hit_Knockback: {
    zh: "受击·重击击退踉跄",
    cat: "hit",
    loop: false,
    desc: "承受重击后大幅后退踉跄的重硬直，适合重剑、战技或终结技命中。"
  },
  Death01: {
    zh: "倒地·战败倒下",
    cat: "hit",
    loop: false,
    desc: "失去重心向前/侧方倒地不起的完整击倒死亡演出。"
  },
  LayToIdle: {
    zh: "起身·倒地爬起",
    cat: "hit",
    loop: false,
    desc: "从仰卧状态撑地翻身站起的受身恢复动作。"
  },
  Zombie_Idle_Loop: {
    zh: "怪物·丧尸摇晃待机",
    cat: "hit",
    loop: true,
    desc: "佝偻身体微微左右晃动的失控怪物待机，适合小怪/感染体。"
  },
  Zombie_Walk_Fwd_Loop: {
    zh: "怪物·丧尸蹒跚逼近",
    cat: "hit",
    loop: true,
    desc: "伸出双臂蹒跚前行的经典怪物追击步态。"
  },
  Zombie_Scratch: {
    zh: "怪物·狂暴利爪扑击",
    cat: "hit",
    loop: false,
    desc: "挥舞双爪向前猛抓的怪物近战攻击动作，前摇清晰易识别。"
  },

  // ===== 日常 / 表情 / 场景交互 =====
  A_TPose: {
    zh: "校准·标准 A/T-Pose",
    cat: "life",
    loop: true,
    desc: "标准骨骼绑定默认姿态，方便检查模型比例、骨骼对称与武器挂点。"
  },
  Dance_Loop: {
    zh: "趣味·欢快热舞",
    cat: "life",
    loop: true,
    desc: "节奏明快的全身舞蹈循环，适合胜利庆祝或待机彩蛋。"
  },
  Yes: {
    zh: "表情·点头赞同",
    cat: "life",
    loop: false,
    desc: "热情点头并配合手势表示同意的交互动作。"
  },
  Idle_No_Loop: {
    zh: "表情·摇头拒绝",
    cat: "life",
    loop: true,
    desc: "双手摆动并摇头表示否定的情绪动作。"
  },
  Idle_FoldArms_Loop: {
    zh: "待机·抱胸酷站",
    cat: "life",
    loop: true,
    desc: "双臂交叉抱于胸前的冷酷站姿，适合角色展示界面或 NPC。"
  },
  Idle_Talking_Loop: {
    zh: "社交·站立交谈",
    cat: "life",
    loop: true,
    desc: "配合自然手势的日常对话循环，适合剧情对话与城镇 NPC。"
  },
  Idle_TalkingPhone_Loop: {
    zh: "社交·接听电话",
    cat: "life",
    loop: true,
    desc: "单手贴耳打电话并微微踱步的现代都市日常动作。"
  },
  Idle_Torch_Loop: {
    zh: "探索·高举火把",
    cat: "life",
    loop: true,
    desc: "举起火把照亮前方的探索待机，适合地牢或夜间场景。"
  },
  Idle_Lantern_Loop: {
    zh: "探索·手提灯笼",
    cat: "life",
    loop: true,
    desc: "手臂微抬提着提灯照明的待机动作。"
  },
  Idle_Rail_Loop: {
    zh: "场景·倚靠栏杆",
    cat: "life",
    loop: true,
    desc: "双手搭在栏杆上远眺放松的休闲姿态。"
  },
  Idle_Rail_Call: {
    zh: "场景·扶栏招手呼喊",
    cat: "life",
    loop: false,
    desc: "靠在栏杆边挥手向远处打招呼的交互动作。"
  },
  Interact: {
    zh: "交互·前方操作机关",
    cat: "life",
    loop: false,
    desc: "伸手按动开关或触碰机关的通用场景交互动作。"
  },
  PickUp_Table: {
    zh: "交互·桌面拾取物品",
    cat: "life",
    loop: false,
    desc: "伸手从与腰齐平的桌面拿起道具的精细动作。"
  },
  Chest_Open: {
    zh: "交互·俯身开宝箱",
    cat: "life",
    loop: false,
    desc: "弯腰双手掀开宝箱盖子的经典 RPG 搜刮演出。"
  },
  Consume: {
    zh: "交互·喝药/进食",
    cat: "life",
    loop: false,
    desc: "举手将药水或食物送入口中的回血补给动作。"
  },
  Push_Loop: {
    zh: "交互·双手推重物",
    cat: "life",
    loop: true,
    desc: "身体前倾全力向前推箱子或巨石的持续发力循环。"
  },
  Fixing_Kneeling: {
    zh: "交互·跪地修理",
    cat: "life",
    loop: true,
    desc: "单膝跪地专注敲打修理设备的长周期工作动作。"
  },
  Sitting_Enter: {
    zh: "坐姿·坐下",
    cat: "life",
    loop: false,
    desc: "从站立平滑过渡到落座的入座动作。"
  },
  Sitting_Idle_Loop: {
    zh: "坐姿·静坐休息",
    cat: "life",
    loop: true,
    desc: "端坐椅上的放松呼吸循环。"
  },
  Sitting_Talking_Loop: {
    zh: "坐姿·落座交谈",
    cat: "life",
    loop: true,
    desc: "坐着配合手势聊天的剧情交互循环。"
  },
  Sitting_Exit: {
    zh: "坐姿·起身站立",
    cat: "life",
    loop: false,
    desc: "从座位上撑腿起身的离座动作。"
  },
  Driving_Loop: {
    zh: "载具·驾驶操控",
    cat: "life",
    loop: true,
    desc: "坐姿双手握方向盘左右微调的驾驶循环。"
  },
  Farm_PlantSeed: {
    zh: "生活·播种撒籽",
    cat: "life",
    loop: false,
    desc: "弯腰撒下种子的家园农场生活动作。"
  },
  Farm_Watering: {
    zh: "生活·提壶浇水",
    cat: "life",
    loop: false,
    desc: "提着水壶左右倾斜浇灌作物的休闲动作。"
  },
  Farm_Harvest: {
    zh: "生活·弯腰收获",
    cat: "life",
    loop: false,
    desc: "蹲身采摘收获农作物的完整生活演出。"
  }
};

export function getAnimationMeta(clipName) {
  const found = ANIMATION_META[clipName];
  if (found) {
    return {
      id: clipName,
      ...found,
      catLabel: ANIMATION_CATEGORY_LABELS[found.cat] || "其他"
    };
  }
  return {
    id: clipName,
    zh: clipName,
    cat: "life",
    catLabel: "其他",
    loop: clipName.toLowerCase().includes("loop"),
    desc: "标准人形骨骼动作片段，可在上方拖动进度条或慢放查看细节。"
  };
}

export function getAnimationDisplayName(clipName) {
  return ANIMATION_META[clipName]?.zh || clipName;
}
