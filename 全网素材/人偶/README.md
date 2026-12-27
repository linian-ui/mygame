# 人偶工坊

[在线调角色](https://linian-ui.github.io/mygame/全网素材/人偶/) · [全身对照](costumes.webp) · [下载模型](models/) · [来源与授权](SOURCES.md)

[![从左至右依次是夜铃、绯樱、星弦、凌风和森芽。画面由本目录五个模型实际渲染。](cover.webp)](https://linian-ui.github.io/mygame/全网素材/人偶/)

点名字打开对应角色。每个 GLB 都带贴图、全身骨架、手指、面部形变和 **22 段动作**。只取一个文件即可在 Blender 或支持 glTF 2.0 的引擎中使用。

| 预览 | 造型 | 角色文件 | 关节 | 形变 | 三角面 |
| --- | --- | --- | ---: | ---: | ---: |
| [夜铃](https://linian-ui.github.io/mygame/全网素材/人偶/?model=Yoru) | 猫耳双马尾、弦月流苏、绣花裙与朱红腰结 | [Yoru.glb](models/Yoru.glb) · 11.8 MiB | 119 | 54 | 41,590 |
| [绯樱](https://linian-ui.github.io/mygame/全网素材/人偶/?model=Fleur) | 玫瑰花冠、珍珠链与粉白礼裙 | [Fleur.glb](models/Fleur.glb) · 10.5 MiB | 162 | 54 | 48,212 |
| [星弦](https://linian-ui.github.io/mygame/全网素材/人偶/?model=Nova) | 银发异色瞳、晶翼耳机与蓝绿分片护甲 | [Nova.glb](models/Nova.glb) · 8.9 MiB | 155 | 54 | 39,052 |
| [凌风](https://linian-ui.github.io/mygame/全网素材/人偶/?model=Kite) | 深蓝连帽衫、通信耳麦与斜挎装备包 | [Kite.glb](models/Kite.glb) · 10.9 MiB | 91 | 52 | 33,178 |
| [森芽](https://linian-ui.github.io/mygame/全网素材/人偶/?model=Mori) | 花草尖帽、短斗篷、药剂瓶与皮包 | [Mori.glb](models/Mori.glb) · 11.9 MiB | 152 | 54 | 38,474 |

关节数包含辅助骨与发骨。每个角色有 54 项人形关节映射。形变数按全身不同的非空形变键名称统计，涵盖表情、五官和服装体型。面部使用形变键和眼球骨，未提供完整 ARKit 52 映射。

## 先试着调一套

1. 选人偶，点「面部」拉近相机。拖动模型旋转视角，用滚轮或双指缩放。点相机档位可重新取景。
2. 「表情」提供 8 个预设、独立左右眼、嘴角和 A / I / U / E / O 口型。「五官」可调眼距、虹膜、眉高、鼻梁、下颌等 10 项。
3. 「造型」可调身高、头身比、肩宽、四肢、腰胯和裙摆或侧甲。颜色叠加在原贴图上，选择白色可恢复原色。
4. 在底部选动作，拖进度条，或用 0.25 到 2 倍速查看。切到「姿态」可显示骨骼，微调视线、头、上身、双臂和手指。想单独看关节，可以选 T 形站姿。
5. 「保存」只在当前浏览器为每个角色保留一套参数。「重置」恢复当前角色的默认值，再点保存才会覆盖旧记录。

**要把角色带走，点「导出 GLB」。** 工坊会把当前造型、染色和手调表情写进模型，并把关节偏移应用到全部 22 段动作。下次点角色名旁的文件夹按钮，选择工坊导出的 GLB，就能读回参数继续编辑。文件在本地读取。第三方软件重新导出时可能丢弃这部分参数，请保留工坊原始导出文件。

工坊中的自动眨眼、轮廓光、描边、相机与播放进度只用于预览。剑术动作会单独加载 [Aster.glb](Aster.glb) 并挂在右手上。角色文件里没有绑定武器。发丝摆动已烘入部分动作，服装没有实时碰撞模拟。把多个滑块推至极限再叠加大幅动作时，袖口、手部或裙摆可能局部穿插。

## 接入自己的场景

本目录和主游戏的角色选择、动作注册及存档彼此独立。主游戏不会自动加载这些文件。工坊只读复用仓库的 `vendor/three/`。本地预览时从仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，再访问 [本地工坊](http://127.0.0.1:8000/全网素材/人偶/)。预览需要支持 WebGL 2 的浏览器。

GLB 使用米制、Y 轴向上，静止时朝 +Z。贴图和顶点色配合 `KHR_materials_unlit` 使用。Blender 可通过「文件 → 导入 → glTF 2.0」读取。选择 Face 等网格查看形态键，选择骨架在动作编辑器中切换动作。

下面的示例假设页面位于仓库根目录，已配置 Three.js 的 import map，并且已有 `scene` 和渲染循环。

```js
import { AnimationMixer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const { scene: actor, animations } = await new GLTFLoader()
  .loadAsync('./全网素材/人偶/models/Yoru.glb');
scene.add(actor);

const mixer = new AnimationMixer(actor);
mixer.clipAction(animations.find(clip => clip.name === 'Wave_Loop')).play();
// 在现有渲染循环里调用 mixer.update(deltaSeconds)

const humanoid = actor.getObjectByName('Root').userData.humanoid;
const hand = actor.getObjectByName(humanoid.rightHand);

// 同一表情可能同时影响脸、睫毛、眼白和嘴部等多个网格。
function setMorph(name, weight) {
  actor.traverse(mesh => {
    const i = mesh.morphTargetDictionary?.[name];
    if (i !== undefined) mesh.morphTargetInfluences[i] = weight;
  });
}
setMorph('EYE_Joy_L', 1);
setMorph('MTH_Fun', 0.8);
```

动作可从 `animations` 按名称选择。自然呼吸为 `Poise_Loop`，跑步为 `Jog_Fwd_Loop`，三连斩为 `Sword_Regular_Combo`。完整列表和输入文件见 [sources.json](sources.json)。这套人形骨架使用 `J_Bip_*` 等节点名，和主游戏的 Quaternius 素体骨架不同。接入其他动作前需要做骨骼重定向。

![五套角色正面全身模型](costumes.webp)
