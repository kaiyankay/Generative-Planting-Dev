# Phase 04 · Composition

2026-11-30 · 任务包 `Phase04_Final_Composition_Handoff`。第四个阶段已接入同一个工作区：Phase 03 保存的 Mix 被放到 Phase 02 的真实 bed 上，得到每一株的坐标、三种视图和数量表。界面按定稿原型实现；页面上的每个数字都由本页的 Placement Engine 当场算出，没有回放，没有调用任何模型。

## 1. 怎么用

`01 Assign` 选一个保存的 Mix，再选真实的地：整个 bed、bed 内的一个环境 zone、同一 class 的所有 zone、手绘的区域（自动裁到 bed 内），或者在一个连通部分内点两下画中心线（Linear）。Pattern 的网格与次序来自 Mix，方向与原点属于这一次放置。`Apply mix` 调用引擎；与已有 assignment 重叠时询问 Replace / Keep existing / Cancel。

`02 Planting` 是结果：Plan（每株按真实半径）、Axo（有记录高度的按高度成体，没有的只画占地并说明）、Section（沿所选 bed 的真实地形剖切，A / A′ 可拖动）。点 bed 看数量、份额（按冠幅面积或株数，照 Mix 的口径）、适配与空点原因；点单株看它自己的数据。Area fill 可以 Keep / Move 单株，可以 Refine（整块或手绘区域重排，先预览，再 Apply / Discard，可 Undo）。

`03 Schedule` 从当前有效结果按植物 id 计数，可导出 CSV。右上 `⋯` 保存 / 打开 Composition 文件、导出平面图 SVG；`Load demo design` 是带确认的示例入口（三个示例 bed + 手写示例 Mix，由引擎现场配置，得到 85 / 95 / 5）。

工具随保存的 Palette 出现：Palette 里只有 Area fill 时，页面上没有中心线和网格控件。Arrangement 只读自 Mix，这里不能改，也没有密度 / 聚集控件。

## 2. 位置

| | |
|---|---|
| 界面 | `src/compose/`：`compose.js`（三个状态、对话框、保存）· `compose.css`（定稿原型的样式，限定在 `.cx`）· `plants3d.js`（场景里的植株）· `demo.js` |
| 引擎 | `src/place/`：原有六个文件 + `project.js`（assignment、结果、锁定三者一起改、一起撤销；单株编辑；Schedule；Composition 文件） |
| 既有文件的改动 | `src/design/ui.js` 等只加了阶段入口；`src/site/sectionview.js` 增加可选的植株层。Phase 01–03 的界面与数据没有重做 |
| 测试 | `tools/phase04/run_tests.py`（引擎 44 项）· `tools/phase04/e2e.py`（页面 24 步，真实鼠标点击）|

```bash
.venv/bin/python tools/phase04/run_tests.py     # 引擎，约 25 秒 → qa/placement_tests.json
.venv/bin/python tools/phase04/e2e.py           # 页面验收，约 4 分钟 → qa/composition_e2e.json，截图在 qa-local/shots/
GP_URL=https://kaiyankay.github.io/Generative-Planting-Dev/ .venv/bin/python tools/phase04/e2e.py   # 同样的步骤跑线上页面
```

## 3. 引擎这一轮修了什么

审核时确认的默认值不变（packing 1、buffer 0、空点留空、未知标记、row → pattern → fill、可撤销的替换）。三个审核案例仍是 **85 / 95 / 5**，逐株与修改前相同。

