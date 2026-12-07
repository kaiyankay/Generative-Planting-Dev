# Completion Rerun · PROGRESS

- Spec: `PI_Completion_Rerun/TASK.md` (§6A is the definition of done). Old `docs/overnight/PROGRESS.md` DONE is not inherited.
- Branch: `feature/completion-rerun` from `feature/overnight-completion` @ `374986a`, worktree `Generative-Planting-Dev-final` (clean at start, no other run on it).
- Model: Opus 5.5 as launched by the user; effort is whatever the user chose in the app (not changed by the agent).
- Paid product AI requests: 0.

Status: PASS (verified in the real UI) · PARTIAL · BLOCKED · PENDING · N/A

| ID | Condition | Status | Entry / action | Observed | Commit | Limits |
|---|---|---|---|---|---|---|
| W01 | 空项目 02 Bed/Zones → Method → Customize → Draft → 确认缺项 → Save Brush → 04 Paint；同一 Palette 更新，刷新可继续 | PENDING | | | | |
| W02 | Plants → Database → Customize → Area → Ready → 04 放置；旧 Draft 可恢复 | PENDING | | | | |
| W03 | Draft/Values to confirm 首次尝试反馈真实缺项；Ready 可用；Stale 复核不静默修改 | PENDING | | | | |
| W04 | Area/Row/Pattern 用户建立并布置；Paint trail、无命中状态、Cancel、Undo、同 seed Paint/Fill 一致 | PENDING | | | | |
| W05 | Partial：committed 未被提前污染；Trial 预览差异；Apply/Keep partial；Replace 共享 Database；Discard/Cancel 恢复 hash | PENDING | | | | |
| W06 | Quick Edit、局部变体、红 X 替换/Leave empty/Reopen、Trim/Erase/Move 范围正确；红 X 列表可滚动；My Palette 数量 | PENDING | | | | |
| S01 | 03 Card/Explore/Customize 同 sample；04/05 同 committed placement；Individual/Community/3D 逐 ID 对账 | PASS | Example (snapshot) 04 Community → Individual → Axo; 03 Discover Matrix Based → Low matrix card → Explore → Customize | 04: committed 4,908 = drawn 4,908, missing 0, extra 0; signatures app `data-cmp-shown-ids` = `data-cmp-committed-ids` = community svg `data-ids` = `data-cmp3d-ids` = 4908:a47406a0. planGroups: 1,794 grouped instances, 0 duplicated, 0 outside their placement; ungrouped drawn singly (same id signature). 03: card / Explore (cfig mid) / Customize (cfig main, individual) all mix.230 · 99 plants · coordinate hash 9a3304fa | 4c69cf5, (recipe sig) | LOD changes drawing only; 05 reads placements in state `placed` only (overview.js read()) |
| S02 | 局部替换/配比/Trial/Apply/Discard/Undo/Trim/Erase 后群组/实例/视图更新；05/导出仅 committed | PASS (Delete/Undo/Trial/Apply/Discard) · see W05/W06 for the rest | Example 04: Sunny Matrix placement → Delete placement → 05 → 04 → Undo | after delete: shown = committed = community 4167:8f728fb9, dock 4,167 · 25 species · 8 of 10 beds; 05 header "4167 plants · 25 species · 8 beds"; Undo → all back to 4908:a47406a0, 28 species, 9 of 10. W05 trial/apply/discard held results never enter committed | 4c69cf5 | Trim/Erase/replace sync recorded under W06 |
| S03 | 03 Under Trees sample 与 04 真实冠下布置对照，按缺陷最小修正 | PASS (with fix) | 03 sample of "Evergreen floor · Under trees" (mix.051) vs Example 04 placements | 03 sample: plain 6.5 × 3.6 m plot, no site, 98 plants (Iris 36, Heuchera 35, Yarrow 21, Berberis 3, Arctostaphylos 2, Taxus 1); no tree in the recipe (the tree is the site's). 04 Under the Crowns (217.7 m², 25.2 % under 2 recorded Quercus rubra crowns r 11.7/10.6 m): 1,005 plants, 242 (24.1 %) under a crown, member shares inside ≈ outside, nearest plant 5.9 m beyond the trunk clearance rule. Same mix on Dogwood Walk: 0 of 579 under any recorded crown. Defect: Composition never said so. Fix: placement inspector line `data-cmp-undertrees` ("242 of 1,005 plants stand under 2 recorded crowns (Quercus rubra)…" / warn "No recorded crown over this planting…"), checked on both beds | 8a69107 | Words only; no plant moved; fit of all 4,908 plants reads unknown (no light record per plant) |
| S04 | Example 首开时间与基线对比；snapshot 核对或报告阻塞 | PASS (mismatch fallback not exercised) | fresh origin 127.0.0.1:8814 → ?project=example | baseline live build 45.4 s (4,908 plants, 28 species, 9 of 10 beds, Open Bed empty); reopen of a built Example 5.7 s; first open from `data/examples/main-mall-example.json` 13.8 s; post-load check: 10 placements / 4,908 plants, none stale; Delete placement → 4,167 → Undo → 4,908; ids/hash identical across reloads (4908:a47406a0) | 59bf5aa | Snapshot must be regenerated (`?project=example&snapshot=make` on a live build) whenever knowledge (non-annotation), engine or example builder change; version/engine/knowledge mismatch falls back to the live build (code path, not exercised) |
| D01 | Database 双行名称五类样本、Plants/Add/Replace/04 单点入口、搜索、Inspector | PENDING | | | | |
| D02 | 有图/物种级 cultivar 图/无图在 Database、Customize、04 Inspector、05 实际显示与 provenance；失败回退 | PENDING | | | | |
| D03 | 05 参考确认/替换/本地上传/移除/刷新恢复；committed 变更后列表更新；无外部上传 | PENDING | | | | |
| D04 | 413 植物原数据保留；名称/照片批量检查；新增/仍缺及原因；annotation 不令设计 stale | PENDING | | | | |
| U00 | Instrument Sans normal+italic 加载、SVG/Canvas、主标题完整、A+B 导航 | PENDING | | | | |
| U01 | Intro | PENDING | | | | |
| U02 | 01 Site Setup | PENDING | | | | |
| U03 | 02 Spatial Design | PENDING | | | | |
| U04 | 03 Intention & Mix | PENDING | | | | |
| U05 | 04 Composition | PENDING | | | | |
| U06 | 05 Overview | PENDING | | | | |
| U07 | U01–U06 在 1440 与 1024 实测 + Impeccable | PENDING | | | | |
| E01 | SVG/CSV/JSON/PNG/WebM 实际下载与对账 | PENDING | | | | |
| E02 | smoke/regression 更新与运行；02→03→04→05 贯通 | PENDING | | | | |
| E03 | Git 安全、付费 API 0、部署 SHA、线上关键入口、HANDOFF_CODEX.md | PENDING | | | | |

## Log

- start: branch created at 374986a.
- a79e40b / 383f7ca: shared name rule (`src/mix/plantref.js`: sciHtml / nameLinesHtml / commonOf / refFigureHtml) wired into Database rows + Inspector, Customize table + detail, 04 plant inspector + species table, 05 cards; photo references with provenance in Database Inspector, Customize, 04 inspector, 05 Plant References (confirm / own photo / remove / system off-on).
- e10363a (W05): an area fill that stops early on recorded conditions is held before commit. Fresh project at 127.0.0.1:8813, Bed D 234 m², Low matrix (6 members):
  - Fill → dialog "Low matrix ended early on Bed D", 98 plants, Autumn moor grass due next (known not to fit 94 %); header still 0 plants · 0 of 4 beds planted, Undo unchanged → nothing committed.
  - Continue with the others… → Now 98 vs Continued 424 per member (Autumn moor grass 82 %→19 %, Yarrow 5 %→21 % …), drawn on the bed; ← Back returns to 98; Apply continued → 424 placed, Undo "apply Low matrix".
  - Esc / Discard → "Discarded · nothing was added to the design", bed empty, Undo grey.
  - Keep partial → 98 placed, Undo "accept the fill as it ended" (decision recorded).
  - Replace it here… → swap panel (scientific name first, common under it) → "Choose from the Plant Database…" opens the shared Database in Replace mode ("Replacing Sesleria autumnalis · Autumn moor grass · role Long-lived matrix · read on Bed D"), chose Carex testacea → "Try in this placement" → Original | Trial (80 → 11, −69 plants, not in the design) → Discard.
  - Paint stroke → "45 of 118 plants shown … nothing is in the design yet" → Complete bed → the same held dialog (118 plants, not committed).
- cf08192 (W04 parity, honest counts): from one state, Fill held seed 20261135 · 99 plants · hash 7f7d77ea; Esc; Paint stroke (13 of 99 shown) → Complete → held seed 20261135 · 99 · 7f7d77ea; Keep partial → committed placement hash 7f7d77ea · 99. Dock now reads "98 plants · 6 species · 1 of 4 beds planted" (was "0 plants · 8 species · 2 of 4 beds" counting out-of-date starters); the tooltip names the out-of-date beds.
