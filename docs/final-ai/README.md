# Final AI Integration · 使用说明与交付记录

> 状态写在最前面，按事实写：见 [§5 真实 API 测试](#5-真实-api-测试)。本页是给 Kay 的简短说明；结构见 [ARCHITECTURE.md](ARCHITECTURE.md)，后端见 [tools/ai_backend/README.md](../../tools/ai_backend/README.md)。

## 1. 本机启动（Live AI 版本）

1. 第一次：打开仓库根目录的 `.env`（已建好，仅本人可读，git 忽略），在 `ANTHROPIC_API_KEY=` 后面粘贴学校的 Claude Console key，把 `AI_LIVE_ENABLED=false` 改成 `true`，保存。key 不会显示在页面、日志或任何文件里。
2. 以后每次：双击 **`Start Planting Intelligence (Live AI).command`**。它只在本机 `127.0.0.1:8805` 启动服务并打开页面：
   <http://127.0.0.1:8805/index.html?layers=public>
3. 停止：关掉那个终端窗口（或 Ctrl+C）。页面里：命令栏左上的状态 → **Pause AI**，立刻停止一切请求。
4. 彻底关闭 AI：`.env` 里 `AI_LIVE_ENABLED=false`。页面随即和公开网站一样离线工作。

只有你在阶段 03（或 02）的命令栏里按 **Send** 才会产生请求；选择、打开、切换都不会。

## 2. 预算（一直生效）

| 项 | 默认 | 在哪里改 |
|---|---|---|
| 累计请求数上限 | 50 | `.env` · `AI_BUDGET_MAX_REQUESTS` |
| 累计费用上限 | US$ 5.00 | `.env` · `AI_BUDGET_USD` |
| 阶段 03 每条消息最多请求数 | 6 | `AI_MIX_MAX_ROUNDS` |
| 每次回复输出上限 | 4096 tokens | `AI_MIX_MAX_OUTPUT_TOKENS` |
| 模型 | `claude-sonnet-5-5`（只接受 Sonnet，不会自动换模型，不重试） | `ANTHROPIC_MODEL` |

- 记账文件在 `.ai-usage/ledger.json`（git 忽略、不对外提供）。**每次请求在发出之前就记一次**，失败和超时按最坏情况计费；重启服务、刷新页面、换浏览器都不会清零。下一次请求可能超出预算时直接拒绝。
- 查看：`python3 -I tools/ai_backend/budget.py status`。页面状态说明里也显示已用次数和费用。
- 只有你本人能重新开始计数：`python3 -I tools/ai_backend/budget.py reset --confirm RESET`（旧账本归档，不删除）。

## 3. 阶段 03 里怎么用

1. **Intention**：用一句话说想要什么 → Send。状态栏显示「Thinking · request 2 of 6」，旁边有 **Stop**。
2. 回来的是 **草稿**（Discover 里的卡片，标注「Proposed by a language model · validated by the engine」），什么都没有存进 Palette。每张卡片分开写两件事：
   - 参数是否齐全：*Ready to place once you confirm* / *Concept*；
   - 场地适配：*no known mismatch* / *fit unverified* / *known not to fit…*。参数齐全不代表适配已验证，未知的场地条件一直是 Unknown。
3. 模型准备的所有内容集中在右侧 **To confirm**：
   - 知识库没有的新植物（确认后作为 provisional name 加入你自己的知识层，共享库不变）；
   - 模型给出的植物陈述，每条一个勾：勾 = 接受用于计算（仍然 *not verified*）；不勾 = 保留为 pending，不参与任何计算；
   - 对 Palette 里某个 Mix 的全部修改（一次批量、一个版本、一次 Undo）；
   - 你的个人观察、要记住的偏好（各自单独确认；观察只记为「你在你的项目里看到的」，不会变成该物种的事实）。
4. **Confirm its parameters and add**：把草稿加入 My Palette，同时把模型建议的尺寸、间距、比例确认为你的选择 → 可以直接进入 04 Composition 用 Paint by Mix 配置。也可以只点 **+ Palette**，保留为 Concept Mix；Composition 里原有的参数确认对话框仍然可用。
5. 继续用自然语言修改：例如「这个 Mix 放到现有树下」「加入 Hakonechloa macra」「让它可以配置」。上一轮说过什么、板上有什么、你的偏好和观察，都会随下一次请求发送。

刷新页面后：未保存的草稿和等待确认的提案会放回来并重新校验（页面会说明是上次的草稿）；To confirm 里尚未应用的修改不保留。

## 4. 离线验收（Task E）

全部使用**明确标记的 scripted fixture**（手写回复，不是模型输出），真实页面、真实引擎、公开知识 seed：

| 记录 | 内容 |
|---|---|
| [qa/offline_acceptance.json](qa/offline_acceptance.json) | `tools/final_ai/e2e.py`：新植物、知识扩展、多项修改、连续对话、配置参数、确认、撤销、刷新恢复、失败与中断、权限、轮数与预算限制、无服务器时的页面 |
| [qa/path_offline.json](qa/path_offline.json) | `tools/final_ai/path.py`：手绘 3 个 Bed → 一句话 → To confirm → My Palette → Composition 点击配置 3 个区域 → Plan / Axo / Section / Schedule → 刷新恢复（全程真实鼠标键盘输入） |
| [../phase-02-2/qa/backend_tests.json](../phase-02-2/qa/backend_tests.json) | 后端：分阶段配置、预算账本、失败计费、暂停、取消、追踪记录、key 不外泄；对外请求 0 次 |
| [qa/regression_summary.json](qa/regression_summary.json) | Phase 01–04 全部回归 |

## 5. 真实 API 测试

见 [LIVE_TEST_REPORT.md](LIVE_TEST_REPORT.md)。

## 6. 公开网站

<https://kaiyankay.github.io/Generative-Planting-Dev/> 是同一套代码的静态部署：没有服务器、没有 key、没有任何付费代理；命令栏显示 **AI not enabled**，示例标注为手写示例，四个阶段的手动功能完整可用。`localhost` 的接口只在你自己的电脑上存在。

若以后需要远程 Live AI：需要一台带身份验证的服务器（学校账号登录或访问口令）、按用户限额、以及学校对该 key 用于公开服务的许可；本轮没有开通任何云服务。