1. **边界分两种。** 物理边界（bed 外沿、洞、两部分之间）之外是铺装或草地；内部边界（zone、手绘区域、另一个 assignment 的分界）只决定这株属于谁。现在：中心必须在自己的 assignment 内；edge rule 与 buffer 只对物理边界量；树冠可以越过内部边界，前提是间距成立，越过多少记在每株上（`overInternalM`）。之前 zone / 区域目标把内部边界也当成墙，窄 zone 里放不进大植物。
2. **障碍一律避开整株。** 现有树干与保留物在任何 edge rule 下都按整个半径避让；之前 row（centre_inside）只避开中心。
3. **Row 越界分开报告。** 越出 bed 边缘多少、其中越到铺装上多少（`overPathM`，读场地模型的 hardscape）。
4. **保留的植株重新检查。** 锁定或“区域外保留”的植株在重排时会对场地、别的 assignment、彼此再查一遍；不通过的逐个点名说明原因，不会悄悄留下，也不会悄悄丢掉。
5. **单株编辑有真实约束。** Move 用与求解器相同的检查（边界、障碍、环境、所有其它植株），不通过就拒绝并说原因，不做自动挪位；编号不变、自动锁定。Pattern 与 Row 的位置就是图案与次序本身，所以不提供移动 / 锁定 / 局部重排。每次编辑后独立核查（`verify.js`，12 项）再跑一遍，不通过则整步撤回。
6. **新植株不占用旧编号。** 同一 assignment 内编号只增不复用，导入文件后也一样。
7. **后加的 row 压在已有 fill 上：** 只拿走挡路的植株，其余原地不动，空隙补上；锁定的植株不让，row 在那里留空并报告。
8. **停止与继续。** Area fill 停止时写明是哪一种植物没有位置、被什么挡住；“继续放其它植物”必须在对话框里明确接受份额偏离，已有植株不动。

新增 16 项测试（B 边界 5 · E 编辑 6 · T trial / 停止 2 · F 文件与 Schedule 3），原有 28 项中 2 项按新规则改写（zone 目标的边界断言、版本号）。

## 4. Composition 文件（`planting-intelligence/composition` 1.0.0）

`assignments`（Mix、几何、seed、选项）· `results`（每个 assignment 的结果原样：每株坐标、适配、trial 状态）· `locks` · `fingerprints`（spatial / knowledge / mixes）。浏览器里自动保存，刷新或导入时**原样恢复，不重新配置**（测试核对坐标与每个结果的求解时间）。bed、条件、知识或 Mix 变了的 assignment 显示为 Out of date：原结果留在图上、变淡、不进任何合计，由设计者点 Re-check 才在当前几何上重排。Phase 03 自己判为 stale 的 Mix 不会被配置，页面会指回 Intention & Mix。

## 5. 验收

- 引擎 44 / 44；页面 24 / 24（1440×900 与 1024×768，含定稿 01–11 对应的状态、Axo、Section、刷新、文件往返、过期、仅 Area fill 的 Palette）。
- 全阶段回归（含本机私有知识层）：见 `qa/regression_summary.json`。Phase 01–03 各套件全部通过；公开种子上的两套与之前相同（引擎 58 / 98、页面 25 / 28：B01、B02、E02fix 需要本机知识层）。Phase 02.2 的三步（阶段条 1.1–1.3）按“04 已可进入”改写。
- 截图是实际页面。公开分支的检查不接受它读不了的图片，所以 PNG 不入库：本机在 `docs/phase-04/qa-local/shots/`，每一步的文字证据在 `qa/composition_e2e.json`；平面与剖面另存为可读的 SVG：[review/Composition_plan.svg](review/Composition_plan.svg)（页面自己的“Save plan drawing”导出）、[review/Composition_section.svg](review/Composition_section.svg)（页面画出的剖面原样）。

## 6. 遗留

1. 公开知识种子里只有少数植物有高度与冠幅：Axo 中没有高度的只画占地，Section 中按该形态的典型高度淡显并标 “?”。
2. 满铺的 bed 里几乎没有空位，Move 只能在邻株留出的余量内移动；没有做“删除单株”。
3. bed 被改过以后要先到 Intention & Mix 重新检查 Mix，再回来 Re-check：两步，页面会提示，但没有合成一步。
4. 清除一个 assignment 不会把它之前让出的地自动还给别的 assignment（审核时确认的做法）。
5. Area fill 是逐株生长的排法，密度约为最密排列的 83 %；半径相差很大的 Mix 较慢。很大的设计存进浏览器可能超出容量，页面会提示改用文件。
6. 核查的是几何、间距、数量和有记录的条件。成活、生长、竞争、养护、地下情况都不在其中。
