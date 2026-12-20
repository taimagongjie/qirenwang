# 源码目录（美化还原）

原站 JS 是压缩但**未混淆变量名**的构建产物，没有 sourcemap。以下为 Prettier 美化后的可读版本，行为与原文件完全一致。

| 文件 | 原始文件 | 说明 |
|---|---|---|
| `start.js` | `assets/start-b1a1817b73b180bb.js` | 启动器：横屏门禁、按顺序加载 engine/data/game |
| `engine.three-r180.js` | `assets/engine-7c4b11e13ce3bb95.js` | Three.js r180 + fflate + GLTFLoader/DRACO/KTX2 等封装，以及资源解码函数 `sb()` |
| `data.js` | `assets/data-c3297bb76a4f743c.js` | 资源清单、音画索引 `soundBank`、车辆模型数组、关卡与演出数据 |
| `game.js` | `assets/game-a55df23381e1a64c.js` | 玩法主体：物理、碰撞、交锋、绝招、AI、HUD、菜单、状态机 |
| `game-函数大纲.txt` | — | game.js 顶层函数/常量及行号索引 |
| `data-函数大纲.txt` | — | data.js 顶层函数/常量及行号索引 |

## 从哪里开始读

- 资源解码：`engine.three-r180.js` 搜索 `invalid gzip data` 或 `模型下载失败` 附近的 `sb()`；
- 主循环：`game.js` 的 `animate()` / `update()` / `draw()`；
- 状态机：`game.js` 的 `state`（`boot → home → count → fight → finish → score`）与 `begin()`；
- 驾驶物理：`drive()`、`moveCar()`、`physics()`；
- 交锋：`clash()`、`meetBlades()`、`tickExchange()`；
- AI：`pilots`、`decide()`、`ai()`；
- 绝招：`startUlt()`、`timeline()`。

> 仅供个人学习研究。原作者的声明：本试玩包未开源，不得转载、重新打包发布、倒卖或商用。
