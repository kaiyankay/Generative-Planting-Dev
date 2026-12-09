# Planting Intelligence · Demo Film · 视觉导演方案 02

状态：Visual Storyboard 完成，等待 designer 审阅。本轮没有渲染影片，没有改动产品、Main Mall 设计或上一版影片，没有调用 Live AI。

- Storyboard：`index.html`（本地 `pi-storyboard-02`，端口 8832）
- 范围：Tool 开场、Phase 01、Phase 02、到 Phase 03 的交接，共 8 段，2:23
- 产品：锁定版本 `6cab752`，真实 Main Mall 项目（11 beds，1,117 m²，31 zones）

## 一句话

**画面不动，图纸在动。** The drawing moves. The frame holds.

上一版的问题不在缓动和速度。它把镜头当成了叙事工具，所以只能不断推近、拉远。这一版把镜头固定下来，让设计信息自己形成、对位、叠加、分割。

## 四条规则

1. **两个画框，一次移动。** Phase 01 用产品自己的 Exploded 轴测视角。Phase 02 用草坪条带的平面视角。两个阶段里唯一一次镜头移动，是总平面落到草坪上。
2. **动的是信息，不是视口。** 每个转场都由图层、线条和遮罩完成。
3. **Tool 整屏出现。** 真实界面完整、静止地出现。重要的控件从真实截图里取出，放大后摆在图纸旁边，不靠放大整个页面去看。
4. **每个画面都注明身份。** 左下角标注三种之一：Tool · real capture；Drawing · real project data；Diagram。

## 八段

| # | 段落 | 时长 | 画面怎样动 |
|---|---|---|---|
| 00 | Tool opens | 0:06 | 真实开始页，点击 Main Mall，留下一个空的场地框 |
| 01 | Layer-based Site Assembly | 0:30 | 七个文件逐一画进同一个框 → 整叠平面转成轴测并按层升起 → 交给真实的 Exploded 视图 → 真实点选图层 → 产品自己的重组动画 |
| 02 | Conditions | 0:20 | 真实 3D→Plan → 总平面落到草坪 → 真实 Conditions 页 → 同一块草坪拆成五条读数 → Sun 与 Canopy 合并成 Habitat classes |
| 03 | Reference & Planting Idea | 0:14 | 里山花园照片上读出三点 → 概念手稿按场地比例画出 → 同样三点在手稿上再出现 |
| 04 | Concept to Beds | 0:17 | 手稿滑到真实草坪上并对位 → 真实 bed 轮廓沿铅笔线画出 → 手稿淡出 → 真实 Import shape 预览 → Add 11 beds → 选中一个 bed |
| 05 | Conditions × Beds → Zones | 0:22 | Conditions 与 Beds 两条图落到同一块地 → 一条读线扫过，bed 外的条件退去，bed 内的留下 → zone 线画出，轮廓不变 → B05 放大三倍，四个 zones |
| 06 | Designer Priority | 0:26 | B04 与真实控件并排 → 点 Spatial，边界不变，内部重读 → 三种读法各一行，每个 bed 从 designer 选的那一行落下 → 真实 framework |
| 07 | To Phase 03 | 0:08 | framework 不动，三句话收束，进入真实的 03 Planting Strategy 首屏 |

英文旁白草稿在 storyboard 每段下方，带时间码。

## 真实与示意

所有 Tool 画面都是 `6cab752` 的截图。所有 Drawing 都是产品自己渲染的图层、条件图和 zones，只做了裁切、排序和移动。几何（bed、zone、图层四角）由产品在截图时投影到屏幕。

**图片 → Beds，Tool 实际支持什么：**

- 图片只作为 reference 保存。产品原文：“Nothing is recognised in a picture.”
- Beds 有两条真实路径：在 Tool 里画（Whole bed、Polygon、Freehand、Brush、Presets），或用 Import shape 读入 GeoJSON 的闭合轮廓，预览后再加入。
- **没有图片识别边界的功能。** 本轮没有开发，也没有伪装。

所以第 04 段的做法是：手稿叠到真实草坪上，属于 Diagram；旁白说 “drawn in the tool, or imported as a shape file”；然后给真实的 Import shape。

**Phase 01 的边界：** Tool 能读 DXF、OBJ、GeoJSON 的地形。Main Mall 的其余图层来自预先准备的开放数据模型。影片把它们作为真实模型的图层和真实来源展示，没有演出逐个文件上传。

## 请 designer 决定

1. 方向是否成立：两个固定画框，图纸自己动。
2. 里山照片上的白线是我的读法，请确认或重画。照片在影片中的使用许可还没有确认。
3. 第 04 段保留 shape 文件导入，还是改成在 Tool 里手画一个 bed（需要补一次截图）。
4. 时长 2:23。如果上限是 2:10，可以从第 03 段和第 06 段各收几秒。
5. 英文旁白的措辞和语气。

## 已知限制

- 31 zones 在 Global Habitat 和混合 priority 下数量相同，是这个项目的真实结果，不是笔误。
- 第 01 段选中 Existing trees 后回到全场地的那一下是 storyboard 的叠化，正片需要补一个真实的取消选择。
- 字幕条在个别 Tool 画面上压到底部的 Claude 输入条。Storyboard 里可以关掉字幕。
- 动画只在 headless Chrome 逐帧检查和浏览器面板里播放过，没有渲染成视频看实际节奏。

## 文件

```
Visual_Direction_02/
  index.html  sb.css  sb.js  data.js     storyboard
  assets/                                 图片、字体、GSAP
  capture/sb_capture.mjs                  本轮补拍的干净图层和条带（产品未改）
  capture/sb_check.mjs                    逐帧检查
  tools/build_assets.py                   从截图生成 storyboard 图片和 data.js
```
