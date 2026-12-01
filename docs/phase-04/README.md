# Phase 04 · Placement Engine（核心，待审核）

2026-11-30 · 任务包 `Phase03_Arrangement_Phase04_MainMall_R2` 的 B 部分。**只有算法核心**：没有 Composition 工作区界面，没有发布到线上页面，没有调用任何模型。按任务包的要求，停在“三种算法在真实 Main Mall 几何上的结果”这一步，等审核后再定最终界面。

## 1. 交付了什么

| | 位置 |
|---|---|
| 引擎 | `src/place/`：`geometry.js`（几何、带种子的随机数、间距）· `environment.js`（fragment 查找、环境比较、树干与保留物）· `solvers.js`（Area fill · Pattern · Row）· `assignment.js`（assignment、重叠处理、撤销、过期）· `verify.js`（独立核查）· `index.js`（`createPlacementEngine`）|
| 审核用的案例 | `lab/place/main-mall-case.js`：真实场地 + Phase 02 演示 bed + 公开知识种子 + Phase 03 的三个手写示例 Mix |
| 引擎预览页（不是 Phase 04 界面）| `lab/place/index.html`，`?focus=bed.001 \| bed.002 \| bed.003 \| all`，`?seed=<n>` |
| 测试 | `tests/placement-tests.html`、`.js` · `tools/phase04/run_tests.py` → [qa/placement_tests.json](qa/placement_tests.json)（**28 / 28**，每项带证据）|
| 图 | [review/](review/)：4 张，由 `tools/phase04/shots.py` 从预览页取得，每张对应的结果都通过了独立核查（`review/shots.json`）。公开分支里是平面图本身的 **SVG**（文本，能被公开检查逐字扫描）；整页 PNG 截图只留在本机，因为公开检查不接受它读不了的图片 |
| Land Kit 官方文档的阅读记录 | [LANDKIT_NOTES.md](LANDKIT_NOTES.md) |

```bash
.venv/bin/python tools/phase04/run_tests.py     # 28 项，约 15 秒
.venv/bin/python tools/phase04/shots.py         # 重新截图
python3 -I tools/serve.py --port 8801           # 然后打开 http://127.0.0.1:8801/lab/place/index.html
```

## 2. 沿用了什么，没有新造什么

- **场地与 bed**：只读 Phase 02 的 Spatial Design output。演示设计的三个 bed、五个不相连的部分（68.96 / 75.34 / 69.58 m²，与任务包的参考几何一致，测试 C1 核对）。引擎**不能创建 bed**：不存在的 bed 被拒绝，画出 bed 外的区域被裁到 bed 内，要改边界回 Phase 02。
- **Mix**：只通过 Mix Contract 的读取器 `readPlacementInput(palette, mixId, { spatialOutput, geometry })` 读取（0.3.0）。读取器阻塞的，引擎也不配置。palette 文件在整个过程中逐字节不变（测试 C3、M1）。
- **环境**：一株植物落在哪个 bed × cell fragment，就用那个 fragment 的原始值，和 Phase 03 Site fit 用**同一个函数**（`evalFragment`）比较。已知不适配 → 不放；未知 → 按策略放并标记 `unknown`，从不算作已验证。
- **尺寸**：半径、高度、间距全部来自 Mix。Phase 03 图里的 glyph 尺寸不是输入（`inputs.glyphSizesUsed = false`）。
- **现有树木**：场地模型里实测的树干位置与胸径（树干半径 = dbh / 2）作为障碍；树冠只作背景显示。没有任何现有树被计数、移动或分配给 Mix。

## 3. Assignment：Mix 与几何只在这里相遇

`{ id, revision, mixId, mixRevision, pattern, target | line | points, region, seed, options, fingerprint { spatial, knowledge, mix } }`

