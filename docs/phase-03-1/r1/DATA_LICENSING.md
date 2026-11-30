# 数据许可与公开版本的 Git 历史 · Phase 03.1 R1

**当前分支 `feature/phase-03-1-mix-engine` 不能推送。** 它的旧提交（`f511b7f`、`f907391`）里含有许可未明确的数据；即使 R1 之后工作区里已经没有这些文件，推送分支仍会把旧提交一起公开。

## 1. 哪些数据许可未明确，现在在哪里

| 数据 | R0 的位置（已在旧提交里）| R1 的位置 | 状态 |
|---|---|---|---|
| 本地研究记录（Great Plant Picks、Grow Green Guide、E-Flora BC、ISCBC 的结构化取值，17 种植物）| `data/knowledge/src/regional_research_2026-11-29.json` | `data/knowledge/private/src/`（git 忽略）| GPP 页脚声明文字版权；Grow Green 的版权声明 PDF 未打开。待你逐来源判断 |
| 由它生成的 216 条 claim | 混在 `data/knowledge/seed.json` 里 | `data/knowledge/private/regional_supplement.layer.json`（git 忽略）| 同上 |
| 新 survey 导出里的一条使用经验（转述）| 不存在 | `data/knowledge/private/survey_experience.layer.json`（git 忽略）| 措辞待你审阅后才考虑公开 |

**没有删除任何本地知识**：两层数据都在本机，引擎照常加载，完整测试（89 项）照常通过。

被跟踪的 `data/knowledge/seed.json` 现在是**公开基础**：旧 planting-db / Knowledge Workspace 的公开副本 + 组合结构 + survey 名称计数，不含补充层的任何记录（测试 `R1-L` 断言）。

## 2. 可替换的数据输入机制

- `data/knowledge/layers.json`（被跟踪）列出可选的知识层；层文件存在就加载，不存在就跳过并在 `store.layersMissing` 里报告。
- 层文件格式 `planting-intelligence/knowledge-layer`：`sources`、`plants`（新增或补全已有实体）、`claims`，带自己的 `revision`、`visibility`、`licence`。
- 知识版本 = 公开种子版本 + 各层版本（例：`kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064`），写进每个导出的 palette（`knowledgeLayers`），所以一个 mix 是用哪些数据做的始终可查。
- 换一套区域数据（例如你自己核实过、许可清楚的记录）：写一个同格式文件，在 `layers.json` 里列出即可，引擎和测试路径都不用改。测试 `R1-L` 用一个临时层演示了这一点。
- 没有私有层时引擎仍可运行：`.venv/bin/python tools/phase03_1/run_tests.py --public` 是只用公开种子的运行（49/89 通过；其余测试需要区域植物，按设计在这种模式下失败，脚本会说明）。

## 3. 准备公开版本的干净历史

脚本：`tools/phase03_1/make_public_branch.sh [分支名]`（**只在本地建分支，不推送**）。

做法：从已经公开的基线（`origin/feature/phase-02-2-claude-integration`，即 `b6caecd`）新开一个分支，把当前已提交的工作树作为**一个**提交放上去。新分支的历史里只有这一个新提交，旧的含数据提交不在其中。脚本随后检查该分支的全部历史：

1. 路径 `regional_research_2026-11-29.json`、`regional_supplement.json`、`data/knowledge/private/` 不出现在任何提交里；
2. 任何 blob 都不含补充 claim 的固定标记（`proposed 2026-11-29; value and licence not yet reviewed`）；
3. 不含 survey 的 response id 形态的字符串。

任一项不满足即失败并不留下分支。

**以后公开时请推送那个干净分支，不要推送 `feature/phase-03-1-mix-engine`。** 本地的工作分支可以保留作为私有历史。

## 4. 需要你判断的三件事

1. **补充层能否公开，按来源分别决定。** 如果某个来源可以公开，把它的记录从私有层移到一个公开层即可（同一格式）。
2. **文档里的派生数值。** `docs/phase-03-1/r1/R0_R1_COMPARISON.md`、`data/r1_outputs.json`、`../contract/*.example.json` 等输出里出现了这 17 种植物的个别派生值（例如 “growgreen: 3 m；gpp: 1.52 m”、光照类别、半径），带来源 id，没有原文。R0 的审核包也是这种情况。如果你认为这些也不应公开，运行脚本时用 `EXTRA_EXCLUDE="docs/phase-03-1/r1/data docs/phase-03-1/contract"` 之类的路径把它们排除在公开提交之外。
3. **测试 fixture 里的 Hakonechloa 条目**（`tests/fixtures/mix-proposal-fixtures.json` 的 `enrichment`）：8 条带页面 URL 的短数值（高、宽、光照、耐寒分区），取自 Great Plant Picks、Missouri Botanical Garden、RHS 的公开页面，用于演示知识扩展路径。同样是事实性短值，是否保留在公开仓库由你定；排除它会让 `R1-K` 的第一项测试无法运行。

## 5. Survey

- 公开种子里新导出（2026-11-30，16 份）仍只有名称与计数。
- 旧导出（r01–r15）的使用经验早已在公开的 Knowledge Workspace 基础里（`practitioner_note` 等），R1 让它们在 mix 的 Sources 视图里显示为 “他人的经验”，不是当前用户的观察或偏好。
- 新导出比旧基础多出的使用经验只有一条（第 16 份回答对一种植物的说明）。它以**转述**形式进了私有层，不含回答 id、日期和原句。脚本 `tools/phase03_1/make_survey_experience.py` 会核对每条转述确实对应导出里的一条说明。
- 原始 CSV、`plant_candidates` 文件始终在仓库之外，脚本拒绝读取放在仓库里的副本。
