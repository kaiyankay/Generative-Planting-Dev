# Mix Palette · Phase 03 → Phase 04 的数据合同

2026-11-30 · schema `planting-intelligence/mix-palette` · version `0.1.0` · 代码 `src/mix/schema.js`、`palette.js`、`placement.js`

这是 “Intention & Mix” 阶段交给 “Composition” 阶段的东西：**使用者选定保留的若干 mix，作为可复用的设计对象**。里面没有植物位置，没有数量，没有“哪个 mix 放在哪个 bed”。同一个 mix 可以用在多个 bed；同一个 class 可以用不同的 mix。

| 文件 | |
|---|---|
| [contract/mix-palette.schema.json](contract/mix-palette.schema.json) | JSON Schema，由 `src/mix/schema.js` 写出 |
| [contract/mix-palette.example.json](contract/mix-palette.example.json) | 真实运行导出的 palette：两个 mix，一个 `parameter_ready`，一个列植 `draft` |
| [contract/placement-input.example.json](contract/placement-input.example.json) | 读取器对这两个 mix 的输出 |
| [contract/retrieval.example.json](contract/retrieval.example.json) | 第一个 mix 背后的检索结果（长列表截短）|
| [contract/mix-tool-schemas.json](contract/mix-tool-schemas.json) | 为后续接入模型准备的工具定义（未注册、未发送）|

示例由 `tools/phase03_1/make_examples.py` 在真实 Main Mall 数据 1.1 上生成，用的是**假设的**演示设计（示例 bed、假设土壤场景）和手写 fixture（不是 AI）。它们不是种植建议，也不是 UBC 的设计。

## 1. 结构

```jsonc
{
  "schema": "planting-intelligence/mix-palette", "schemaVersion": "0.1.0", "exportedAt": "…",
  "producedBy": { "stage": "03 Intention & Mix", "engine": "mix-engine@0.1.0" },
  "siteRegion": { "siteId", "regionId", "label", "sourceRefs": [] },      // 来自站点预设
  "spatialRef": { "schema", "schemaVersion", "site" },
  "spatialFingerprint": { "siteData", "rule", "scenario", "fields", "beds": { "<bedId>": revision } },   // Phase 02 的 fingerprint，结构与语义原样
  "knowledgeRevision": "kb-…+Ne:…", "knowledgeSeed": "kb-…",
  "intents": [ { "id", "originalText", "scope", "method", "requests": [ { "text", "kind", "query?", "compose?", "from" } ] } ],
  "mixes": [ /* 见 §2 */ ],
  "palette": [ "mix.001", "mix.002" ],                                   // 选中的 mix id；不是 bed 分配
  "sources": [ "gpp", "growgreen", … ],
  "assumptions": { "A-L1": …, "A-M1": …, "A-D1": …, "A-P1": …, "A-W1": …, "A-W2": … },
  "knowledgeDelta": { … } | null                                         // palette 引用到的用户自加知识
}
```

## 2. 一个 mix

| 字段 | 内容 |
|---|---|
| `id` · `revision` · `name` | 稳定 id；每次编辑 revision + 1 |
| `method` | `manual` · `deterministic_prototype` · `test_fixture` · `live_model` |
| `intentRefs` | 指向 `intents[]` |
| `scope` | `allBeds` · `selectedBeds` · `bed` · `zone` · `classGroup`：mix 被**校验**时面对的范围，不是分配 |
| `weightBasis` | 恒为 `relative_count` |
| `members[]` | 见下 |
| `recipeRefs` | 用到的角色结构与配方 id |
| `relationships[]` | `{ kind, memberRefs, basis: recorded \| derived \| design_proposal, refs, method? }` |
| `placementRules` | `pattern`（`area_fill` · `points` · `row` · `custom` · `unknown`）· `packingRatio` · `seed` · `bufferM` · `layerSequence` · `geometryRef` |
| `validation` | `readiness` · `checks[]` · `blockers[]` · `warnings[]` · `assumed[]` · `fit` · `fingerprint` · `knowledgeRevision` |
| `claimPins` | mix 依赖的每条 claim 的内容标记 |
| `structureRef` · `provenance` | 所用结构及其出处；方法标签、空缺角色、编辑历史 |

成员：

| 字段 | 内容 |
|---|---|
| `id` | 槽位 id（`m1`…）。替换植物时**不变**；被移除后不再使用 |
| `plantId` · `plantName` | 知识库里的实体 |
| `role` · `roleId` | 在本 mix 里的角色（用法，不是植物学分类）|
| `weight` | 相对数量，有限且 ≥ 0 |
| `radiusM` · `heightM` | 操作半径与高度，米；未知为 `null` |
| `spacing` | `{ kind: center_to_center_m \| edge_gap_m, valueM }` 或 `null`（未选）|
| `clusterRadiusM` | 米或 `null` |
| `claimRefs` | 这个成员依赖的 claim id |
| `parameterBasis[]` | 每个参数的来历：`claim_derived` · `user_selected` · `design_assumption` · `unknown`，附 `refs` 与说明 |
| `nicheRules[]` | 可比较的耐受规则：`{ field, operator, value, unit, claimRefs, check, assumption, tier }` |

`null` 就是未知。合同里没有任何地方用默认值顶替。

## 3. readiness 的含义

| 值 | 含义 |
|---|---|
| `draft` | 配置步骤需要的东西缺了；`blockers` 逐条说明 |
| `conditional` | 参数齐了，但有的仍是未经确认的设计假设（列在 `assumed`）|
| `parameter_ready` | 参数齐了，且每一项是 claim 推导或用户选择 |
| `stale` | 是为设计或知识的较早状态算的 |

