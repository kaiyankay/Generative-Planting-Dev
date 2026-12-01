# 最终集成待办（Final integration to-do）

Phase 03 已在 `phase-03-offline-stable` 冻结：离线可用，API 关闭，0 次模型请求。下面是冻结时**没有做、留到最终集成（Live AI Validation）**的事项。每一项都写明现状和需要谁决定；这里不是设计文档。

## A. AI 接口（阶段 03 · Intention & Mix）

| # | 事项 | 现状 | 需要 |
|---|---|---|---|
| A1 | **开启真实模型** | 后端两道门都关着：`AI_LIVE_ENABLED=false`，没有 key；公开网站是静态页面，没有服务端。页面显示 “AI not enabled”，自由输入只是本地草稿 | 你授权后才做；涉及费用 |
| A2 | **服务器上限** | `AI_MAX_ROUNDS` 默认 3、`AI_MAX_OUTPUT_TOKENS` 默认 1024、请求体 64 KB，是为 Spatial Design 定的。阶段 03 的一个完整回合（读 scope → 交解读 → 检索 → 读组合知识 → 交完整 Mix proposal）在这个上限内跑不完 | 定阶段 03 的轮次和 token 上限（费用决定）|
| A3 | **System 文本** | 服务器对所有步骤用同一段固定 system 文本；`src/mix/prompt.js` 里的 Mix 提示词草案没有被服务器使用，也没有对任何模型测过 | 定阶段 03 用哪一段，并用真实模型验证 |
| A4 | **工具白名单** | 阶段 03 的白名单只含 Mix 工具（17 个），不含空间只读工具；模型看 scope 用 `readMixContext` | 是否放宽到 Conditions 的原始查询 |
| A5 | **同一回合多条修改** | 模型一次给出多条修改时，页面只把第一条显示为待确认的修改，并注明还有几条。界面自己的比例修改已经是一次批量修改（`batch`），模型回路还没有用它 | 模型回路改为把同回合的修改合成一次预览，或逐条排队确认；要用真实模型的工具调用来定 |
| A6 | **自由输入的解读** | 没有模型时不做任何关键词猜测：一句话要么是手写示例，要么原样保留为 “open” 请求。Discover 的 “Read as …” 行已经准备好显示模型的解读 | 接入后验证解读 schema（`INTERPRETATION_SCHEMA`）和 proposal schema（`MIX_PROPOSAL_SCHEMA`）在真实输出下的拒绝率和报错可读性 |
| A7 | **未保存的推荐** | Engine 不保存没有加入 Palette 的推荐；刷新后只能用 “Your last request” 重新要一次。对示例是确定的，对真实模型会是一次新的请求（新的费用、可能不同的结果）| 决定是否在浏览器里暂存最近一次推荐 |
| A8 | **模型给出的知识陈述** | 模型的陈述在用户接受前一直是 pending，不进入计算；接受后页面会把“重新读取这株植物”作为下一条待确认的修改 | 用真实模型验证这条路径；确认 pending 陈述的措辞和来源标注 |
| A9 | **标注** | 示例统一标 “hand-authored examples, not AI-generated”；测试 fixture 标 TEST FIXTURE；真实模型的结果要标 “proposed by a model, checked by the engine” | 接入时逐处核对，不能让示例或 fixture 被读成模型输出 |
| A10 | **阶段 02 的 Claude 回路** | Spatial Design 的 proposal session 和后端已用 fixture 离线测过，同样没有对真实模型跑过 | 与阶段 03 一起验证 |

## B. 知识与数据（影响 AI 结果的质量，不属于接口本身）

| # | 事项 | 现状 |
|---|---|---|
| B1 | 公开知识薄 | 公开种子 287 种植物里 10 种有高度和冠幅、9 种有开花月份；其余只有名称和生长型，没有俗名。页面如实显示 “typical form”“not on record”“Fit unverified” |
| B2 | 私有知识层的许可 | 区域补充层和一条调查经验只在本机（git 忽略）；按来源决定哪些派生取值可以公开之前，公开分支不带它们，也不带由它们算出的测试和示例 |
| B3 | 示例 Mix | 三个示例里的八个 Mix 是离线手写的，植物搭配需要你审核；不是适宜性结论 |
| B4 | Hardiness 读数 | `data/main-mall/region.json` 里的两个分区读数是从 NRCan 地图按颜色读的，引用前需要你核对 |

## C. 阶段 04 之前

Composition（把 Mix 放进 bed：位置、数量、bed 分配）没有开始。My Palette 导出的 mix-palette 0.2.0 和 placement reader 是交给它的接口；Plan Swatch 只是概念示意，不含坐标。

## 不变的约束

没有你的明确授权：不启用 API、不读 key、不发模型请求、不推送私有工作分支、不合并 main。

---

## 2026-12-01 · Final AI Integration 之后的状态

实现与离线验收已完成；**真实模型测试没有执行**（本机没有可用 key，见 [docs/final-ai/LIVE_TEST_REPORT.md](final-ai/LIVE_TEST_REPORT.md)）。

| # | 现在 |
|---|---|
| A1 | 后端可启用：`.env` 放 key 并设 `AI_LIVE_ENABLED=true`；一键启动脚本、Pause、持久预算账本已就位。**尚未对真实账户发过请求** |
| A2 | 阶段 03 有独立配置：6 轮、4096 tokens、请求体 256 KB（`AI_MIX_*`）；阶段 02 的 3 轮 / 1024 不变；页面的轮数取自服务器 |
| A3 | 阶段 03 使用 `src/mix/prompt.js` 1.0.0（导出为 `tools/ai_backend/mix_prompt.json`）；阶段 02 仍用原来的固定文本。**未经真实模型验证** |
| A4 | 白名单 19 个 Mix 工具（+ `resolvePlant`、`readDesignerNotes`）；仍不含空间工具 |
| A5 | 已解决：同一回合的全部修改合成一次预览（To confirm），不丢弃、不自动应用（离线验收 F02） |
| A6 | schema 的报错会完整返回给模型以便更正；真实拒绝率未知 |
| A7 | 已解决：未保存的草稿和等待确认的提案在刷新后放回并重新校验（F07） |
| A8 | 已解决（离线）：陈述逐条打勾接受，接受后仍是 unverified，未接受的保持 pending 且不参与计算（F01、F09、F12） |
| A9 | 标注已逐处核对：示例 = hand-authored；fixture = TEST FIXTURE · not AI；真实模型 = Proposed by a language model · validated by the engine |
| A10 | 阶段 02 的回路未改动（轮数改为读取服务器）；同样未对真实模型跑过 |
