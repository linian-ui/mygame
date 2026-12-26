# 全网素材 · 独立备用库

[浏览 1,025 条素材](https://linian-ui.github.io/mygame/全网素材/资源库/)　·　[来源、许可、校验及加载代码](资源库/README.md)

资源库包括 426 条人物、287 条动物及生物、179 条武器与配件、133 条载具与组件。下文介绍其中可调体型的 MPFB 分支。其他角色的骨架、形变和动作数量各异。

[打开人物工坊](https://linian-ui.github.io/mygame/全网素材/人物/)　·　[日常 GLB](人物/City.glb)　·　[跑者 GLB](人物/Runner.glb)

这个目录可独立删除。主游戏不引用这里的模型、脚本或配置。人物工坊复用仓库现有的 Three.js 模块。自行部署时请从仓库根目录提供静态 HTTP 服务，访问 `/全网素材/人物/`。

## 先选用法

- 要现成角色，直接把 City.glb 或 Runner.glb 拖进支持 glTF 2.0 与 KHR_mesh_quantization 的软件。单位为米，Y 轴向上。模型内含纹理、衣物、骨骼和形变。
- 要捏人，工坊提供 6 个起始预设、8 种发型、7 套穿搭。可调身高、体重、肌肉、躯干、肩腰胯、手臂、手掌、腿长、大小腿、脚和头部比例。五官有 13 组双向滑块。头顶高度按身体网格计算，不含头发和鞋底。
- 要检查骨骼，点“骨骼”看 53 个关节，点“试关节”看头、前臂、手和手指活动。调体型时自动更新关节位置和逆绑定矩阵。“试关节”演示不会写入导出文件。底部可预览 12 段原生骨骼动作，支持暂停、变速与拖动进度。导出的 GLB 包含这 12 段动作。
- 要做表情，先选自然、微笑、大笑、惊讶、生气、难过、眨左眼、闭眼或抿嘴，再微调眉眼、鼻翼和嘴唇。面部用形变键驱动，未提供独立面部骨骼或完整 ARKit 52 映射。
- “保存”在当前浏览器记录一套参数。更换人物预设会恢复该预设的初始设置。“导出 GLB”生成含当前穿搭和默认形变权重的独立文件。换装会重新装配，等待导出按钮亮起。parts 是工坊零件，单独打开没有完整穿搭。

## 在 Three.js 中使用

从现有项目根目录运行，沿用项目的 import map。

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const { scene: actor } = await new GLTFLoader().loadAsync('./全网素材/人物/City.glb');
scene.add(actor);
function expression(name, strength) {
  actor.traverse(mesh => {
    const i = mesh.morphTargetDictionary?.[name];
    if (i !== undefined) mesh.morphTargetInfluences[i] = strength;
  });
}
expression('mouth-corner-puller', 0.75);
expression('blink_left', 0.5);
```

身体网格的 134 个形变键包含 92 个上游通道、11 个新增局部比例和 31 个新增表情单元。上游数目包括自动校正和辅助形变，不能当作 134 个表情。要在代码中改体型并让骨架跟随，可调用工坊的装配函数。

```js
import { assemble, withMotions } from './全网素材/人物/assemble.js';
const rig = await (await fetch('./全网素材/人物/joints.json')).json();
const data = await assemble({
  style: 'ponytail01', outfit: 'city',
  values: { gender_female: 1, legLength: 0.25, 'mouth-corner-puller': 0.7 }
}, rig);
const animations = await (await fetch('./全网素材/人物/motions.glb')).arrayBuffer();
const character = await new GLTFLoader().parseAsync(withMotions(data, animations), '');
scene.add(character.scene);
```

这套骨架的 Root、head、关节朝向和静置姿势与原项目的 Quaternius 骨架有差别。原动作需重定向，不能只换文件路径。极端比例叠加可能导致局部穿模，长衣和头发没有实时布料模拟。高形变数量对部分移动设备开销较高，工坊会在修改时把有效形变计算到预览网格上。导出保留形变键。

## 为什么选这套

选型记录于 2026-12-26。各平台的评价样本、评分方法和产品类别有差异。以下是页面显示值，GitHub 星标只代表关注度。

| 候选 | 公开反馈 | 与备用捏人库的匹配度 |
| --- | --- | --- |
| [MakeHuman MPFB](https://extensions.blender.org/add-ons/mpfb/reviews/?score=4) | Blender Extensions 页面总评显示 5.0，38 条，[AddonRadar](https://addonradar.com/addon/mpfb/) 记录约 54 万次下载 | 适合调体型和五官，提供表情单元。采用其资源体系 |
| [Quaternius Universal Base Characters](https://quaternius.itch.io/universal-base-characters) | itch.io 5.0，30 条 | 同系列与当前主力动作兼容性好，页面主推固定比例和发型，作为主力保留 |
| [KayKit Adventurers](https://kaylousberg.itch.io/kaykit-adventurers) | itch.io 4.9，303 条 | 评价样本较大，免费版有 5 个已绑定角色，强项是现成职业造型 |
| [Quaternius Fantasy](https://quaternius.itch.io/modular-character-outfits-fantasy) | itch.io 5.0，16 条 | 换装优先，缺少本次需要的连续五官控制证据 |
| [MB-Lab](https://github.com/animate1978/MB-Lab) | 约 2 千星 | 原仓库已归档，未采用 |
| [CharMorph](https://github.com/Upliner/CharMorph) | 约 607 星 | 可作为 Blender 工作流备选，本次选择有匹配 GLB 衣物和关节数据的方案 |
| [Broadside2037](https://broadside2037.itch.io/free-3d-anime-characters) | 未见足够公开评分 | 作者列出 50 个角色和 17 个表情，未见同等连续体型控制 |

MPFB 的评分属于 Blender 插件。实际 GLB 来源 [kblood/CharacterCreator](https://github.com/kblood/CharacterCreator) 页面显示约 24 星，衍生模型无独立大众评分。选择依据还包括免费再分发、实际通道和服装联动测试，不宣称全网排名第一。

## 来源与授权

- [CharacterCreator 生成资产授权说明](https://github.com/kblood/CharacterCreator/blob/e41b9b4368fe923ea2d83e4e635b898ce233d815/LICENSE-NOTES.md)。仅取 output 里的 CC0 模型、发型、衣物和关节数据。未引入其 GPL 工具代码。
- [MakeHuman MPFB 授权](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/LICENSE.md) 和 [表情单元](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data/targets/expression/units/caucasian)。通过基础网格 UV 对应转移表情位移，另对眉毛、睫毛、牙齿和舌头作适配。
- 本目录加工生成的 GLB 和关节数据按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。工坊引用项目已有的 Three.js，遵循其 MIT 许可。
- 使用 Khronos glTF Validator 2.0.0-dev.3.10 检查七套成品及一份浏览器导出样本，均为 0 错误、0 警告。测试覆盖 Chrome、Three.js、离线保存与重新载入，其他 DCC 软件未逐一验证。