**`parameter_ready` 只说明读取器的输入齐备**，不说明场地适配、配置可行或长期表现。场地适配在 `validation.fit`：三个并列的面积读数（`anyMember` 并集 · `allMembers` 交集 · `everyRole` 每角色）和 `established`。示例里的第一个 mix 是 `parameter_ready`，同时 `fit.established` 为 `false`。

## 4. 间距与权重的约定（v0.1 的设计决定）

| | 约定 |
|---|---|
| `center_to_center_m` | 同一成员两株中心之间的距离 |
| `edge_gap_m` | 同一成员两株边界（操作半径圆）之间的距离 |
| 同一成员 | 中心距 = 2r + 边距；边距 = 中心距 − 2r |
| 两个不同成员 | 中心距 = rA + rB + max(A 的边距, B 的边距) |
| 负边距 | 同一成员的植株按设计重叠：允许，并报告 |
| 权重 | `relative_count`：数量的目标份额，归一后合计为 1。实际株数与覆盖由配置产生 |
| `packingRatio` · `bufferM` · `seed` | 未设为 `null`，由配置步骤选择并记录；这里不给默认值 |

“两个不同成员取较大的边距”是 v0.1 的决定，不来自任何来源，Phase 04 可以改。

## 5. 运行时检查（`checkPalette`）

schema 只查结构。读入时还要查：

- `palette` 里的 id 都在 `mixes` 里；`intentRefs` 都能解析；成员 id 不重复；
- 每个 `plantId` 在知识库里（用户自加的植物靠文件里的 `knowledgeDelta` 带过来）；
- 每个 `claimRefs` 存在；内容标记与 `claimPins` 不同的列为警告（“钉住之后变过”）；
- `claim_derived` 的参数必须有 claim；至少一个权重为正；关系的 `memberRefs` 都是本 mix 的成员；
- 没有几何的 `row` / `points` 不能是 `parameter_ready`；有 blocker 的不能是 `parameter_ready`；
- 给了当前空间设计时：站点一致；scope 指向的对象存在（不存在是警告，不改指）；fingerprint 的变化列为警告。

错误使文件不可用；警告不使文件不可用。导出 → 读入 → 再导出，除时间戳外逐字节相同（测试 A10）。

## 6. 什么时候作废

沿用 Phase 02 的 `changedSince(fingerprint, out)`，语义不变：

| 变化 | 哪些 mix 变 `stale` |
|---|---|
| scope 内的 bed 被编辑、切分、合并、删除 | scope 含该 bed 的 mix |
| 新增 bed | 只有 `allBeds` 与“不限 bed 的 classGroup”（它们是全体 bed 的汇总）|
| 条件记录增删改、切换 scenario、字段定义改变 | 全部（cell 值可能变了）|
| 分类规则改变 | 只有 `zone` 与 `classGroup`（class 身份变了）；整块 bed 的 scope **不作废**，原始值与几何仍有效 |
| 选择、工作范围改变 | 无 |

作废的 mix **保留成员与配比**，只重做校验（`revalidate()` 只碰作废的那些）。scope 指向的 bed 被删除、或 zone 在新规则下不存在时，mix 报告 scope 缺失，停在 `draft`，**不会被悄悄改指到别的 bed 或 class**。

## 7. Phase 04 的最小读取器（`readPlacementInput`）

`readPlacementInput(palette, mixId, { spatialOutput })` → `{ ready, blockers, warnings, input }`。不需要模型。

给出的 `input`：`pattern`、`geometryRef`、`packingRatio`、`bufferM`、`seed`、`layerSequence`、未设项清单；每个植物的 `memberId`、`plantId`、`role`、`targetCountShare`、`radiusM`、`heightM`、`selfEdgeGapM`、`selfCenterDistanceM`、`clusterRadiusM`、`niche`、各参数的 basis、`claimRefs`；scope 在当前设计里对应的 bed / zone 及面积；`fit`。

不给出：植物位置、株数、覆盖度、bed 分配、生态表现（列在 `notProvided`）。

blocker 的例子（都来自真实运行）：`m1 (Carex testacea): no spacing selected` · `a row without a centre line cannot be placed` · `pattern "custom" has no reader` · `… no operational radius` · `the mix is stale …` · `the scope names bed.003, which is not in the current design; it is not re-aimed at anything else`。

## 8. 相对任务包建议稿的改动

建议稿是 `MIX_CONTRACT.schema.json` 0.1.0。实现时的改动都是增加或澄清，没有删掉建议稿的字段：

| 改动 | 原因 |
|---|---|
| 顶层增加 `schema` | 与 Spatial Design output 一致：文件自己说明是什么 |
| 检查状态增加 `mixed` | 面积类检查常常既有适配又有不适配，四个值说不清；三块面积同时给出 |
| 成员增加 `plantName`、`roleId`、`targetCountShare`；niche 规则增加 `check`、`assumption`、`tier` | 可读性；说明规则由哪条假设、哪一层的 claim 得来 |
| mix 增加 `structureRef`、`provenance`、`claimPins` | 结构出处；方法标签与历史；钉住 claim 的修订 |
| `validation` 增加 `warnings`、`assumed`、`fit`、`fingerprint`、`knowledgeRevision`、`contextKey` | readiness 只说参数，适配另放；知道是对哪个状态算的 |
| 顶层增加 `producedBy`、`exportedAt`、`spatialRef`、`sources`、`assumptions`、`knowledgeDelta` | 自描述；用户自加的植物随文件走 |
| `intents[].requests[]` 增加 `query`、`compose`、`from` | 保留结构化的请求与“来自记住的偏好”的标记 |

版本号保持 `0.1.0`：建议稿没有被发布或消费过，这是它的第一个实现。