- Area / Pattern 的 target：整个 bed（含它不相连的各部分）· zone · class group · bed 内裁出的区域。Row：完全位于**一个连通部分**内的线；跨路径、跨洞、跨两个部分的线被拒绝并说明原因。
- 同一个 Mix 可以用在多个 bed；Mix 不因任何 assignment 而改变。
- **重叠必须明说**：两个占地的 assignment 不能占同一块地。默认拒绝；`replace`（新的拿走重叠部分，旧的保留其余或被整体替换）或 `keep_existing`（新的只拿空地），都是一步，可撤销。没有面积被算两次（`ledger().sharedM2 = 0`）。Row 躺在 fill 的地面上：先解 row，fill 与 row 的植株保持间距。
- **过期**：bed 被编辑、条件 / scenario 改变、Mix 改了 revision、知识改了 → 对应 assignment 过期，求解被阻塞（`STALE`）；其它 bed 上的不受影响；线和区域保持原样，不会被悄悄改到新边界上（测试 S1）。
- `operationsFor(palette)`：Composition 该提供哪些操作，**只看保存的 Palette 里实际有哪些 arrangement**。全是 Area fill 就只有 Area fill（测试 C2）。三种算法都存在并各自通过测试，这一点不决定界面上出现什么。

## 4. 三种算法（独立实现）

**Area fill** · 目标内按步长 h（最小中心距的 1/6，5–25 cm）生成带种子抖动的候选中心；每个成员对每个候选做一次边界 / 保留物 / 树干 / 已有植株 / 环境检查；然后一次放一株：轮到的是**离它的株数份额最远**的成员；它选周围余量最小的位置（贴着边或邻株，兼顾第二近的邻株），小植物优先去“不占用大植物剩余位置”的地方。有 cluster radius 时，成员成组，每株在本组第一株的该半径内。packing ratio ρ 把组内中心距放大 1/√ρ。**轮到的成员没有位置了就停**（默认），并报告还空着多少地：继续放别的成员会改变 Mix。

**Pattern** · 候选点是真实的格点：Mix 给出网格（正方 / 三角、间距），assignment 给出方向与原点；或者直接提供点。点在目标外 → 拒绝并列出。哪一点放哪个成员在检查之前就定了（显式重复单元，或按份额均匀穿插）；**那株放不了，这个点就空着并写明原因，不拿别的成员顶替**（要顶替必须在 assignment 上明说 `pointUnfit: substitute`）。不应用单株 self spacing（点决定间距），重叠会报告。

**Row** · 沿真实中心线按**弧长**取位置：第一株在线的起点，之后按合同的中心距（rA + rB + 较大的边距）；次序是 Mix 的（显式单元或按份额）；`from_start` 保持间距并报告线尾余长，`justify` 把同样的植株拉开到最后一株落在线尾。某个位置放不了 → 留空并报告，次序继续。

三种的共同点：坐标是 bed 内的真实米制坐标，不吸附到 1 m 格；同样的输入 + seed → 同样的结果（含 id 与顺序）；返回每株的 `plantId / memberId / x / y / radiusM / heightM / bedId / fragmentId / fit / assignmentId`，以及株数、目标份额、实际份额与偏差、未解决的面积 / 点 / 位置、所用规则及其来源。

## 5. 真实 Main Mall 上的结果（seed 20261130）

![three methods](review/01_MainMall_three_methods.svg)

分图：[Area fill](review/02_Area_fill_bed003.svg) · [Pattern](review/03_Pattern_bed001.svg) · [Row](review/04_Row_bed002.svg)。实心 = 条件已知适配，浅色 = 适配未知；红色 × = 该点应放的植物在那里已知不适配，留空；○ = 离边界太近；虚线圆 = 现有树冠（背景），灰点 = 树干。

| | 目标 | 结果 |
|---|---|---|
| Area fill · Low dry carpet | Sample across the path 整个 bed（路径两侧两部分，69.6 m²）| 85 株（44 + 41，路径上 0 株）。熊果 r 0.685 m：23 株（要求 27.3 % → 27.1 %）；蓍草 r 0.275 m：62 株。地面份额 69.7 / 30.3（Mix 要求 70 / 30）。停止原因：熊果已无位置；剩余可放中心 0.1 m² |
| Pattern · Flowering rhythm | Sample bands 整个 bed（两部分），正方网格 0.556 m，方向对齐 Main Mall 轴线 | 210 个候选点，95 个放了，115 个空着：66 个因为该点应放的天人菊在半阴地**已知不适配**，49 个离边界太近。没有顶替。份额因此是 85 / 15 而不是 50 / 50，结果里如实写着 |
| Row · Dogwood row | Sample island 内 13.0 m 的中心线 | 5 株红瑞木（r 1.375 m，中心距 2.75 m），线尾余 1.99 m；其中 2 株所在位置条件已知适配，3 株未知 |

