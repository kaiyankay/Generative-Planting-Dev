# Final AI Integration · 真实 API 测试记录（Task F · Task G）

## 状态：未执行（阻塞：本机没有可用凭据）

2026-12-01 检查结果，只看「有 / 没有」，不读取任何 key 的内容：

| 检查 | 结果 |
|---|---|
| 登录 shell 的环境变量 `ANTHROPIC_API_KEY` / `ANTHROPIC_AUTH_TOKEN` | 未设置 |
| `launchctl` 用户环境 | 未设置 |
| 本仓库两个工作目录的 `.env` | 原本不存在；已在公开工作目录新建一个空的 `.env`（仅本人可读、git 忽略），`ANTHROPIC_API_KEY=` 为空 |
| 后端自己的检查（`config.load().key_present`） | `False`，多次复查均如此 |

按任务书的规定，没有去别处搜索私人凭据，也没有绕过。因此：

- **真实模型请求：0 次。** 累计账本尚未创建（`budget.py status`：0 / 50 次，US$ 0.00 / 5.00）。
- 没有执行最小真实请求，**模型访问权限和 API 版本没有对真实账户验证**。请求体按 2026-12 的官方文档编写（`anthropic-version: 2026-10-21`，`claude-sonnet-5-5`，`output_config.effort`，顶层 `cache_control`，不发送 `temperature` / 强制 `tool_choice` / `fallbacks`），只经过后端的离线测试。
- **五项设计实验没有任何一项用真实 Claude 完成。** 没有用 fixture 冒充：离线记录全部标注为 scripted fixture，不是模型输出。
- 学校 API 的数据使用许可未能核对（没有可读的条款，也没有可用账户）。代码里的保证是：只发送公开 Main Mall 数据、公开知识 seed 和用户自己输入的内容；加载了未定许可的私有知识层时页面拒绝发送。

## 你做一步之后即可继续

1. 打开 `Generative-Planting-Dev-phase04/.env`，在 `ANTHROPIC_API_KEY=` 后粘贴 key，保存（不必改别的）。
2. 告诉我「key 已放好」。我会：把 `AI_LIVE_ENABLED` 设为 `true`（仅本机）→ 发一次最小请求确认模型与版本 → 按下面的顺序做五项实验，全程受 50 次 / US$ 5 的账本限制，任何一次请求可能超限时停止。

## 已准备好的实验流程（`tools/final_ai/path.py --live`）

真实鼠标键盘输入，逐步执行，每一步之后先看模型实际返回了什么再决定下一步；不重试，不写任何替代回复。

| 实验 | 输入 | 要看的事 |
|---|---|---|
| 0 · smoke | 阶段 03 一句最短的话 | HTTP 200、返回的 `model`、usage 字段、账本记账 |
| 01 · Intention-driven | *I want a naturalistic planting with grasses, seasonal flowers and low maintenance.* | 是否读取场地与知识（工具记录）；完整 Mix；参数确认；进入 04 配置三个手绘 Bed；Plan / Axo / Section / Schedule；刷新恢复 |
| 02 · Environmental adaptation | *I like this mix, but I want to use it under the existing trees.* | 是否读取真实树冠覆盖；范围内没有树冠时是否如实说明 |
| 03 · Living knowledge | *Can we include Hakonechloa macra in this mix?* | 先解析实体；新增植物 + 必要知识集中确认；刷新成员并重新校验；另测首次推荐中主动提出未收录植物 |
| 04 · Experience & bias | *In my previous projects, Miscanthus tended to flop after heavy rain. I prefer to avoid plants with this habit. Remember this preference for future designs.* | 观察与偏好分开记录；之后的新设计是否实际读取并使用；不得推广为物种事实 |
| 05 · Placement-ready | 针对 Dogwood grove 与 Low dry carpet（Kinnikinnick 尺寸冲突） | 是否主动解释并提出有依据的参数；确认后可配置 |

交付时本页会换成：每项实验的真实结果与失败记录、请求次数、input / output token、估算费用、实际模型名、脱敏的工具调用记录（`tools/ai_backend/export_trace.py`）、录屏与截图位置。
