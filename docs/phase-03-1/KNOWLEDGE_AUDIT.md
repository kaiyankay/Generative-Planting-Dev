# Knowledge Audit · Phase 03.1 的知识来源、迁移与覆盖

> **R1 说明（2026-11-30）**：区域补充（17 种植物、216 条 claim）自 R1 起不在被跟踪的种子里，而是本机的私有知识层；公开种子为 287 个实体、772 条 claim。重复实体已合并（Stewartia pseudocamellia）。详见 [r1/DATA_LICENSING.md](r1/DATA_LICENSING.md)。下文的数字是 R0 的。

2026-11-30 · 知识种子 `kb-bf9133b62040`（`data/knowledge/seed.json`）· 构建脚本 `tools/phase03_1/build_knowledge.py`

这份文件回答四件事：旧知识在哪里、迁了什么没迁什么、温哥华本地依据从哪来、现在还缺什么。**它不是一份完整的植物库**：只有 27 个植物有本地记录，其中 26 个的记录足以进入组合；其余 274 个实体只是名字、配方成员或调查候选。

## 1. 旧知识实际在哪里

任务书要求先确认 dynamic knowledge canvas 的真实位置，不假设。核对结果：

| 位置 | 分支 / 提交 | 内容 | 本轮用法 |
|---|---|---|---|
| `ARCH540/Generative-Planting-knowledge-public`（仓库 `kaiyankay/Generative-Planting`）| `feature/knowledge-workspace` = `main`，`9b34048` | Knowledge Workspace 的**公开副本**：`knowledge/data/seed.json`（`base-965bbf84fc2f`）、`kb.js` / `kq.py` 查询、Graph / Matrix / Table 界面 | **迁移的唯一输入**，只读。读它的数据；界面没有搬 |
| `ARCH540/Generative-Planting-knowledge` | `feature/dynamic-knowledge-canvas`，`ca437c4`（未推送）| 同一工作区的完整研究副本，含未清版权的 Robertson 1929 表格行与 Metro Vancouver 页面原文 | **没有使用**。受限内容不进入本仓库 |
| `ARCH540/planting-db` | `d577104`（公开副本记录的来源提交）| schema 0.4.3 的十个植物、615 条 claim、41 条关系、来源登记 | 已全部包含在上面的公开副本里（claim id 原样保留），没有再单独读取 |
| 任务包 `survey_aggregate.json` 与根目录三个 survey 原始文件 | 2026-11-30 导出 | 16 份回答、54 个候选名称 | 只从 `plant_candidates` 读出**名称与计数**（见 §5）；CSV 与原始回答没有读入仓库 |
| 课程讲义 PDF | 本机私有副本 | 组合结构、功能角色、物候 | 只取角色术语的转述与页码（见 §6）；没有复制文字、图或表 |

从旧实现复用的做法（不是代码搬运）：claim 的 id 与结构原样保留；地点层级；`co_listed` 只是“同列”不是“同植”的语义；“只读 Base + 用户事件层”的模型；跨地区不静默迁移。旧的 KG-R1/R2/R4/R5 规则边与 438 个 ontology 概念节点没有迁入，原因见 §3。

## 2. 迁移前后的数量

| | 旧公开副本 | 本轮种子 | 说明 |
|---|---|---|---|
| 实体 | 763（concept 440 · plant 182 · cultivar 103 · role 26 · planting_system 8 · dataset 2 · topic 2）| **301 个植物实体** | 285 个旧 plant / cultivar 全部迁入；另加 14 个本地补充新实体、2 个新调查候选；3 个旧候选被补充记录提升 |
| 记录 | 1083（有效 1050）| **988 条 claim**（有效 977）+ 41 条关系 + 8 个配方（298 个成员、26 个角色）| 1083 = 718 → claim，41 → 关系，298 → 配方成员，26 → 配方角色，一条不少 |
| 新增 claim | – | 216（本地补充）+ 54（新调查的名称计数）| 988 = 718 + 216 + 54 |
| 关系 | 752 | 41（co_listed 15 · companion 23，其中 22 条在旧库已退役 · layered_under 2 · competes 1）| 其余 711 条是 ontology 层级与规则推导边，未迁入 |
| 来源 | 55 | 57 | 新增课程讲义与 Land Kit 公开文档两条；GPP 与 Grow Green 的条款说明按 2026-11-29 的核对更新 |
| 组合结构 | 0 | 5 | 四个来自讲义 p.34 的角色结构 + 一个单种列植 |

