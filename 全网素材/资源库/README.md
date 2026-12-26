# 备用素材库

[进入素材库](https://linian-ui.github.io/mygame/全网素材/资源库/)　·　[捏人工坊](https://linian-ui.github.io/mygame/全网素材/人物/)　·　[机器可读目录](library.json)　·　[文件校验记录](validation.csv)

主游戏没有加载本目录。只在打开素材库并选择角色后按需读取压缩包。预览页和角色工坊使用仓库内的 Three.js r170。

## 先看人物

| 来源 | 条目 | 骨骼与形变 | 动作 |
|---|---:|---|---|
| Microsoft Rocketbox | 115 | 53–80 根骨骼，175 个面部通道，覆盖 ARKit、口型和面部动作单元 | 每套 25 段，按绑定姿势选择源骨架，4 个小比例角色另调骨盆位移 |
| Gobkit | 224 | 13 根骨骼，208 个角色有 7 个形变通道，另 16 个没有 | 7–29 段，按文件内实际片段枚举 |
| Quaternius | 30 | 27–65 根骨骼，含原项目三个主力模型的复用入口 | 4 个 UAL 角色提供 253 个去重片段，22 个适配了 18 段，余下 4 个保留自带动画 |
| Kenney | 50 | 26 个带蒙皮骨骼，24 个是节点动画 | 使用各自内置动作 |
| KayKit | 5 | 每套 41 根骨骼 | 每套 76 段 |
| MakeHuman / MPFB | 2 | 工坊的日常与跑者预设。53 根骨骼，身体网格有 134 个通道，含校正项 | 每套 12 段，捏人工坊可导出更多造型 |

共 426 条人物记录，其中 402 条有蒙皮骨骼，325 条有形变，426 条均有可选动作。数量按可调用条目统计，包含共用网格的造型、职业和既有角色。相同动作跨角色复用，不把片段实例求和当作独立动作数。面部形变通道和骨骼各自独立，175 个通道包含不同标准下的同类表情。

此外还有 287 条动物及生物、179 条武器与配件、133 条载具与组件。具体清单可按来源、动作、骨骼、形变和关键词筛选。

## 使用

1. 调身高、肌肉、四肢比例和五官，使用捏人工坊。它的 12 段动作包括多种待机、行走、后退、侧移、跑步、跳起、下落及落地。
2. 调面部表情和口型，在本库选择 Rocketbox。按“面部”拉近，试用微笑或闭眼，再用通道搜索框筛选 mouth、jaw、blink、AU、AA_VI 等。下载保留当前形变权重和完整动作集。
3. 想试原项目骨架，在来源里选 Quaternius，搜索 Mannequin 或 Superhero。动作下拉框可切换，进度可拖动。角色间不保证可直接共用动作。
4. 自有文件用“本地导入”。支持带网格的 GLB、FBX 与同名纹理文件多选。先导入带皮肤角色，再导入节点名匹配的纯动作，可在当前页预览。仅在本机解析，不上传或打包。骨骼同名仍可能因绑定姿势、单位、朝向不同而需重定向。未提供自动跨骨架转换。第三方本地文件禁用公开导出按钮。
5. 本库的 ZIP 是按需读取的源分包。部分角色和动作分开存放。获取完整 GLB 请使用“下载当前 GLB”或下方函数。静态服务器需按原样提供 ZIP，不能重新压缩归档内容。浏览器以模块方式运行，部署时从仓库根目录启动 HTTP 服务。

### 从项目里调用

在项目根目录页面现有 import map 下使用以下示例。载入函数会自动解压、解码并按骨骼名装配匹配的动作。

```js
import * as THREE from 'three';
import { build } from './全网素材/资源库/models.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const lib = await (await fetch('./全网素材/资源库/library.json')).json();
const item = lib.rows.find(r => r.provider === 'Rocketbox' && r.name === 'Female_Adult_01');
const bytes = await build(item, lib);
const gltf = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''
);
scene.add(gltf.scene);
// 使用现有游戏循环，逐帧调用 mixer.update(deltaSeconds)
const mixer = new THREE.AnimationMixer(gltf.scene);
mixer.clipAction(gltf.animations.find(a => a.name === 'walk')).play();
```

## 来源、评价与许可

- [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) 原项目约 672 星。使用 [rocketbox-threejs v0.3.0](https://github.com/ch-bas/rocketbox-threejs/releases/tag/v0.3.0) 的 full 档和两套动画。已核对模型文件的上游 SHA-256。保留 [Microsoft 许可](LICENSE-ROCKETBOX.md) 与 [出处](CREDITS.md)。下载文件的 asset.extras.license 内含许可，转存时请保留。模型以 WebP 贴图及量化网格降低体积，导入器需支持 EXT_texture_webp 和 KHR_mesh_quantization。
- [Quaternius](https://quaternius.com/) 的 [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) 显示 5.0 分、30 条评价。模型与动作来自 [展示库](https://github.com/trebeljahr/quaternius-showcase/blob/e47a86cdc6a7c57ea8c8e515602953da2e24c50e/LICENSES.md)、[UAL 1/2 归档](https://github.com/tilakpatell/tilakverse-assets/tree/85064399bbdacc0e8cc50807179490314bc4ff1c/quaternius) 和仓库已有的 CC0 资产。两个动作包共 254 个命名片段，去掉重复的 A_TPose 后为 253，含姿势和过渡。
- [Kenney](https://kenney.nl/) 使用 [CC0 归档](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/3d) 和 [3D Platformer Starter Kit](https://github.com/KenneyNL/Starter-Kit-3D-Platformer/tree/3fa8a04b1c01ab23db43123d4ce814a34c3fc7f0)，后者约 1,300 星。已在 GLB 中嵌入外部贴图。
- [Gobkit 免费清单](https://gobkit.com/api/free) 按文件声明的 CC0 筛选，收录 28 包人物和 14 包动物、鸟类、昆虫及其他生物。名称按用户提到的 Gobbit 的近似匹配处理。
- [KayKit Adventurers](https://kaylousberg.itch.io/kaykit-adventurers) 显示 4.9 分、303 条评价。仅使用[作者公开的免费版](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/tree/672074b73ba276876a19e8816ecdc5241817ab47)，资产 CC0。
- [工坊来源与形变说明](../README.md) 及 [CharacterCreator 的数据授权](https://github.com/kblood/CharacterCreator/blob/e41b9b4368fe923ea2d83e4e635b898ce233d815/LICENSE-NOTES.md)。角色和 12 段原生动作数据均为 CC0。
- [Mixamo 许可 FAQ](https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400?lang=en) 限制原始资产再分发。[Rokoko Motion Library](https://support.rokoko.com/hc/en-us/articles/4410021327121-Getting-Started-Rokoko-Studio-Motion-Library) 有免费和收费内容，未确认公开转存许可。库中只有官方入口和本地预览功能。
- 工具依赖 [Three.js](LICENSE-Three.txt)、[fflate](LICENSE-fflate.txt)、[meshoptimizer](LICENSE-meshopt.md)。评分和星标为 2026-12-26 查阅时的页面显示，星标不等同于好评率。

## 校验与限制

所有 1,025 个装配文件均使用 Khronos glTF Validator 2.0.0-dev.3.10 校验。0 个文件有错误，654 个有警告，具体条目见 validation.csv。警告涉及蒙皮节点层级和局部变换、切线由导入器生成、部分图片特性。已在 Chrome / Three.js r170 中加载并生成预览。不同软件的导入器可能有差异，没有逐帧验证全部动作在每个软件中的表现。

Quaternius 模块化角色与平台角色的 18 段动作由 UAL1 依据静置骨架世界旋转和腿长重定向，未做逐帧足底锁定或碰撞校正。女冒险者和黄蜂源模型的无效权重按邻近有效顶点修复；动物的错误骨架根引用已移除，部分武器已改为引用正确的场景根。极端形变、长衣、手持物可能需要项目侧微调。
