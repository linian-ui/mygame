// 独立可恢复模块：多来源素体与配套动作体验切换器（接入 全网素材/资源库）
// 如需恢复到改动前，只需关闭/删除本文件，或 git revert 本次提交即可完全还原。

import * as THREE from "three";

export const SOURCE_PROVIDERS = [
  { key: "Rocketbox", label: "微软 Rocketbox", tag: "写实·175表情", featured: ["Female_Adult_01", "Female_Adult_02", "Male_Adult_01", "Female_Adult_05"] },
  { key: "KayKit", label: "KayKit 冒险者", tag: "76战斗动作", featured: ["Knight", "Mage", "Rogue", "Barbarian", "Rogue_Hooded"] },
  { key: "MPFB", label: "MPFB 捏人", tag: "134形变", featured: ["City", "Runner"] },
  { key: "Quaternius", label: "Quaternius 扩展", tag: "多造型", featured: ["cyberpunk_pack-Character", "modular_men-Adventurer", "modular_men-Casual"] },
  { key: "Gobkit", label: "Gobkit 角色", tag: "224风格化", featured: ["officelady", "cashier", "foodcourier", "schoolkid"] },
  { key: "Kenney", label: "Kenney 卡通", tag: "轻量内置动作", featured: ["blocky-characters-a", "blocky-characters-b", "blocky-characters-c"] }
];

let cachedLibrary = null;
let cachedModelsMod = null;
const parsedExternalCache = new Map(); // "provider::name" -> { gltf, row }

async function ensureLibraryLoaded() {
  if (!cachedLibrary) {
    const res = await fetch("./全网素材/资源库/library.json");
    if (!res.ok) throw new Error(`读取资源目录失败 (HTTP ${res.status})`);
    cachedLibrary = await res.json();
  }
  if (!cachedModelsMod) {
    cachedModelsMod = await import("../全网素材/资源库/models.js");
  }
  return { lib: cachedLibrary, modelsMod: cachedModelsMod };
}

function pickClip(names, patterns) {
  const lower = names.map((n) => ({ raw: n, lo: n.toLowerCase() }));
  for (const pat of patterns) {
    const found = lower.find((x) => pat.test(x.lo));
    if (found) return found.raw;
  }
  return names[0] || "";
}

function pickMultipleClips(names, patterns) {
  const lower = names.map((n) => ({ raw: n, lo: n.toLowerCase() }));
  const out = [];
  for (const pat of patterns) {
    for (const x of lower) {
      if (pat.test(x.lo) && !out.includes(x.raw)) out.push(x.raw);
    }
  }
  return out;
}

// 为不同来源的原生动画构建智能映射，使摇杆、普攻、战技、闪避、格挡、跳跃都能播放该来源的配套动作
export function buildExternalActionProfile(row, animations) {
  const clipMap = new Map();
  const names = [];
  for (const clip of animations || []) {
    if (!clip || !clip.name) continue;
    if (!clipMap.has(clip.name)) {
      clipMap.set(clip.name, clip);
      names.push(clip.name);
    }
  }

  const idle = pickClip(names, [/^idle$/, /idle_breathe/, /idle_neutral/, /idle_loop/, /idle/, /stand/]);
  const walk = pickClip(names, [/^walk$/, /walk_formal/, /walk_loop/, /stroll/, /walking/, /walk/]) || idle;
  const run = pickClip(names, [/^run$/, /running_a/, /jog/, /sprint/, /run/]) || walk;
  const sprint = pickClip(names, [/sprint/, /running_b/, /running_a/, /^run$/, /run/]) || run;
  const jump = pickClip(names, [/jump_start/, /^jump$/, /jump_full/, /jump/]) || run;
  const dodge = pickClip(names, [/dodge/, /roll/, /slide/, /dash/, /jump/]) || run;
  const block = pickClip(names, [/block/, /guard/, /shield/, /parry/, /aim/, /wave/]) || idle;
  const hit = pickClip(names, [/hit/, /hurt/, /damage/]) || idle;

  const attacks = pickMultipleClips(names, [
    /1h_melee_attack_slice/,
    /1h_melee_attack_chop/,
    /1h_melee_attack_stab/,
    /2h_melee_attack/,
    /sword_regular/,
    /sword_attack/,
    /sword_heavy/,
    /^attack$/,
    /attack/,
    /slash/,
    /punch/,
    /shoot/,
    /spellcast/,
    /special/,
    /wave/,
    /talk/
  ]);
  const skill = pickClip(names, [
    /spellcast_long/,
    /2h_melee_attack_spin/,
    /special/,
    /sword_dash/,
    /sword_heavy/,
    /cheer/,
    /celebration/,
    /dance/,
    /attack/
  ]) || attacks[0] || idle;

  return {
    provider: row.provider,
    name: row.name,
    bones: row.bones || 0,
    morphs: row.morphs || 0,
    clipMap,
    clipNames: names,
    slots: {
      idle,
      walk,
      run,
      sprint,
      jump,
      dodge,
      block,
      hit,
      attacks: attacks.length > 0 ? attacks : [skill || idle],
      skill
    }
  };
}