按植物实体的性质（`profile`）：

| profile | 数量 | 含义 |
|---|---|---|
| `profiled` | 10 | 旧 planting-db 的十个植物，每个 47–80 条 claim |
| `regional_supplement` | 17 | 本轮从本地来源补充的植物（14 个新实体 + 3 个由候选提升）|
| `candidate` | 31 | 调查里被提到的名字，身份未审核，几乎没有属性 |
| `recipe_only` | 235 | Detroit 平面图图例里的分类单元，只有“在哪个配方里是什么绘图角色” |
| `cultivar_label` | 8 | 旧库 KG 里的品种标签 |

重复构建结果逐字节一致（`build_knowledge.py --check`）；`knowledgeRevision` 是内容哈希。

## 3. 没有迁入的，以及原因

| 内容 | 数量 | 原因 |
|---|---|---|
| ontology 概念节点 | 440 | 不是植物实体。概念标签仍在每条 claim 的 `value_label` 里 |
| ontology 层级边（`part_of`、`narrower_than` 等）| 约 500 | 引擎不用概念图检索。地点层级单独保留在 `places` |
| 规则推导边（KG-R1/R2/R4/R5：高度带、`suited_for`、`occupies_layer`）| 195 | 本引擎从 claim **按需推导**关系并附上依据；预先生成的推导边在 claim 被排除后会失真 |
| `aiChecks` | 534 | 旧流程里某个模型对来源的阅读记录，不是核实，引擎不使用 |
| Robertson 1929 表格行 | 1998 | 公开副本里本来就没有（版权未清）。38 条按植物汇总的线索作为 `has_observation` claim 保留，地点是 Illinois，属于“别处” |
| Metro Vancouver 用水页面原文 | 7 条引文 | 同上。7 条规则的转述 claim 保留 |
| 个人记录 | 0 | **仓库里不存在任何个人记录**：旧工作区把个人层存在各自浏览器的 IndexedDB 里。若有从旧页面导出的 workspace 文件，`KnowledgeStore.importLegacyWorkspace()` 可以读入（植物 → 临时实体，记录 → 用户观察）|
| 旧 `intent_map.json` 的多数票排序 | – | 立场不符（单一使用者，不用调查多数替用户选择）。没有导入 |

十个旧植物的生长型、原产状态、品种归属从旧关系读进了植物实体本身（`growthForm`、`originStatus`、`cultivarOf`）。

## 4. 温哥华本地依据

### 4.1 引擎怎么认“本地”

站点预设 `data/main-mall/region.json` 把记录的地点分成四层：`direct`（Metro Vancouver，含 UBC 校园、City of Vancouver）、`regional`（BC、coastal PNW、Willamette Valley）、`broader`（北美或未注明）、`elsewhere`（UK、St. Louis、Detroit、Illinois）。一个植物是否有“支持在本区域种植的记录”分七级，只有前三级算支持：

| 级别 | 含义 | 算支持 |
|---|---|---|
| `selection` | 被区域性项目选入（Great Plant Picks、Grow Green Guide）| 是 |
| `inventory` | 在 City of Vancouver 公共树木清单中 | 是 |
| `description` | 有 BC / PNW 来源描述其生长条件 | 是 |
| `origin_only` | 只有原产状态（native / exotic）| 否：原产不等于适生 |
| `sightings` | 只有 iNaturalist 目击 | 否 |
| `mention_only` | 只被调查受访者提到 | 否 |
| `none` | 没有任何本地记录 | 否 |

### 4.2 本轮补充的记录（`data/knowledge/src/regional_supplement.json`）

旧库的十个植物里没有草和莎草，季节性多年生只有两种。按任务书“只补足两条可演示组合路径所需”的要求，补了 17 个植物、216 条 claim：

