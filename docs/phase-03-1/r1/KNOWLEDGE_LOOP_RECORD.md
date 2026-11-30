# 知识扩展路径的实际操作记录 · Hakonechloa macra

New plant → Knowledge enrichment → Refresh affected member → Revalidate Mix

由 `tools/phase03_1/r1_outputs.py` 从真实运行生成。场地：S2（bed.001，土壤未知）；起点是设计路径 fixture P-S2 保存到 palette 的 mix。

知识条目的来历：TEST FIXTURE · knowledge items for Hakonechloa macra, each read from the page named on 2026-11-30 · the cited ones are unverified, the model statement is invented for the test。模型调用 0 次。

## 0 · the mix before

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Mahonia nervosa | Low evergreen edge | 2 (count) | 2 | 0.605（claim_derived）| — | light: full_sun, part_shade, shade_under_canopy, shade_no_canopy；moisture: dry, moist | supported (selection) | supported | 概念 Mix | Provisional concept · conditions unknown, neither passed nor failed |

这个 mix 还需要的知识：flowering months: coarse

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064` · mix 修订 1 · 该植物可用 claim 0 条 · 待确认的模型陈述 0 条

## 1 · replace a member with a plant the base does not hold

用户 / 模型：Replace Mahonia nervosa with Hakonechloa macra.　·　操作类型：**设计变化 + 知识变化（同一回合，分别记录）**　·　`replace m3 with Hakonechloa macra`

预览 · 知识：adds the plant "Hakonechloa macra" as a provisional name (nothing known about it)

预览 · mix：m3 plant: "mahonia-nervosa" -> "my:hakonechloa-macra"　·　保留：id、role、proportion (count share 2)

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Hakonechloa macra | Low evergreen edge | 2 (count) | 2 | —（unknown）| — | 无 | unknown (none) | unknown | 概念 Mix | Provisional concept · conditions unknown, neither passed nor failed |

这个 mix 还需要的知识：light exposure: missing (required)；soil moisture tolerance: missing (required)；spread: missing (required)；height: missing；hardiness (USDA system): missing；a regional record: missing

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+1e:9890a832` · mix 修订 2 · 该植物可用 claim 0 条 · 待确认的模型陈述 0 条

## 2 · a model statement without a source

用户 / 模型：(a model offers: "Usually grown in part shade.")　·　操作类型：**知识变化**　·　`add knowledge on Hakonechloa macra (model statements: pending until accepted)`

预览 · 知识：keeps a model statement on my:hakonechloa-macra: exposure (no source); pending: nothing is computed from it until the user accepts it

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Hakonechloa macra | Low evergreen edge | 2 (count) | 2 | —（unknown）| — | 无 | unknown (none) | unknown | 概念 Mix | Provisional concept · conditions unknown, neither passed nor failed |

这个 mix 还需要的知识：light exposure: missing (required)；soil moisture tolerance: missing (required)；spread: missing (required)；height: missing；hardiness (USDA system): missing；a regional record: missing；a model statement waiting for the user: pending_model_statement

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+2e:37b23d68` · mix 修订 2 · 该植物可用 claim 0 条 · 待确认的模型陈述 1 条

## 3 · refresh the member: refused, nothing usable was added

用户 / 模型：Use what you just said.　·　操作类型：**设计变化**　·　`refresh m3 from the knowledge`

**被拒绝**：`NO_CHANGE` — the knowledge gives these members nothing new

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Hakonechloa macra | Low evergreen edge | 2 (count) | 2 | —（unknown）| — | 无 | unknown (none) | unknown | 概念 Mix | Provisional concept · conditions unknown, neither passed nor failed |

这个 mix 还需要的知识：light exposure: missing (required)；soil moisture tolerance: missing (required)；spread: missing (required)；height: missing；hardiness (USDA system): missing；a regional record: missing；a model statement waiting for the user: pending_model_statement

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+2e:37b23d68` · mix 修订 2 · 该植物可用 claim 0 条 · 待确认的模型陈述 1 条

## 4 · the user cites three pages (unverified)

用户 / 模型：Here is what Great Plant Picks, Missouri Botanical Garden and the RHS give.　·　操作类型：**知识变化**　·　`add knowledge on Hakonechloa macra (from the user)`

预览 · 知识：adds a cited, unverified claim on my:hakonechloa-macra: regional_selection；adds a cited, unverified claim on my:hakonechloa-macra: exposure；adds a cited, unverified claim on my:hakonechloa-macra: water_drainage；adds a cited, unverified claim on my:hakonechloa-macra: mature_spread；adds a cited, unverified claim on my:hakonechloa-macra: mature_height；adds a cited, unverified claim on my:hakonechloa-macra: hardiness_zone；adds a cited, unverified claim on my:hakonechloa-macra: mature_spread；adds a cited, unverified claim on my:hakonechloa-macra: mature_spread

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Hakonechloa macra | Low evergreen edge | 2 (count) | 2 | —（unknown）| — | 无 | unknown (none) | unknown | 概念 Mix | Provisional concept · conditions unknown, neither passed nor failed |