// 把主游戏请求的 UAL 动作名映射到当前外部来源角色的配套原生动作名
export function resolveExternalClipName(profile, requestedClip) {
  if (!profile) return requestedClip;
  if (profile.clipMap.has(requestedClip)) return requestedClip;

  const s = profile.slots;
  const r = (requestedClip || "").toLowerCase();
  if (r.includes("idle")) return s.idle;
  if (r.includes("walk")) return s.walk;
  if (r.includes("sprint")) return s.sprint;
  if (r.includes("jog") || r.includes("run")) return s.run;
  if (r.includes("jump") || r.includes("ninja")) return s.jump;
  if (r.includes("roll") || r.includes("slide")) return s.dodge;
  if (r.includes("block") || r.includes("reload")) return s.block;
  if (r.includes("hit") || r.includes("death")) return s.hit;
  if (r.includes("dash") || r.includes("heavy") || r.includes("combo") || r.includes("spell")) return s.skill;
  if (r.includes("regular_a") || r.includes("jab") || r.includes("shoot")) return s.attacks[0] || s.idle;
  if (r.includes("regular_b") || r.includes("cross") || r.includes("oneshot")) return s.attacks[1 % s.attacks.length] || s.attacks[0] || s.idle;
  if (r.includes("regular_c") || r.includes("hook") || r.includes("attack")) return s.attacks[2 % s.attacks.length] || s.attacks[0] || s.idle;
  return s.idle;
}

// 统一归一化外部模型的身高与脚底落点，避免不同来源模型尺寸差异或浮空
function normalizeExternalModel(sceneObj) {
  sceneObj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sceneObj);
  const size = new THREE.Vector3();
  box.getSize(size);

  if (size.y > 0.05 && (size.y < 1.35 || size.y > 2.15)) {
    const scale = 1.72 / size.y;
    sceneObj.scale.multiplyScalar(scale);
    sceneObj.updateMatrixWorld(true);
    box.setFromObject(sceneObj);
  }

  // 对齐脚底到 y=0，水平居中
  const center = new THREE.Vector3();
  box.getCenter(center);
  sceneObj.position.x -= center.x;
  sceneObj.position.z -= center.z;
  sceneObj.position.y -= box.min.y;

  sceneObj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

