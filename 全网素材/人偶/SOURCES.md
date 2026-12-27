# 人偶模型的来源与授权

本目录的五个角色、独立佩剑、配件、动作和角色渲染图按 [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) 提供，允许修改、商用和再分发。适用范围限于本组美术素材。其他目录的内容和第三方库沿用各自许可。

## 角色底模

底模来自 pixiv Inc. 的 VRoid Studio 示例。仅使用官方 [CC0 样例清单](https://vroid.pixiv.help/hc/en-us/articles/4402614652569) 列出的以下五份。每份原始 VRM 的授权字段均为 `licenseName = CC0`、`allowedUserName = Everyone`、`commercialUssageName = Allow`。其他 VRoid 示例可能另有条款。

| 成品 | 原始文件 | 官方许可说明 |
| --- | --- | --- |
| 夜铃 | HairSample_Female.vrm | [HairSample_Female](https://vroid.pixiv.help/hc/en-us/articles/4402614652569) |
| 绯樱 | Victoria_Rubin.vrm | [β Ver AvatarSample_4](https://vroid.pixiv.help/hc/en-us/articles/360014900233) |
| 星弦 | Vita.vrm | [β Ver AvatarSample_3](https://vroid.pixiv.help/hc/en-us/articles/360014900113) |
| 凌风 | HairSample_Male.vrm | [HairSample_Male](https://vroid.pixiv.help/hc/en-us/articles/4402614652569) |
| 森芽 | Vivi.vrm | [β Ver AvatarSample_2](https://vroid.pixiv.help/hc/en-us/articles/360014900273) |

原始文件取自 [madjin/vrm-samples 的固定版本](https://github.com/madjin/vrm-samples/tree/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta)。[sources.json](sources.json) 记录原始下载地址、许可页、输入与成品的 SHA-256、动作出处及各模型统计。

角色名为本工坊的展示名。加工包括坐标和逆绑定矩阵转换、合并重复关节权重、整理表情形变、增加五官与体型形变、服装染色、绣纹和配件建模。成品保存为可独立加载的 glTF 2.0 二进制文件。渲染图取自这些 GLB。

## 动作和佩剑

- 自然呼吸 `Poise_Loop` 和挥手 `Wave_Loop` 为本组新制动作。
- 其余 20 段取自仓库已有的 [Quaternius 动作文件](https://github.com/linian-ui/mygame/tree/899371517297ee6ba86204424d2fc861f260312e/assets/characters)，按每个人偶的骨架重定向，调整落脚与手臂间距，并以每秒 30 帧采样写入各 GLB。见 [Quaternius 的 CC0 声明](../../assets/LICENSE_CC0_QUATERNIUS.txt)。
- [Aster.glb](Aster.glb) 为本组新制的剑术预览道具，独立于游戏中的武器库。

## 预览器依赖

预览器从仓库内相对路径加载 [Three.js](../../vendor/three/) 及 OrbitControls、GLTFLoader 和 BufferGeometryUtils，遵循 [MIT 许可](../资源库/LICENSE-Three.txt)。使用工坊时无需访问底模镜像或外部 CDN。