这个 mix 还需要的知识：spread: sources_apart (required)；a model statement waiting for the user: pending_model_statement

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+3e:f0848906` · mix 修订 2 · 该植物可用 claim 8 条 · 待确认的模型陈述 1 条

## 5 · refresh the member from the grown knowledge

用户 / 模型：Read that plant again.　·　操作类型：**设计变化**　·　`refresh m3 from the knowledge`

预览 · mix：m3 heightM: null -> 0.61；m3 nicheRules: [] -> ["light","moisture"]；m3 claimRefs　·　保留：id、plant、role、proportion (count share 2)

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Hakonechloa macra | Low evergreen edge | 2 (count) | 2 | —（unknown）| — | light: full_sun, part_shade, shade_under_canopy；moisture: moist | supported (selection) | supported | 概念 Mix | Provisional concept · conditions unknown, neither passed nor failed |

来源尺寸不一致，可选的记录值：gpp 1.83 m -> r 0.915；mobot 0.3–0.61 m -> r 0.228；rhs 0.1–0.5 m -> r 0.15

这个 mix 还需要的知识：spread: sources_apart (required)；a model statement waiting for the user: pending_model_statement

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+3e:f0848906` · mix 修订 3 · 该植物可用 claim 8 条 · 待确认的模型陈述 1 条

## 6 · the user chooses one of the recorded spreads

用户 / 模型：Take the Missouri figure.　·　操作类型：**设计变化**　·　`choose the radius recorded by mobot`

预览 · mix：m3 radiusM: null -> 0.228

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Hakonechloa macra | Low evergreen edge | 2 (count) | 2 | 0.228（user_selected）| — | light: full_sun, part_shade, shade_under_canopy；moisture: moist | supported (selection) | supported | 概念 Mix | Provisional concept · conditions unknown, neither passed nor failed |

这个 mix 还需要的知识：a model statement waiting for the user: pending_model_statement

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+3e:f0848906` · mix 修订 4 · 该植物可用 claim 8 条 · 待确认的模型陈述 1 条

## 7 · provisional spacing for the whole mix (rule P-S1)

用户 / 模型：Give me a first spacing.　·　操作类型：**设计变化**　·　`propose provisional spacing (rule P-S1)`

预览 · mix：m2 spacing: null -> {"kind":"edge_gap_m","valueM":0}；m3 spacing: null -> {"kind":"edge_gap_m","valueM":0}

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Hakonechloa macra | Low evergreen edge | 2 (count) | 2 | 0.228（user_selected）| {"kind": "edge_gap_m", "valueM": 0} | light: full_sun, part_shade, shade_under_canopy；moisture: moist | supported (selection) | supported | 初步配置参数 | Provisional concept · conditions unknown, neither passed nor failed |

这个 mix 还需要的知识：a model statement waiting for the user: pending_model_statement

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+3e:f0848906` · mix 修订 5 · 该植物可用 claim 8 条 · 待确认的模型陈述 1 条

## 8 · one confirmation for the whole mix

用户 / 模型：Fine, confirm it.　·　操作类型：**设计变化**　·　`confirm all provisional parameters of the mix`

预览 · mix：m1 confirmed spacing；m1 confirmed proportion；m2 confirmed spacing；m2 confirmed proportion；m3 confirmed spacing；m3 confirmed proportion

| 成员 | 角色 | 比例 | 相对数量 | 半径 m | 间距 | 可比较规则 | 区域 | USDA 耐寒 | mix 状态 | 适宜性 |
|---|---|---|---|---|---|---|---|---|---|---|
| Hakonechloa macra | Low evergreen edge | 2 (count) | 2 | 0.228（user_selected）| {"kind": "edge_gap_m", "valueM": 0} | light: full_sun, part_shade, shade_under_canopy；moisture: moist | supported (selection) | supported | 已确认的配置输入 | Provisional concept · conditions unknown, neither passed nor failed |

这个 mix 还需要的知识：a model statement waiting for the user: pending_model_statement

知识版本 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+3e:f0848906` · mix 修订 6 · 该植物可用 claim 8 条 · 待确认的模型陈述 1 条

## 结果

- 配置读取器：state = `validated_input`，validated = True
- 逐步撤销（8 步）：confirm all provisional parameters of the mix；propose provisional spacing (rule P-S1)；choose the radius recorded by mobot；refresh m3 from the knowledge；add knowledge on Hakonechloa macra (from the user)；add knowledge on Hakonechloa macra (model statements: pending until accepted)；replace m3 with Hakonechloa macra；keep Fern and salal understorey
- 全部撤销后：知识事件 0 条，该植物是否还在知识库：False；种子未被写入：True
- 模型给出的无来源陈述始终是 `model_unsourced`、不参与计算；用户引用的来源是 `user_cited_unverified`，立即可用但从不标为已核实。三个来源的冠幅彼此相距很远（0.1–1.83 m），所以引擎没有给出半径，直到用户选定其中一个记录值。
