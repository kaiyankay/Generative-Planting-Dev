# R0 / R1 实际输出对比 · Phase 03.1 Mix Development Engine

引擎 `mix-engine@0.2.0` · 知识 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064`（公开种子 `kb-7a960ebedad7`；已加载的层：regional-supplement-2026-11-29, survey-experience-2026-11-30）· 场地数据 1.1.0

本页由 `tools/phase03_1/r1_outputs.py` 从真实运行生成，没有手写数字。R0 一列取自 `Phase03_1_Review_Package`（引擎 `f907391`）。同一批 Main Mall S1–S5 情景、同一批 scope 与意图 fixture；**唯一有意改动的 fixture** 是 F1 的 “flowers for a long time”：解读加了 `display: flower`（要的是可见的花，不是禾草花序）。

解读与 Mix Proposal 都是离线 fixture，**不是真实模型输出，也不是种植推荐**。真实 Claude 调用为 0 次。

## 1. 六项缺陷（A1–A6）

| | R0 | R1 |
|---|---|---|
| A1 学名解析 | 18 个种名被判为有歧义（含 Acer palmatum、Achillea millefolium、Arctostaphylos uva-ursi、Camassia leichtlinii …）| 176 个种级实体中，按自己的名字解析不到自己的：**0** 个。`Deschampsia cespitosa` → `deschampsia-cespitosa`；只有品种实体的裸名 `Calamagrostis × acutiflora` → ambiguous（species_not_held，可新增种实体）；`Geranium` → 真实歧义，返回 2 个候选 |
| A2 已知不适配仍被选入 | S4：Arctostaphylos uva-ursi 在全部 35.8 m² 上水分已知不适配，仍做 Groundcovers；组合器只按光照排除 | 四类可比较条件（光照、水分、排水、pH）任一项在整个 scope 已知不适配即排除。五个情景的原型输出里，整个 scope 已知不适配的成员：**0** 个。S3 因光照+水分被排除 10 种。用户点名要求的不适配植物保留为“个人草案”，不标为适宜（测试 R1-A A2）|
| A3 Under trees 出现在无树冠处 | S1、S4（树冠下面积 0）各有一个 Under trees 提案 | S1：不提出；S4：不提出（理由写明：scope 内树冠下面积 0）。S2 提出，并报告前提成立的面积 42.3105 m² |
| A4 字面命中算作满足 request | S3：Cornus sericea 因字面含 “naturalistic” 被记为满足 rq2 | S3：Cornus sericea 满足的 request = ['rq3']；“naturalistic” 仍是 open request，字面命中只进 leads：['Cornus sericea'] |
| A5 重复实体 | Stewartia pseudocamellia 两个实体 | 1 个（`taxon:stewartia-pseudocamellia`）；旧 id 仍可解析：{'stewartia-pseudocamellia': 'taxon:stewartia-pseudocamellia', 'cand:aster-subspicata': 'symphyotrichum-subspicatum'} |
| A6 列植漏 sedge | Carex testacea 不能做列植 | 列植允许的生长型：tree, shrub, grass, sedge, forb, fern, bulb；Carex testacea → yes |

## 2. 知识解读（B1–B10）在输出里的变化

- **B1 尺寸**：Epimedium 冠幅 R0 取“最本地”的 3 m（半径 1.5 m）；R1 无统一半径，列出记录值供选择：growgreen: 3 m；gpp: 1.52 m。Arctostaphylos R0 取 0.1–1.83 m 包络中点（0.483 m）；R1 无统一半径：mobot: 0.91–1.83 m；rhs: 0.1–0.5 m。尺寸从所有来源一起读，重叠才取交集（规则 A-S1）。
- **B2 光照**：Cercidiphyllum 的光照规则 R0 是“0 h 以上都行”；R1 一致部分 = ['full_sun', 'part_shade']，只有部分来源说的 = ['shade_under_canopy', 'shade_no_canopy']（落在其中的面积记为未知）。S5 上它的场地读数：0.0 / 0.0 / 213.9。< 3 h 分为“树冠下”和“无树冠”两种场地条件；只记录 filtered shade 的植物在无树冠的阴处为未知。
- **B3 花期**：Carex testacea R0 满足 rq1+rq2+rq3（季节词被展开成 6 个月）；R1 满足 ['rq1', 'rq3']。只有季节词的植物进入 “若有月份记录则可能满足”：7 种。Achillea 的“12 月见花”归入花期记录，不再算冬季结构。
- **B4 顺序**：S1 基底第一位 R0 = Carex testacea；R1 = Sesleria autumnalis。候选先按已知不适配面积排，再看满足的 request 数。
- **B5 / B6 角色条件**：没有新增按植物的角色规则。角色归属是提案方的设计决定；原型的角色条件仍是粗筛，并在输出中标明。
- **B7 比例**：R0 用 A-W1（base 3 : companion 2 : accent 1）。R1 没有任何正式配比：原型给每个成员相同的地面份额并标为占位（P-0）；设计路径由提案给出（S4 fixture：[0.35, 0.3, 0.25, 0.1]）。
- **B8 临时角色**：新增角色默认可选，不进入 “每个必需角色” 读数（测试 R1-B B8）。
- **B9 列植**：S5 的 fit.kind = `context_only`，spatialInput = `line`；面积数字只描述 bed，不称为列植适配。
- **B10 替换后的比例**：数量份额保持原数；地面份额保持份额、按新半径重算数量（测试 R1-B B10、A8）。

## 3. 逐情景对照

### S1 · Open bed across the path · soil as documented (unknown)

scope **Sample across the path** · 69.5769 m² · 98 个 fragment · 日照 3.8–7.8 h · 树冠下 0 m² · 土壤水分 unknown · 假设项：beds

意图（TEST FIXTURE · interpretation written by hand · not AI）：“I'd like naturalistic grasses, something that flowers for a long time, and structure that still stands in winter.”

**检索** R0：命中且有本地记录 22 · 池 4 · “别处” 42　→　R1：命中 15 · 池 11 · 区域适用性未知（待补充知识）42 · 线索 0

满足的 request 有变化的植物：Calamagrostis × acutiflora 'Karl Foerster'：rq1+rq2+rq3 → rq1+rq3；Carex testacea：rq1+rq2+rq3 → rq1+rq3；Achillea millefolium：rq2+rq3 → rq2；Deschampsia cespitosa：rq1+rq2 → rq1；Epimedium × perralchicum 'Fröhnleiten'：rq2+rq3 → rq3；Lavandula angustifolia：rq2+rq3 → rq3；Mahonia nervosa：rq2+rq3 → rq3；Aster × frikartii 'Mönch'：rq2 → 不再命中；Echinacea purpurea 'Magnus'：rq2 → 不再命中；Geranium 'Gerwat' ROZANNE：rq2 → 不再命中；…

#### 离线原型组合器（测试工具，不是设计路径）

R0 提出：Matrix based · Carex testacea + Sesleria autumnalis、Maximal color · Achillea millefolium + Arctostaphylos uva-ursi、Under trees · Polystichum munitum + Achillea millefolium；未提出：True meadow

R1 提出：Matrix based · Sesleria autumnalis + Deschampsia cespitosa、Maximal color · Arctostaphylos uva-ursi + Achillea millefolium；未提出：True meadow（no role of this structure can be filled from the records held…）；Under trees（this structure is meant for places under a recorded tree crown; the sc…）；整个 scope 已知不适配而排除：无

**R0 · Matrix based · Carex testacea + Sesleria autumnalis** — partial · draft · 空缺角色 ['Dynamic fillers'] · 每个成员都适配 0.0 / 43.2 / 26.3 · 每个角色 0.0 / 0.0 / 69.6

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Long-lived matrix | Carex testacea | 相对数量 39.41（地面 21 %）| 0.2 | 0.0 / 43.2 / 26.3 | naturalistic grasses；flowers for a long time；structure that still stands in winter |
| Long-lived matrix | Sesleria autumnalis | 相对数量 22.45（地面 21 %）| 0.265 | 0.0 / 0.0 / 69.6 | naturalistic grasses；structure that still stands in winter |
| Emergent forbs | Achillea millefolium | 相对数量 16.82（地面 14 %）| 0.25 | 0.0 / 0.0 / 69.6 | flowers for a long time；structure that still stands in winter |
| Emergent forbs | Rudbeckia fulgida var. sullivantii 'Goldsturm' | 相对数量 13.9（地面 14 %）| 0.275 | 0.0 / 0.0 / 69.6 | flowers for a long time |
| Groundcovers | Arctostaphylos uva-ursi | 相对数量 4.51（地面 14 %）| 0.483 | 0.0 / 0.0 / 69.6 | flowers for a long time；structure that still stands in winter |
| Groundcovers | Mahonia nervosa | 相对数量 2.92（地面 14 %）| 0.6 | 0.0 / 0.0 / 69.6 | flowers for a long time；structure that still stands in winter |

**R1 · Matrix based · Sesleria autumnalis + Deschampsia cespitosa** — complete（必需角色空缺 无；可选角色空缺 ['Dynamic fillers']）· 概念 Mix · 只适配部分范围 · 每个成员都适配 0.0 / 69.6 / 0.0 · 每个必需角色 0.0 / 0.0 / 69.6

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Long-lived matrix | Sesleria autumnalis | 地面份额 0.1667（占位）→ 相对数量 0.756 | 0.265 | 0.0 / 0.0 / 69.6 | 未知：Soil moisture 69.5769 m² (site value unknown) |
| Long-lived matrix | Deschampsia cespitosa | 地面份额 0.1667（占位）→ 相对数量 1.048 | 0.225 | 0.0 / 26.3 / 43.2 | 未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 26.3337 m² |
| Emergent forbs | Achillea millefolium | 地面份额 0.1667（占位）→ 相对数量 0.702 | 0.275 | 0.0 / 0.0 / 69.6 | 未知：Soil moisture 69.5769 m² (site value unknown)；Drainage 69.5769 m² (site value unknown)；Soil pH 69.5769 m² (site value unknown) |
| Emergent forbs | Aster × frikartii 'Mönch' | 地面份额 0.1667（占位）→ 相对数量 0.756 | 0.265 | 0.0 / 43.2 / 26.3 | 未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 43.2432 m² |
| Groundcovers | Arctostaphylos uva-ursi | 地面份额 0.1667（占位）→ 相对数量 — | — | 0.0 / 0.0 / 69.6 | 来源尺寸不一致：mobot: 0.91–1.83 m；rhs: 0.1–0.5 m。未知：Soil moisture 69.5769 m² (site value unknown)；Soil pH 69.5769 m² (site value unknown) |
| Groundcovers | Epimedium × perralchicum 'Fröhnleiten' | 地面份额 0.1667（占位）→ 相对数量 — | — | 0.0 / 26.3 / 43.2 | 来源尺寸不一致：growgreen: 3 m；gpp: 1.52 m。未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 26.3337 m² |

**R0 · Maximal color · Achillea millefolium + Arctostaphylos uva-ursi** — partial · draft · 空缺角色 ['Ephemerals', 'Dynamic fillers'] · 每个成员都适配 0.0 / 69.6 / 0.0 · 每个角色 0.0 / 0.0 / 69.6

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Base blocks | Achillea millefolium | 相对数量 39.39（地面 30 %）| 0.25 | 0.0 / 0.0 / 69.6 | flowers for a long time；structure that still stands in winter |
| Base blocks | Arctostaphylos uva-ursi | 相对数量 10.55（地面 30 %）| 0.483 | 0.0 / 0.0 / 69.6 | flowers for a long time；structure that still stands in winter |
| Emergents | Calamagrostis × acutiflora 'Karl Foerster' | 相对数量 17.64（地面 20 %）| 0.305 | 0.0 / 43.2 / 26.3 | naturalistic grasses；flowers for a long time；structure that still stands in winter |
| Emergents | Deschampsia cespitosa | 相对数量 32.42（地面 20 %）| 0.225 | 0.0 / 26.3 / 43.2 | naturalistic grasses；flowers for a long time |

**R1 · Maximal color · Arctostaphylos uva-ursi + Achillea millefolium** — complete（必需角色空缺 无；可选角色空缺 ['Ephemerals', 'Dynamic fillers']）· 概念 Mix · 只适配部分范围 · 每个成员都适配 0.0 / 43.2 / 26.3 · 每个必需角色 0.0 / 0.0 / 69.6

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Base blocks | Arctostaphylos uva-ursi | 地面份额 0.25（占位）→ 相对数量 — | — | 0.0 / 0.0 / 69.6 | 来源尺寸不一致：mobot: 0.91–1.83 m；rhs: 0.1–0.5 m。未知：Soil moisture 69.5769 m² (site value unknown)；Soil pH 69.5769 m² (site value unknown) |
| Base blocks | Achillea millefolium | 地面份额 0.25（占位）→ 相对数量 1.052 | 0.275 | 0.0 / 0.0 / 69.6 | 未知：Soil moisture 69.5769 m² (site value unknown)；Drainage 69.5769 m² (site value unknown)；Soil pH 69.5769 m² (site value unknown) |
| Emergents | Calamagrostis × acutiflora 'Karl Foerster' | 地面份额 0.25（占位）→ 相对数量 0.855 | 0.305 | 0.0 / 43.2 / 26.3 | 未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 43.2432 m² |
| Emergents | Molinia caerulea 'Variegata' | 地面份额 0.25（占位）→ 相对数量 0.388 | 0.453 | 0.0 / 43.2 / 26.3 | 未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 43.2432 m² |

#### 设计路径：完整 Mix Proposal（fixture P-S1，离线手写，非模型输出）

two independent mixes for the two light conditions of one open bed; roles of their own; shares of the ground; a radius chosen where the recorded spreads are apart

**Moor-grass field with late asters** — 角色：Evergreen grass field、Late flowering forbs、Winter silhouette（可选） · complete · 概念 Mix · 只适配部分范围 · 前提成立面积 26.3337 / 69.5769 m² · 每个成员都适配 0.0 / 43.2 / 26.3

> 提案方的理由（未经引擎核对）：A low evergreen grass field that reads as one surface, with late-flowering forbs set into it and one tall grass that stands into winter. For the part of the bed with six hours of sun or more.

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Evergreen grass field | Sesleria autumnalis | 地面份额 0.55（设计选定）→ 相对数量 2.493 | 0.265 | 0.0 / 0.0 / 69.6 | 未知：Soil moisture 69.5769 m² (site value unknown) |
| Late flowering forbs | Aster × frikartii 'Mönch' | 地面份额 0.15（设计选定）→ 相对数量 0.68 | 0.265 | 0.0 / 43.2 / 26.3 | 未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 43.2432 m² |
| Late flowering forbs | Echinacea purpurea 'Magnus' | 地面份额 0.15（设计选定）→ 相对数量 0.829 | 0.24 | 0.0 / 43.2 / 26.3 | 未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 43.2432 m² |
| Winter silhouette | Calamagrostis × acutiflora 'Karl Foerster' | 地面份额 0.15（设计选定）→ 相对数量 0.513 | 0.305 | 0.0 / 43.2 / 26.3 | 未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 43.2432 m² |

仍缺：m1 (Sesleria autumnalis): spacing not selected；m2 (Aster × frikartii 'Mönch'): spacing not selected；m3 (Echinacea purpurea 'Magnus'): spacing not selected；m4 (Calamagrostis × acutiflora 'Karl Foerster'): spacing not selected

**Hair-grass drift with barrenwort** — 角色：Grass drift、Evergreen ground weave（可选） · complete · 概念 Mix · 只适配部分范围 · 前提成立面积 43.2432 / 69.5769 m² · 每个成员都适配 0.0 / 26.3 / 43.2

> 提案方的理由（未经引擎核对）：For the part of the bed with three to six hours: tufted hair grass as a loose drift, with an evergreen ground weave under it.

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Grass drift | Deschampsia cespitosa | 地面份额 0.7（设计选定）→ 相对数量 4.401 | 0.225 | 0.0 / 26.3 / 43.2 | 未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 26.3337 m² |
| Evergreen ground weave | Epimedium × perralchicum 'Fröhnleiten' | 地面份额 0.3（设计选定）→ 相对数量 0.165 | 0.76 | 0.0 / 26.3 / 43.2 | 半径由提案方选定（设计参数）。未知：Soil moisture 69.5769 m² (site value unknown)。不适配：Light 26.3337 m² |

仍缺：m1 (Deschampsia cespitosa): spacing not selected；m2 (Epimedium × perralchicum 'Fröhnleiten'): spacing not selected

### S2 · Bands under the tree rows of Lawn 03 · soil as documented (unknown)

scope **Sample bands · Lawn 03** · 68.9606 m² · 104 个 fragment · 日照 3.5–7.2 h · 树冠下 42.3105 m² · 土壤水分 unknown · 假设项：beds

意图（TEST FIXTURE · interpretation written by hand · not AI）：“A shade mix under the trees that stays green in winter.”

**检索** R0：命中且有本地记录 13 · 池 13 · “别处” 0　→　R1：命中 13 · 池 13 · 区域适用性未知（待补充知识）0 · 线索 0

满足的 request 有变化的植物：Epimedium × perralchicum 'Fröhnleiten'：rq2 → rq1+rq2

#### 离线原型组合器（测试工具，不是设计路径）

R0 提出：Under trees · Polystichum munitum + Gaultheria shallon；未提出：无

R1 提出：Under trees · Polystichum munitum + Gaultheria shallon；未提出：无；整个 scope 已知不适配而排除：无

**R0 · Under trees · Polystichum munitum + Gaultheria shallon** — partial · draft · 空缺角色 ['Ephemerals'] · 每个成员都适配 0.0 / 14.2 / 54.8 · 每个角色 0.0 / 14.2 / 54.8

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Clumping species | Polystichum munitum | 相对数量 19.45（地面 33 %）| 0.625 | 0.0 / 0.0 / 69.0 | a shade mix under the trees；stays green in winter |
| Clonal spreading species | Gaultheria shallon | 相对数量 27.01（地面 17 %）| 0.375 | 0.0 / 0.0 / 69.0 | a shade mix under the trees；stays green in winter |
| Clonal spreading species | Arctostaphylos uva-ursi | 相对数量 16.28（地面 17 %）| 0.483 | 0.0 / 0.0 / 69.0 | stays green in winter |
| Winter present species | Mahonia nervosa | 相对数量 7.04（地面 11 %）| 0.6 | 0.0 / 0.0 / 69.0 | a shade mix under the trees；stays green in winter |
| Winter present species | Struthiopteris spicant | 相对数量 28.14（地面 11 %）| 0.3 | 0.0 / 14.2 / 54.8 | a shade mix under the trees；stays green in winter |
| Color theme plants | Vaccinium ovatum | 相对数量 1.51（地面 6 %）| 0.915 | 0.0 / 14.2 / 54.8 | a shade mix under the trees；stays green in winter |
| Color theme plants | Epimedium × perralchicum 'Fröhnleiten' | 相对数量 0.56（地面 6 %）| 1.5 | 0.0 / 14.2 / 54.8 | stays green in winter |

**R1 · Under trees · Polystichum munitum + Gaultheria shallon** — complete（必需角色空缺 无；可选角色空缺 ['Ephemerals']）· 概念 Mix · 临时概念方案（条件未知） · 每个成员都适配 0.0 / 0.0 / 69.0 · 每个必需角色 0.0 / 0.0 / 69.0 · 前提成立面积 42.3105 m²

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Clumping species | Polystichum munitum | 地面份额 0.1429（占位）→ 相对数量 0.116 | 0.625 | 0.0 / 0.0 / 69.0 | 未知：Light 14.1808 m² (the sources read for the plant differ on this condition)；Soil moisture 68.9606 m² (site value unknown)；Drainage 68.9606 m² (site value unknown)；Soil pH 68.9606 m² (site value unknown) |
| Clonal spreading species | Gaultheria shallon | 地面份额 0.1429（占位）→ 相对数量 0.323 | 0.375 | 0.0 / 0.0 / 69.0 | 未知：Light 14.1808 m² (the sources read for the plant differ on this condition)；Soil moisture 68.9606 m² (site value unknown)；Soil pH 68.9606 m² (site value unknown) |
| Clonal spreading species | Arctostaphylos uva-ursi | 地面份额 0.1429（占位）→ 相对数量 — | — | 0.0 / 0.0 / 69.0 | 来源尺寸不一致：mobot: 0.91–1.83 m；rhs: 0.1–0.5 m。未知：Soil moisture 68.9606 m² (site value unknown)；Soil pH 68.9606 m² (site value unknown) |
| Winter present species | Mahonia nervosa | 地面份额 0.1429（占位）→ 相对数量 0.124 | 0.605 | 0.0 / 0.0 / 69.0 | 未知：Soil moisture 68.9606 m² (site value unknown) |
| Winter present species | Sesleria autumnalis | 地面份额 0.1429（占位）→ 相对数量 0.648 | 0.265 | 0.0 / 0.0 / 69.0 | 未知：Soil moisture 68.9606 m² (site value unknown) |
| Color theme plants | Achillea millefolium | 地面份额 0.1429（占位）→ 相对数量 0.601 | 0.275 | 0.0 / 0.0 / 69.0 | 未知：Soil moisture 68.9606 m² (site value unknown)；Drainage 68.9606 m² (site value unknown)；Soil pH 68.9606 m² (site value unknown) |
| Color theme plants | Rudbeckia fulgida var. sullivantii 'Goldsturm' | 地面份额 0.1429（占位）→ 相对数量 0.495 | 0.303 | 0.0 / 0.0 / 69.0 | 未知：Light 54.7798 m² (the sources read for the plant differ on this condition)；Soil moisture 68.9606 m² (site value unknown) |

#### 设计路径：完整 Mix Proposal（fixture P-S2，离线手写，非模型输出）

a mix meant for the area under the tree crowns, with roles recombined from recorded composition knowledge and one optional role left empty

**Fern and salal understorey** — 角色：Repeated clumps、Running evergreen、Low evergreen edge（可选）、Spring note（可选） · complete · 概念 Mix · 临时概念方案（条件未知） · 前提成立面积 42.3105 / 68.9606 m² · 每个成员都适配 0.0 / 0.0 / 69.0

> 提案方的理由（未经引擎核对）：Evergreen and green through winter under the trees: sword fern as the repeated clump, salal running between, dull Oregon grape as the low evergreen edge.

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Repeated clumps | Polystichum munitum | 数量份额 4（设计选定）→ 相对数量 4 | 0.625 | 0.0 / 0.0 / 69.0 | 未知：Light 14.1808 m² (the sources read for the plant differ on this condition)；Soil moisture 68.9606 m² (site value unknown)；Drainage 68.9606 m² (site value unknown)；Soil pH 68.9606 m² (site value unknown) |
| Running evergreen | Gaultheria shallon | 数量份额 4（设计选定）→ 相对数量 4 | 0.375 | 0.0 / 0.0 / 69.0 | 未知：Light 14.1808 m² (the sources read for the plant differ on this condition)；Soil moisture 68.9606 m² (site value unknown)；Soil pH 68.9606 m² (site value unknown) |
| Low evergreen edge | Mahonia nervosa | 数量份额 2（设计选定）→ 相对数量 2 | 0.605 | 0.0 / 0.0 / 69.0 | 未知：Soil moisture 68.9606 m² (site value unknown) |

仍缺：m2 (Gaultheria shallon): spacing not selected；m3 (Mahonia nervosa): spacing not selected

临时概念方案的原因：site conditions a comparison needs are unknown

### S3 · Shaded island with a wet patch · HYPOTHETICAL soil scenario

scope **Sample island** · 75.3441 m² · 100 个 fragment · 日照 1.7–4 h · 树冠下 0 m² · 土壤水分 {'wet': 63.4399, 'moist': 11.9041} · 假设项：beds, scenario

意图（TEST FIXTURE · interpretation written by hand · not AI）：“Good for pollinators, naturalistic, and calm colours please.”

**检索** R0：命中且有本地记录 15 · 池 11 · “别处” 0　→　R1：命中 15 · 池 11 · 区域适用性未知（待补充知识）0 · 线索 1

满足的 request 有变化的植物：Cornus sericea：rq2+rq3 → rq3

#### 离线原型组合器（测试工具，不是设计路径）

R0 提出：Matrix based · Deschampsia cespitosa + Sesleria autumnalis、Maximal color · Symphyotrichum subspicatum + Mahonia nervosa、Under trees · Polystichum munitum + Gaultheria shallon；未提出：True meadow

R1 提出：Matrix based · Deschampsia cespitosa + Sesleria autumnalis、Maximal color · Symphyotrichum subspicatum + Achillea millefolium；未提出：True meadow（no role of this structure can be filled from the records held…）；Under trees（this structure is meant for places under a recorded tree crown; the sc…）；整个 scope 已知不适配而排除：Echinacea purpurea 'Magnus'(light,moisture)、Hylotelephium 'Herbstfreude' (Autumn Joy)(light,moisture)、Lavandula angustifolia(light,moisture)、Aster × frikartii 'Mönch'(light,moisture)、Geranium 'Gerwat' ROZANNE(light,moisture)、Nepeta racemosa 'Walker's Low'(light,moisture)、Calamagrostis × acutiflora 'Karl Foerster'(light,moisture)、Carex testacea(light,moisture)、Gaillardia aristata(light,moisture)、Molinia caerulea 'Variegata'(light,moisture)

**R0 · Matrix based · Deschampsia cespitosa + Sesleria autumnalis** — partial · draft · 空缺角色 ['Emergent forbs', 'Dynamic fillers'] · 每个成员都适配 0.0 / 75.3 / 0.0 · 每个角色 11.0 / 64.3 / 0.0

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Long-lived matrix | Deschampsia cespitosa | 相对数量 51.04（地面 30 %）| 0.225 | 11.0 / 64.3 / 0.0 | calm colours |
| Long-lived matrix | Sesleria autumnalis | 相对数量 36.79（地面 30 %）| 0.265 | 11.0 / 64.3 / 0.0 | 来自本地池 |
| Groundcovers | Mahonia nervosa | 相对数量 4.78（地面 20 %）| 0.6 | 11.9 / 63.4 / 0.0 | good for pollinators |
| Groundcovers | Arctostaphylos uva-ursi | 相对数量 7.38（地面 20 %）| 0.483 | 0.0 / 75.3 / 0.0 | calm colours |

**R1 · Matrix based · Deschampsia cespitosa + Sesleria autumnalis** — complete（必需角色空缺 无；可选角色空缺 ['Dynamic fillers']）· 概念 Mix · 只适配部分范围 · 每个成员都适配 0.0 / 64.3 / 11.0 · 每个必需角色 11.0 / 64.3 / 0.0

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Long-lived matrix | Deschampsia cespitosa | 地面份额 0.2（占位）→ 相对数量 1.258 | 0.225 | 11.0 / 64.3 / 0.0 | 不适配：Light 33.5889 m²；Soil moisture 63.4399 m² |
| Long-lived matrix | Sesleria autumnalis | 地面份额 0.2（占位）→ 相对数量 0.907 | 0.265 | 11.0 / 64.3 / 0.0 | 不适配：Light 33.5889 m²；Soil moisture 63.4399 m² |
| Emergent forbs | Achillea millefolium | 地面份额 0.2（占位）→ 相对数量 0.842 | 0.275 | 0.0 / 33.6 / 41.8 | 未知：Drainage 75.3441 m² (site value unknown)。不适配：Light 33.5889 m² |
| Groundcovers | Epimedium × perralchicum 'Fröhnleiten' | 地面份额 0.2（占位）→ 相对数量 — | — | 11.0 / 63.4 / 0.9 | 来源尺寸不一致：growgreen: 3 m；gpp: 1.52 m。未知：Light 33.5889 m² (the sources read for the plant differ on this condition)。不适配：Soil moisture 63.4399 m² |
| Groundcovers | Arctostaphylos uva-ursi | 地面份额 0.2（占位）→ 相对数量 — | — | 0.0 / 64.3 / 11.0 | 来源尺寸不一致：mobot: 0.91–1.83 m；rhs: 0.1–0.5 m。未知：Soil moisture 11.9041 m² (the sources read for the plant differ on this condition)。不适配：Light 33.5889 m²；Soil moisture 63.4399 m² |

**R0 · Maximal color · Symphyotrichum subspicatum + Mahonia nervosa** — partial · draft · 空缺角色 ['Emergents', 'Ephemerals', 'Dynamic fillers'] · 每个成员都适配 11.0 / 64.3 / 0.0 · 每个角色 42.7 / 32.7 / 0.0

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Base blocks | Symphyotrichum subspicatum | 相对数量 50（地面 0 %）| None | 41.8 / 33.6 / 0.0 | good for pollinators；calm colours |
| Base blocks | Mahonia nervosa | 相对数量 50（地面 0 %）| 0.6 | 11.9 / 63.4 / 0.0 | good for pollinators |

**R1 · Maximal color · Symphyotrichum subspicatum + Achillea millefolium** — complete（必需角色空缺 无；可选角色空缺 ['Emergents', 'Ephemerals', 'Dynamic fillers']）· 概念 Mix · 只适配部分范围 · 每个成员都适配 0.0 / 33.6 / 41.8 · 每个必需角色 41.8 / 33.6 / 0.0

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Base blocks | Symphyotrichum subspicatum | 地面份额 0.5（占位）→ 相对数量 — | — | 41.8 / 33.6 / 0.0 | 不适配：Light 33.5889 m² |
| Base blocks | Achillea millefolium | 地面份额 0.5（占位）→ 相对数量 2.105 | 0.275 | 0.0 / 33.6 / 41.8 | 未知：Drainage 75.3441 m² (site value unknown)。不适配：Light 33.5889 m² |

#### 设计路径：完整 Mix Proposal（fixture P-S3，离线手写，非模型输出）

a mix for the moist and wet part of a bed, with a member that has no recorded spread: a concept that says what it needs

**Douglas aster with dogwood anchors** — 角色：Flowering mass、Woody anchors（可选） · complete · 概念 Mix · 只适配部分范围 · 前提成立面积 75.3441 / 75.3441 m² · 每个成员都适配 30.8 / 33.6 / 11.0

> 提案方的理由（未经引擎核对）：For the moist and wet ground: Douglas aster as the flowering mass for late pollinators, red-osier dogwood as a few woody anchors with winter stems.

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Flowering mass | Symphyotrichum subspicatum | 数量份额 9（设计选定）→ 相对数量 9 | — | 41.8 / 33.6 / 0.0 | 不适配：Light 33.5889 m² |
| Woody anchors | Cornus sericea | 数量份额 1（设计选定）→ 相对数量 1 | 1.375 | 30.8 / 0.0 / 44.6 | 未知：Light 33.5889 m² (the sources read for the plant differ on this condition)；Soil moisture 11.9041 m² (the sources read for the plant differ on this condition) |

仍缺：m1 (Symphyotrichum subspicatum): operational radius unknown；m1 (Symphyotrichum subspicatum): spacing not selected；m2 (Cornus sericea): spacing not selected

### S4 · All fragments with 6 h of sun or more, open sky, across two beds · HYPOTHETICAL soil scenario

scope **Class 06 in every bed** · 35.7606 m² · 48 个 fragment · 日照 6–7.8 h · 树冠下 0 m² · 土壤水分 {'moist': 35.7606} · 假设项：beds, scenario

意图（TEST FIXTURE · interpretation written by hand · not AI）：“I'd like naturalistic grasses, something that flowers for a long time, and structure that still stands in winter.”

**检索** R0：命中且有本地记录 22 · 池 4 · “别处” 42　→　R1：命中 15 · 池 11 · 区域适用性未知（待补充知识）42 · 线索 0

满足的 request 有变化的植物：Calamagrostis × acutiflora 'Karl Foerster'：rq1+rq2+rq3 → rq1+rq3；Carex testacea：rq1+rq2+rq3 → rq1+rq3；Achillea millefolium：rq2+rq3 → rq2；Deschampsia cespitosa：rq1+rq2 → rq1；Epimedium × perralchicum 'Fröhnleiten'：rq2+rq3 → rq3；Lavandula angustifolia：rq2+rq3 → rq3；Mahonia nervosa：rq2+rq3 → rq3；Aster × frikartii 'Mönch'：rq2 → 不再命中；Echinacea purpurea 'Magnus'：rq2 → 不再命中；Geranium 'Gerwat' ROZANNE：rq2 → 不再命中；…

#### 离线原型组合器（测试工具，不是设计路径）

R0 提出：Matrix based · Carex testacea + Sesleria autumnalis、Maximal color · Achillea millefolium + Arctostaphylos uva-ursi、Under trees · Polystichum munitum + Achillea millefolium；未提出：True meadow

R1 提出：Matrix based · Carex testacea + Sesleria autumnalis、Maximal color · Arctostaphylos uva-ursi + Achillea millefolium；未提出：True meadow（no role of this structure can be filled from the records held…）；Under trees（this structure is meant for places under a recorded tree crown; the sc…）；整个 scope 已知不适配而排除：Deschampsia cespitosa(light)、Epimedium × perralchicum 'Fröhnleiten'(light)、Struthiopteris spicant(light)、Cornus nuttallii(light)、Symphyotrichum subspicatum(light)

**R0 · Matrix based · Carex testacea + Sesleria autumnalis** — partial · draft · 空缺角色 ['Dynamic fillers'] · 每个成员都适配 0.0 / 35.8 / 0.0 · 每个角色 35.8 / 0.0 / 0.0

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Long-lived matrix | Carex testacea | 相对数量 39（地面 21 %）| 0.2 | 35.8 / 0.0 / 0.0 | naturalistic grasses；flowers for a long time；structure that still stands in winter |
| Long-lived matrix | Sesleria autumnalis | 相对数量 22.21（地面 21 %）| 0.265 | 35.8 / 0.0 / 0.0 | naturalistic grasses；structure that still stands in winter |
| Emergent forbs | Achillea millefolium | 相对数量 16.64（地面 14 %）| 0.25 | 35.8 / 0.0 / 0.0 | flowers for a long time；structure that still stands in winter |
| Emergent forbs | Aster × frikartii 'Mönch' | 相对数量 14.81（地面 14 %）| 0.265 | 35.8 / 0.0 / 0.0 | flowers for a long time |
| Groundcovers | Arctostaphylos uva-ursi | 相对数量 4.46（地面 14 %）| 0.483 | 0.0 / 35.8 / 0.0 | flowers for a long time；structure that still stands in winter |
| Groundcovers | Mahonia nervosa | 相对数量 2.89（地面 14 %）| 0.6 | 35.8 / 0.0 / 0.0 | flowers for a long time；structure that still stands in winter |

**R1 · Matrix based · Carex testacea + Sesleria autumnalis** — complete（必需角色空缺 无；可选角色空缺 ['Dynamic fillers']）· 概念 Mix · 临时概念方案（条件未知） · 每个成员都适配 0.0 / 0.0 / 35.8 · 每个必需角色 35.8 / 0.0 / 0.0

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Long-lived matrix | Carex testacea | 地面份额 0.2（占位）→ 相对数量 1.592 | 0.2 | 35.8 / 0.0 / 0.0 |  |
| Long-lived matrix | Sesleria autumnalis | 地面份额 0.2（占位）→ 相对数量 0.907 | 0.265 | 35.8 / 0.0 / 0.0 |  |
| Emergent forbs | Achillea millefolium | 地面份额 0.2（占位）→ 相对数量 0.842 | 0.275 | 0.0 / 0.0 / 35.8 | 未知：Drainage 35.7606 m² (site value unknown) |
| Emergent forbs | Aster × frikartii 'Mönch' | 地面份额 0.2（占位）→ 相对数量 0.907 | 0.265 | 35.8 / 0.0 / 0.0 |  |
| Groundcovers | Arctostaphylos uva-ursi | 地面份额 0.2（占位）→ 相对数量 — | — | 0.0 / 0.0 / 35.8 | 来源尺寸不一致：mobot: 0.91–1.83 m；rhs: 0.1–0.5 m。未知：Soil moisture 35.7606 m² (the sources read for the plant differ on this condition) |

**R0 · Maximal color · Achillea millefolium + Arctostaphylos uva-ursi** — partial · draft · 空缺角色 ['Ephemerals', 'Dynamic fillers'] · 每个成员都适配 0.0 / 35.8 / 0.0 · 每个角色 35.8 / 0.0 / 0.0

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Base blocks | Achillea millefolium | 相对数量 43.31（地面 30 %）| 0.25 | 35.8 / 0.0 / 0.0 | flowers for a long time；structure that still stands in winter |
| Base blocks | Arctostaphylos uva-ursi | 相对数量 11.6（地面 30 %）| 0.483 | 0.0 / 35.8 / 0.0 | flowers for a long time；structure that still stands in winter |
| Emergents | Calamagrostis × acutiflora 'Karl Foerster' | 相对数量 19.4（地面 20 %）| 0.305 | 35.8 / 0.0 / 0.0 | naturalistic grasses；flowers for a long time；structure that still stands in winter |
| Emergents | Aster × frikartii 'Mönch' | 相对数量 25.69（地面 20 %）| 0.265 | 35.8 / 0.0 / 0.0 | flowers for a long time |

**R1 · Maximal color · Arctostaphylos uva-ursi + Achillea millefolium** — complete（必需角色空缺 无；可选角色空缺 ['Ephemerals', 'Dynamic fillers']）· 概念 Mix · 临时概念方案（条件未知） · 每个成员都适配 0.0 / 0.0 / 35.8 · 每个必需角色 0.0 / 0.0 / 35.8

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Base blocks | Arctostaphylos uva-ursi | 地面份额 0.25（占位）→ 相对数量 — | — | 0.0 / 0.0 / 35.8 | 来源尺寸不一致：mobot: 0.91–1.83 m；rhs: 0.1–0.5 m。未知：Soil moisture 35.7606 m² (the sources read for the plant differ on this condition) |
| Base blocks | Achillea millefolium | 地面份额 0.25（占位）→ 相对数量 1.052 | 0.275 | 0.0 / 0.0 / 35.8 | 未知：Drainage 35.7606 m² (site value unknown) |
| Emergents | Calamagrostis × acutiflora 'Karl Foerster' | 地面份额 0.25（占位）→ 相对数量 0.855 | 0.305 | 35.8 / 0.0 / 0.0 |  |
| Emergents | Molinia caerulea 'Variegata' | 地面份额 0.25（占位）→ 相对数量 0.388 | 0.453 | 35.8 / 0.0 / 0.0 |  |

#### 设计路径：完整 Mix Proposal（fixture P-S4，离线手写，非模型输出）

a structure that is not one of the course deck's four, with shares that are no fixed ratio

**Sun plane: sedge and moor grass with yarrow** — 角色：Evergreen plane、Drift、Late punctuation（可选） · complete · 概念 Mix · 临时概念方案（条件未知） · 每个成员都适配 0.0 / 0.0 / 35.8

> 提案方的理由（未经引擎核对）：On the sunny, open fragments: two evergreen graminoids as one fine-textured plane, yarrow drifting through it, an aster as late punctuation.

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Evergreen plane | Carex testacea | 地面份额 0.35（设计选定）→ 相对数量 2.785 | 0.2 | 35.8 / 0.0 / 0.0 |  |
| Evergreen plane | Sesleria autumnalis | 地面份额 0.3（设计选定）→ 相对数量 1.36 | 0.265 | 35.8 / 0.0 / 0.0 |  |
| Drift | Achillea millefolium | 地面份额 0.25（设计选定）→ 相对数量 1.052 | 0.275 | 0.0 / 0.0 / 35.8 | 未知：Drainage 35.7606 m² (site value unknown) |
| Late punctuation | Aster × frikartii 'Mönch' | 地面份额 0.1（设计选定）→ 相对数量 0.453 | 0.265 | 35.8 / 0.0 / 0.0 |  |

仍缺：m1 (Carex testacea): spacing not selected；m2 (Sesleria autumnalis): spacing not selected；m3 (Achillea millefolium): spacing not selected；m4 (Aster × frikartii 'Mönch'): spacing not selected

临时概念方案的原因：site conditions a comparison needs are unknown

### S5 · A line of trees over all beds · soil as documented (unknown)

scope **All planting beds** · 213.8816 m² · 302 个 fragment · 日照 1.7–7.8 h · 树冠下 42.3105 m² · 土壤水分 unknown · 假设项：beds

意图（TEST FIXTURE · interpretation written by hand · not AI）：“A line of trees along the path.”

**检索** R0：命中且有本地记录 3 · 池 0 · “别处” 6　→　R1：命中 3 · 池 0 · 区域适用性未知（待补充知识）6 · 线索 0

#### 离线原型组合器（测试工具，不是设计路径）

R0 提出：Single-species row · Cercidiphyllum japonicum、Single-species row · Acer palmatum、Single-species row · Cornus nuttallii；未提出：无

R1 提出：Single-species row · Cercidiphyllum japonicum、Single-species row · Acer palmatum、Single-species row · Cornus nuttallii；未提出：无；整个 scope 已知不适配而排除：无

**R0 · Single-species row · Cercidiphyllum japonicum** — complete · draft · 空缺角色 无 · 每个成员都适配 0.0 / 0.0 / 213.9 · 每个角色 0.0 / 0.0 / 213.9

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Row plant | Cercidiphyllum japonicum | 相对数量 100（地面 100 %）| 7.62 | 0.0 / 0.0 / 213.9 | a line of trees |

**R1 · Single-species row · Cercidiphyllum japonicum** — complete（必需角色空缺 无；可选角色空缺 无）· 概念 Mix · 临时概念方案（条件未知） · 每个成员都适配 0.0 / 0.0 / 213.9 · 每个必需角色 0.0 / 0.0 / 213.9（面积只描述 bed，非列植适配）

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Row plant | Cercidiphyllum japonicum | 地面份额 1（占位）→ 相对数量 — | — | 0.0 / 0.0 / 213.9 | 来源尺寸不一致：gpp: 15.24 m；mobot: 7.6–18.3 m；rhs: 8 m。未知：Light 33.5889 m² (the sources read for the plant differ on this condition)；Soil moisture 213.8816 m² (site value unknown)；Drainage 213.8816 m² (site value unknown) |

**R0 · Single-species row · Cercidiphyllum japonicum** — complete · draft · 空缺角色 无 · 每个成员都适配 0.0 / 0.0 / 213.9 · 每个角色 0.0 / 0.0 / 213.9

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Row plant | Cercidiphyllum japonicum | 相对数量 100（地面 100 %）| 7.62 | 0.0 / 0.0 / 213.9 | a line of trees |

**R1 · Single-species row · Acer palmatum** — complete（必需角色空缺 无；可选角色空缺 无）· 概念 Mix · 只适配部分范围 · 每个成员都适配 0.0 / 33.6 / 180.3 · 每个必需角色 0.0 / 33.6 / 180.3（面积只描述 bed，非列植适配）

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Row plant | Acer palmatum | 地面份额 1（占位）→ 相对数量 0.038 | 2.9 | 0.0 / 33.6 / 180.3 | 未知：Soil moisture 213.8816 m² (site value unknown)；Drainage 213.8816 m² (site value unknown)。不适配：Light 33.5889 m² |

**R0 · Single-species row · Cercidiphyllum japonicum** — complete · draft · 空缺角色 无 · 每个成员都适配 0.0 / 0.0 / 213.9 · 每个角色 0.0 / 0.0 / 213.9

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Row plant | Cercidiphyllum japonicum | 相对数量 100（地面 100 %）| 7.62 | 0.0 / 0.0 / 213.9 | a line of trees |

**R1 · Single-species row · Cornus nuttallii** — complete（必需角色空缺 无；可选角色空缺 无）· 概念 Mix · 只适配部分范围 · 每个成员都适配 0.0 / 40.5 / 173.4 · 每个必需角色 0.0 / 40.5 / 173.4（面积只描述 bed，非列植适配）

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Row plant | Cornus nuttallii | 地面份额 1（占位）→ 相对数量 0.038 | 2.9 | 0.0 / 40.5 / 173.4 | 未知：Light 33.5889 m² (the sources read for the plant differ on this condition)；Soil moisture 213.8816 m² (site value unknown)；Drainage 213.8816 m² (site value unknown)；Soil pH 213.8816 m² (site value unknown)。不适配：Light 40.5145 m² |

#### 设计路径：完整 Mix Proposal（fixture P-S5，离线手写，非模型输出）

a row of one species: no layers, a line as spatial input

**Katsura row** — 角色：Row tree · complete · 概念 Mix · 临时概念方案（条件未知） · 每个成员都适配 0.0 / 0.0 / 213.9

> 提案方的理由（未经引擎核对）：One species repeated along the path, for a calm line and the autumn leaf.

| 角色 | 植物 | 比例 | 半径 m | 场地（适配 / 不适配 / 未知 m²）| 备注 |
|---|---|---|---|---|---|
| Row tree | Cercidiphyllum japonicum | 数量份额 1（设计选定）→ 相对数量 1 | 4 | 0.0 / 0.0 / 213.9 | 半径由提案方选定（设计参数）。未知：Light 33.5889 m² (the sources read for the plant differ on this condition)；Soil moisture 213.8816 m² (site value unknown)；Drainage 213.8816 m² (site value unknown) |

仍缺：a row has no centre line yet (placementRules.geometryRef)

临时概念方案的原因：site conditions a comparison needs are unknown

## 4. 区域背景

- 耐寒记录（NRCan，按 Main Mall 坐标读取，2026-11-30）：USDA 方法 **8b**（1981-2010）；Canadian **9a**（1991-2020）。两套系统分别保存、互不换算。
- 没有本地记录的植物：区域适用性 = 未知，列为待补充知识的候选，可进入提案（提案随之标为临时概念），不是永久排除。

完整数据：`data/r1_outputs.json`；R0 摘要：`data/r0_summary.json`。