| 类别 | 植物 | 来源 |
|---|---|---|
| 草 / 莎草 | Deschampsia cespitosa · Calamagrostis × acutiflora 'Karl Foerster' · Sesleria autumnalis · Carex testacea · Molinia caerulea 'Variegata' | Grow Green / GPP |
| 多年生 | Echinacea purpurea 'Magnus' · Rudbeckia fulgida var. sullivantii 'Goldsturm' · Hylotelephium 'Herbstfreude' · Nepeta racemosa 'Walker's Low' · Lavandula angustifolia（'Hidcote' 的记录）· Geranium ROZANNE · Aster × frikartii 'Mönch' · Symphyotrichum subspicatum · Camassia leichtlinii | Grow Green / GPP / E-Flora BC |
| 耐阴 | Struthiopteris spicant · Mahonia nervosa · Epimedium × perralchicum 'Fröhnleiten' | Grow Green / GPP / E-Flora BC |

- **取得方式**：2026-11-29 由一个研究子任务用浏览器阅读公开网页，不调用任何模型接口，不下载文件。只记录页面上的短字段值（如 `full sun`、`0.6m - 0.9m`、`USDA Zones 6 to 9`）和页面 URL。我独立复读了两页（Grow Green 的 tufted hair grass、GPP 的 'Karl Foerster'），数值一致。原始记录在 `data/knowledge/src/regional_research_2026-11-29.json`。
- **转换**：`tools/phase03_1/make_supplement.py` 用固定对照表把短字段值读成旧库已有的类型（光照类别、水分类别、米、USDA 区间、季节 → 月份）。每条 claim 的 `original` 保留来源原词，`evidenceStatus` 一律是 `unverified`。
- **季节词**：两个来源只给季节（`Summer, Fall`），不是月份。读成气象季节的整月并标 `resolution: season`；季相视图用斜线填充表示“粗略”。
- **Grow Green 的 hardiness**：页面没有写明是哪种分区制，所以值保留、不比较。
- **来源之间的差异没有被抹平**：Epimedium 冠幅 GPP 1.52 m、Grow Green 3 m；Rudbeckia 的浇水需求两处不同。按规则取最本地一层（Grow Green），并在 fact 上标 `disagreement`。
- **ISCBC**：17 个植物都不在其 Identify 物种索引中（114 页，仅查了这一个索引）。记录写的是“在该日期查阅的索引中未列出，不是法律许可”。

### 4.3 故意没有加入的

- **Hakonechloa macra**：两个本地来源都有它，但它被故意留在种子之外，用来真实演示“把成员换成库里没有的植物”（A8）。
- **Camassia leichtlinii**：GPP 没有收录这个种，只有 E-Flora BC 的 Native 状态。所以它在库里是“只有原产记录”，不进入组合：这正好是“原生 ≠ 适生”的实例。
- **GPP 没有任何 Deschampsia、Lavandula、常绿 Carex**；Deschampsia 与 Lavandula 的记录来自 Grow Green。

### 4.4 需要你判断的版权问题

两个本地来源都声明版权，都没有数据再利用许可：

| 来源 | 看到的条款 | 现在存了什么 |
|---|---|---|
| Great Plant Picks | 页脚：文字与照片版权归 GPP / Elisabeth Carey Miller Garden。唯一的条款页只涉及图片与标志 | 短的结构化数值 + 页面 URL + 署名。没有描述性文字，没有图片 |
| Grow Green Guide | 页脚：© Metro Vancouver，链接到一份版权声明 PDF（本轮没有打开）| 同上 |

描述性的短句（GPP 的 seasonal interest 行）已从仓库里的原始记录中去掉，只留“页面上有这一行”的标记。**是否保留这批记录由你决定**：它们集中在两个输入文件里，删掉后种子仍可重建（引擎会回到只有十个植物的状态，草本基底路径将无法组合）。

## 5. 新的调查导出（2026-11-30）