// 初始化「素材来源」侧边抽屉并与主游戏桥接
export function initSourceSwitcher({ gltfLoader, onActivateExternal, onRestoreMain, onDrawerToggle }) {
  const drawer = document.getElementById("drawer-sources");
  const btnOpen = document.getElementById("btn-open-sources");
  const btnClose = document.getElementById("close-sources");
  const btnRestore = document.getElementById("btn-restore-main-source");
  const tabsEl = document.getElementById("source-provider-tabs");
  const searchEl = document.getElementById("source-search");
  const listEl = document.getElementById("source-char-list");
  const statusEl = document.getElementById("source-status-box");
  if (!drawer || !btnOpen) return;

  let activeProvider = SOURCE_PROVIDERS[0].key;
  let activeKey = "MAIN";
  let isLoading = false;
  let charRowsByProvider = new Map();

  function setStatus(text, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.classList.toggle("error", isError);
  }

  function updateHighlight() {
    listEl.querySelectorAll(".anim-chip").forEach((el) => {
      el.classList.toggle("playing", el.dataset.key === activeKey);
    });
    btnOpen.classList.toggle("active", activeKey !== "MAIN" || !drawer.classList.contains("hidden"));
  }

  async function selectExternalRow(row) {
    if (isLoading) return;
    const key = `${row.provider}::${row.name}`;
    isLoading = true;
    setStatus(`正在解压并加载 ${row.provider} · ${row.name}（含 ${row.clips?.length || 0} 段配套动作）...`);

    try {
      const { lib, modelsMod } = await ensureLibraryLoaded();
      let entry = parsedExternalCache.get(key);
      if (!entry) {
        const bytes = await modelsMod.build(row, lib);
        const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        const gltf = await gltfLoader.parseAsync(buf, "");
        normalizeExternalModel(gltf.scene);
        entry = { gltf, row };
        parsedExternalCache.set(key, entry);
      }

      const profile = buildExternalActionProfile(row, entry.gltf.animations);
      activeKey = key;
      await onActivateExternal({
        row,
        sceneTemplate: entry.gltf.scene,
        animations: entry.gltf.animations,
        profile
      });

      setStatus(
        `当前体验：${row.provider} · ${row.name}（${profile.bones} 骨骼 · ${profile.morphs} 表情形变 · ${profile.clipNames.length} 段配套动作已接入「动作库」）`
      );
      updateHighlight();
    } catch (err) {
      console.error("加载外部来源人物失败:", err);
      const sizeHint = row.pack ? "（若提示文件被截断，请在 GitHub Pages 在线试玩链接打开，预览通道单文件上限 4MB）" : "";
      setStatus(`加载失败：${err.message || err}${sizeHint}`, true);
    } finally {
      isLoading = false;
    }
  }

  function renderProviderList() {
    const q = (searchEl?.value || "").trim().toLowerCase();
    const rows = charRowsByProvider.get(activeProvider) || [];
    const provCfg = SOURCE_PROVIDERS.find((p) => p.key === activeProvider);
    const featured = new Set(provCfg?.featured || []);

    const filtered = rows
      .filter((r) => !q || `${r.name} ${r.group || ""} ${r.provider}`.toLowerCase().includes(q))
      .sort((a, b) => {
        const fa = featured.has(a.name) ? 0 : 1;
        const fb = featured.has(b.name) ? 0 : 1;
        return fa !== fb ? fa - fb : a.name.localeCompare(b.name);
      });

    listEl.innerHTML = "";
    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:#94a3b8;font-size:12px;padding:12px 0;">没有匹配的人物</div>`;
      return;
    }

    // 一次最多渲染 80 条保证平板流畅，可通过搜索精准定位
    const slice = filtered.slice(0, 80);
    for (const row of slice) {
      const key = `${row.provider}::${row.name}`;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = `anim-chip ${activeKey === key ? "playing" : ""}`;
      chip.dataset.key = key;

      const title = document.createElement("span");
      title.className = "anim-chip-title";
      title.textContent = (featured.has(row.name) ? "★ " : "") + row.name;

      const sub = document.createElement("span");
      sub.className = "anim-chip-sub";
      sub.textContent = `${row.clips?.length || 0}动作 · ${row.bones || 0}骨${row.morphs ? ` · ${row.morphs}形变` : ""}`;

      chip.appendChild(title);
      chip.appendChild(sub);
      chip.addEventListener("click", () => selectExternalRow(row));
      listEl.appendChild(chip);
    }

    if (filtered.length > slice.length) {
      const tip = document.createElement("div");
      tip.style.gridColumn = "1 / -1";
      tip.style.textAlign = "center";
      tip.style.color = "#94a3b8";
      tip.style.fontSize = "11px";
      tip.style.padding = "6px 0";
      tip.textContent = `已显示前 ${slice.length} / ${filtered.length} 位，输入关键词可快速搜索其余角色`;
      listEl.appendChild(tip);
    }
  }

  async function openDrawer() {
    const willShow = drawer.classList.contains("hidden");
    onDrawerToggle?.(willShow);
    drawer.classList.toggle("hidden", !willShow);
    updateHighlight();
    if (!willShow) return;

    if (charRowsByProvider.size === 0) {
      setStatus("正在读取 426 位多来源人物目录...");
      try {
        const { lib } = await ensureLibraryLoaded();
        for (const r of lib.rows || []) {
          if (r.kind !== "人物") continue;
          if (!charRowsByProvider.has(r.provider)) charRowsByProvider.set(r.provider, []);
          charRowsByProvider.get(r.provider).push(r);
        }

        tabsEl.innerHTML = "";
        for (const p of SOURCE_PROVIDERS) {
          const count = charRowsByProvider.get(p.key)?.length || 0;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `mini-btn ${p.key === activeProvider ? "primary" : ""}`;
          btn.textContent = `${p.label} (${count})`;
          btn.title = p.tag;
          btn.addEventListener("click", () => {
            activeProvider = p.key;
            tabsEl.querySelectorAll(".mini-btn").forEach((b) => b.classList.remove("primary"));
            btn.classList.add("primary");
            renderProviderList();
          });
          tabsEl.appendChild(btn);
        }

        renderProviderList();
        if (activeKey === "MAIN") {
          setStatus("当前：主力 Quaternius 素体（85 中文动作 + 7 武器）。点击下方任意来源人物即可切换体验。");
        }
      } catch (err) {
        setStatus(`读取目录失败：${err.message || err}`, true);
      }
    }
  }

  btnOpen.addEventListener("click", openDrawer);
  btnClose?.addEventListener("click", () => {
    drawer.classList.add("hidden");
    updateHighlight();
  });
  searchEl?.addEventListener("input", renderProviderList);

  btnRestore?.addEventListener("click", async () => {
    if (isLoading) return;
    activeKey = "MAIN";
    await onRestoreMain();
    setStatus("已恢复主力 Quaternius 素体（85 中文动作 + 7 武器完整战斗）。");
    updateHighlight();
  });

  // 后台静默预读 359KB 目录，点开「素材来源」时即可秒开
  ensureLibraryLoaded().catch(() => {});

  return {
    close() {
      drawer.classList.add("hidden");
      updateHighlight();
    },
    markMainActive() {
      activeKey = "MAIN";
      setStatus("当前：主力 Quaternius 素体（85 中文动作 + 7 武器完整战斗）。");
      updateHighlight();
    }
  };
}