- 独立核查 12 / 12（`verify.js`：用工作区自己的几何函数、直接读 palette、逐对比较，与求解器不共用代码）。测试 M2 证明它不是摆设：把一株移到界外、把两株挤在一起、改一个株数、把植物放到已知不适配的格子上，都被抓到。
- 同一个 carpet 放到 Sample island（偏湿偏阴）：熊果在 64 m² 上已知不适配，只放出 20 株并说明原因。**这不是算法失败，是这个 Mix 不适合那块地**——引擎的回答是“放不下，原因是什么”，而不是硬填。
- 三个 Mix 是 Phase 03 的手写示例（不是 AI，不是推荐）。熊果的 spread 两个来源不一致，审核用例选了其中一个记录值；间距、次序、网格是引擎的初步提议，经确认后使用——这些都记录在结果里，都不是植物事实。演示 bed 是假设的；演示 scenario 的土壤值是假设值。

## 6. 引擎替“配置步骤”做的选择（都写在结果的 `inputs.rules` 里，带来源；请确认）

| | 现在的做法 | 备选 |
|---|---|---|
| 1 `packingRatio` 未设 | 1：间距照 Mix 写的来 | Mix 或 assignment 给出其它值 |
| 2 `bufferM` 未设 | 0 | 同上 |
| 3 边界规则 | fill / pattern：`radius_inside`（整株在目标内）；row：`centre_inside`（线就是几何，冠幅越界多少会报告）| 每个 assignment 可改 |
| 4 轮到的成员放不下 | `stop`：保住 Mix，留空并报告 | `continue`：继续放其它成员，报告份额偏移 |
| 5 Pattern 上某点放不了 | 留空 | `substitute` |
| 6 适配未知 | 放，并标记 unknown | `skip` |
| 7 Row 的起止 | 第一株在线起点，间距照写，报告余长 | `justify`、`startOffsetM` |
| 8 求解顺序 | row → pattern → fill；先解的固定，后解的避让 | – |
| 9 不同 Mix 的植株之间 | 同一条合同规则 rA + rB + max(边距) | – |
| 10 树干 | 只避开树干本身（实测半径）；不加根区缓冲，树冠不是约束 | 需要的话加一个明确的净距参数 |
| 11 网格原点 | 目标包围盒中心（方向由 assignment 给）| assignment 给原点 |
| 12 清除一个 assignment | 它之前从别人那里拿走的地不自动归还 | – |

## 7. 没做的 / 已知问题

1. **没有 Phase 04 界面**。预览页只是带图的测试台。任务包截图 05–08 的交互（选 bed、点阵预览、两点画线、Focus）在引擎里都有对应的数据与校验，但没有做成界面。
2. Area fill 的密度：单一植物约为最密排列的 83 %（9 × 9 m、r 0.4 m：100 株，六方估计 121）。它是“逐株生长”的排法，不是全局最优。
3. 半径相差很大的 Mix 较慢（0.9 / 0.4 / 0.15 m 在 81 m² 上约 4 秒）；真实案例 0.3 秒以内。
4. 局部重算（`regenerateWithin`）只做了 area fill；手动拖动 / 锁定单株等编辑没有做。
5. cluster radius 实现了并有测试（合成数据）；公开种子里没有任何 Mix 带这个值，所以真实案例没有用到。
6. 结果没有持久化格式的定稿（`placement-result` 0.1.0 只在内存与测试记录里），等界面定稿时一起定。
7. 核查的是几何、间距、数量和有记录的条件。成活、生长、竞争、养护、地下情况都不在其中。