| | 处理 |
|---|---|
| 读了什么 | 只读 `plant_candidates-2026-11-30.json`，在仓库之外。`tools/phase03_1/anonymize_survey.py` 拒绝读取放在仓库内（`private-inputs/` 除外）的原始文件 |
| 写出什么 | `data/knowledge/src/survey_candidates_2026-11-30.json`：54 个名称键、58 次提及、受访者给的角色计数、审核状态 |
| 没有写出 | 回答 id、时间、受访者写的理由与备注、谁和谁列在一起 |
| 进入种子的形式 | 54 条 `survey_mention` claim：某名称被提到几次。陈述里写明这是发现线索，不是推荐、不是已核实属性、不是当前用户的偏好 |
| 新实体 | 2 个（Acer circinatum、Fuchsia magellanica），状态 `candidate`，除被提到之外一无所知。“aster subspicata” 对上了补充记录里的 Symphyotrichum subspicatum |
| 聚合数字 | 任务包里的比例（如 C2 的“与其他植物的关系”8/16）只用来说明为什么要有关系、经验、来源三类视图。它们不是过滤条件，也不是可信度等级 |

旧的 2026-11-14 候选（32 个实体、39 条理由 / 备注）原样迁入；它们在旧仓库里已经是公开的匿名记录。测试 A12 断言种子里没有 UUID、回答列名和邮箱地址。

## 6. 课程讲义

本机私有副本 `20241007_Generative Planting at Scale _ DC.pdf`（137 页），用文字提取核对了任务包引用的页码：

| 页 | 讲义内容 | 在这里的用法 |
|---|---|---|
| 28 | 把植物功能操作化：空间层、时间、整理过的数据库 | 引擎的三类数据：角色、物候、claim |
| 32–34 | 替换物种、保留功能层与角色；四个角色结构示例 | `structures` 里的四个结构，只取角色名的转述 |
| 35–36 | 基底型：先建基底物种，再加稳定的多年生，对照花期 | matrix 角色的 `emphasis: base` |
| 71–72 | 每加一层分析都约束配置（水、阴、pH、坡、日照、高程、邻近）| niche 比较与 Phase 04 接口字段 |
| 135 | 规则式生成设计与生成式 AI 的对照 | 离线确定性原型与未来模型接入的分工 |

讲义**没有给任何比例**，所以结构里也没有比例。每个角色的“什么样的植物能担任”（`fill`）与角色的轻重（`emphasis`）是本项目的操作化解读，文件里逐条写明。

## 7. 覆盖矩阵

26 个可进入组合的植物 + Camassia。字母表示该事实取自哪一层：D = Metro Vancouver，R = BC / PNW，B = 北美，E = 别处，· = 没有记录。`*` = 花期来自季节词（粗略）。数据在 `qa/knowledge_coverage.json`，由引擎实时算出。

| 植物 | 型 | 本地依据 | claim | 光 | 水 | pH | 高 | 幅 | 花期 | 常绿 | USDA | 习性 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Acer palmatum | tree | inventory | 67 | R | E | · | R | E | E | R | R | · |
| Achillea millefolium | forb | description | 62 | R | R | B | R | E | D | B | E | y |
| Arctostaphylos uva-ursi | shrub | description | 74 | R | B | B | R | E | D | R | R | y |
| Cercidiphyllum japonicum | tree | inventory | 66 | R | R | · | R | R | E | R | R | y |
| Cornus nuttallii | tree | inventory | 75 | R | R | B | R | E | D | R | R | y |
| Cornus sericea | shrub | description | 68 | R | R | B | R | E | D | R | R | y |
| Gaillardia aristata | forb | description | 51 | R | B | B | R | E | D | R | E | y |
| Gaultheria shallon | shrub | description | 51 | R | B | B | R | E | D | D | R | y |
| Polystichum munitum | fern | description | 80 | R | R | B | R | E | · | D | R | y |
| Vaccinium ovatum | shrub | description | 47 | D | R | · | R | R | B | D | R | y |
| Aster × frikartii 'Mönch' | forb | selection | 8 | R | R | · | R | R | R* | R | R | · |
| Calamagrostis × acutiflora 'Karl Foerster' | grass | selection | 9 | R | R | · | R | R | R* | R | R | · |
| Camassia leichtlinii | ? | origin_only | 2 | · | · | · | · | · | · | · | · | · |
| Carex testacea | sedge | selection | 10 | D | D | · | D | D | D* | D | · | · |
| Deschampsia cespitosa | grass | selection | 12 | D | D | · | D | D | D* | D | · | · |
| Echinacea purpurea 'Magnus' | forb | selection | 19 | D | D | · | D | D | D* | D | R | · |
| Epimedium × perralchicum 'Fröhnleiten' | forb | selection | 18 | D | D | · | D | D | D* | D | R | · |
| Geranium 'Gerwat' ROZANNE | forb | selection | 8 | R | R | · | R | R | R* | R | R | · |
| Hylotelephium 'Herbstfreude' | forb | selection | 14 | D | D | · | D | D | D* | D | · | · |
| Lavandula angustifolia | shrub | selection | 14 | D | D | · | D | D | D* | D | · | · |
| Mahonia nervosa | shrub | selection | 20 | D | D | · | D | D | D* | D | R | · |
| Molinia caerulea 'Variegata' | grass | selection | 19 | D | D | · | D | D | · | D | R | · |
| Nepeta racemosa 'Walker's Low' | forb | selection | 9 | R | R | · | R | R | R* | R | R | · |
| Rudbeckia fulgida 'Goldsturm' | forb | selection | 18 | D | D | · | D | D | D* | D | R | · |
| Sesleria autumnalis | grass | selection | 9 | R | R | · | R | R | · | R | R | · |
| Struthiopteris spicant | fern | selection | 22 | D | D | · | D | D | · | D | R | · |
| Symphyotrichum subspicatum | forb | selection | 12 | D | D | · | D | · | D* | D | · | · |

读这张表要注意：十个旧植物的**冠幅**多数只有 UK 来源（E）；**水分**有四个只有北美或别处来源。引擎照用，并在每个参数上标出它取自哪一层。

## 8. 缺口：哪些操作因此做不了

缺口只挡住需要它的操作，不挡别的。

| 缺什么 | 后果 | 补上需要什么 |
|---|---|---|
| 场地的 hardiness zone（Phase 01 没有从来源取）| 所有成员的区域耐寒检查是 `unknown`，不比较 | 一条带分区制与来源的记录写进 `region.json` |
| 寿命 / 自播行为的结构化 claim | “Dynamic fillers” 角色在三个结构里都空着 | 每个候选植物一条有来源的记录 |
| 生长季类型（冷季 / 暖季）、固氮 | “True meadow” 四个角色全空，整个结构不提出 | 同上 |
| 有本地记录的球根 | “Ephemerals” 角色空着（30 个球根全在 Detroit 配方里）| 本地来源的球根记录；Camassia 需要生长型与尺寸 |
| 17 个补充植物的习性（丛生 / 蔓延）| 它们进不了“Clumping / Clonal spreading”角色 | 两个本地来源的结构化字段里没有；需要另找来源或由你录入 |
| 土壤 pH 的数值范围 | 只有 7 个植物有（都来自 USDA PLANTS）；其余不比较 | – |
| 场地土壤（水分、排水、pH、质地）| 真实场地上任何成员都不会显示“适配” | 你在 Spatial Design 里录入观察或测量 |
| 植物之间有来源的关系 | 有效的只有 1 条 companion、15 条同列、3 条旧模型写的无来源断言 | – |

## 9. 私有数据的处理

- 原始 survey CSV、候选 JSON、分析 JSON 留在 `ARCH540/` 根目录，没有复制进仓库。
- 课程 PDF 只在本机读取；仓库里没有它的文字、图或表。
- 受限的 Robertson 行与 Metro Vancouver 引文不在输入的公开副本里，因此也不在这里。
- 没有读取、询问或写入任何 API key。`.env.example` 没有改动。
- 提交前对暂存内容扫描了 key 形态字符串、回答列名与邮箱，没有命中（命中的只有测试里用来断言“没有这些”的正则）。
