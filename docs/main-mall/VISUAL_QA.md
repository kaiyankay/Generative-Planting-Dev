# 视觉试验与截图验收（Gate B）

2026-11-28。所有图片都是真实浏览器画面（headless Chrome，ANGLE Metal，Intel Iris Plus 650；设备像素比 2，入库前缩到 2160 px 宽并转 256 色），由 `tools/main_mall/shots.py`、`trial_shots.py`、`e2e.py` 生成，可重跑。没有使用任何图像生成工具。

用户批准的三张视觉参考（`private-references/01–03`）已逐张打开对照；它们是方向，不是 Main Mall 的几何资料，**没有提交到仓库**，下文只用文字描述。

## 1. A / B 试验：同一段真实场地、同一相机

裁片（Mall 轴坐标）：u 58–150 m、v −46…+46 m，包含草坪 03b / 04 / 05、两条斜向步道、Henry Angus 与 Chemistry 的临街面、十余棵红橡和三棵针叶树。页面 `trials/linework/index.html`。

| | A · WebGL | B · SVG 矢量 |
|---|---|---|
| 做法 | Three.js 正交相机，不透明白面，特征边做深度测试，树冠为体积 | 同一模型、同一相机逐面投影成 SVG，按深度从远到近绘制（画家算法） |
| 隐藏线 | 逐像素正确 | 长墙与树交错处顺序出错；建筑内部的墙会“透”出来（见 `qa/gateB-after-ab-default.png` 右半） |
| 旋转（两轮各两个视角的中位数） | 0.3–1.2 ms / 帧，画的是全场（38.7 万三角形，27 次绘制调用） | 每次旋转要重排并重建 523 个节点：5–20 ms，而且只画了裁片内的对象 |
| 线条 | 屏幕像素线宽，放大后仍是细线 | 真矢量，可直接导出打印 |
| 树 | 冠下可见地面（Veil），轮廓随视角正确 | 平面椭圆叠加，轮廓干净，但遮挡靠排序 |

**结论**：交互模型（Axo 与 Plan）用 A。B 的优点留给 Section：剖面本来就是二维图，用 SVG 画（`src/site/sectionview.js`），线条清晰、可导出。B 中“先描边后填充、只留整冠外轮廓”的树冠画法反过来改进了 A（见下）。试验页保留作为证据，不进入应用。

截图：`qa/gateB-before-ab-default.png`、`gateB-before-ab-rotated.png`（修改前），`qa/gateB-after-ab-default.png`、`gateB-after-ab-rotated.png`（修改后）；计时在同名 `.json`。

## 2. 对照参考图逐项检查，及一轮修改

| 对照项（参考图中的样子） | 修改前（`qa/before/`） | 修改 | 修改后（`qa/`） |
|---|---|---|---|
| 树冠：云朵状外轮廓、淡灰绿、不抢地面（参考 02） | 每个冠瓣都描边，冠内满是重叠弧线；填充 62 % 把冠下的草坪和步道盖住 | 轮廓的深度后移约一个冠瓣半径，只剩整棵树冠的外轮廓；填充降到 50 %（Plan 26 %）；轮廓线略加深 | `axo-detail.png`、`axo-default.png`：冠下的草坪板块和斜向步道可读 |
| 建筑：白模、细线、不抢眼（参考 01、02） | 屋顶边 1.25 px `#5E635B`，建筑是画面里最重的东西 | 屋顶边 1.1 px `#646960`，墙角 0.8 px `#858A81` | `axo-default.png` |
| 针叶树在平面里要有轮廓 | Plan 中锥形树只有一团无边的浅色 | 锥体底缘法线改为径向，俯视时也有轮廓 | `plan.png`、`plan-detail.png` |
| 全场构图完整（参考 02 的对角线构图与比例尺） | 20 m 比例尺落在画面外 | 取景时把比例尺算进去 | `axo-default.png` |
| 剖面：地面线、树、建筑清楚（参考 03 的 Section 小图） | 背景建筑的立面矩形画到了地面以下；地面线穿过被剖建筑；“m CGVD2013”与 A 重叠 | 地面线以下加白色遮罩；建筑下方的地面改为虚线（那里的裸地模型是插值）；标注挪位；投影深度 30 → 45 m | `section-cross.png`、`section-long.png` |
| Section 模式的平面条带太小 | 北朝上时场地只占一小块 | Section 模式里平面改为沿 Mall 横放（指北针随之转动）；Plan 模式仍北朝上，点指北针可切换 | `section-cross.png` |

修改前后成对的图：`before/axo-default.png` ↔ `axo-default.png`，`before/axo-detail.png` ↔ `axo-detail.png`，`before/plan.png` ↔ `plan.png`，`before/section-cross.png` ↔ `section-cross.png`。

对照后**仍与参考有差距**的地方：
- 参考 01 左上的树有枝干线描；这里的树干是一条线，冠面只有 2–3 条弧线（放大后才出现）。
- 参考 02 的行道树整齐等大；真实的红橡冠幅 5–14 m 不等，北侧一排明显更大，画面因此不如草图规整。这是数据如此。
- 建筑屋面分区的内部边界来自 0.5 m LiDAR 栅格，个别转角仍有半米级的折线，不是测绘级轮廓。
- 喷泉只有平面轮廓，没有池壁高度。

## 3. 地形换成 LiDAR 2022（0.5 m）前后

同一相机、同一图层设置；`qa/lidar2016/` 里是换之前的画面（HRDEM 2016，1 m）。视觉规则没有改，变化全部来自数据。

| 成对的图 | 看得到的变化 |
|---|---|
| `lidar2016/terrain-alone.png` ↔ `terrain-alone.png` | 喷泉下沉的水池、建筑前的坡道和台阶带成形；2016 年数据里建筑下方的几个鼓包（生产方插值）不见了 |
| `lidar2016/env-slope.png` ↔ `env-slope.png` | 坡度图出现草坪边缘、喷泉池壁、台阶这些真实的线状陡变；墙脚的宽红带收窄 |
| `lidar2016/section-long.png` ↔ `section-long.png` | 地面线细节更多，总升高仍约 1.9 m |
| `lidar2016/env-sun-summer.png` ↔ `env-sun-summer.png` | Section 3 的草坪略亮（最大的红橡按 LiDAR 从 30 m 以上降到 19–24 m） |
| `lidar2016/axo-default.png` ↔ `axo-default.png` | 屋面分区边界更直；David Lam 由 4 个高度区并为 3 个；大橡树变矮 |

## 4. 截图索引

| 文件 | 内容 | 备注 |
|---|---|---|
| `axo-default.png` | 默认轴测，全场 | |
| `axo-detail.png` | 局部放大：草坪板块、斜向步道、橡树行列 | |
| `axo-rotated.png` | 旋转约 90° 后 | 树与建筑仍在原世界位置（另见 e2e 第 10 步） |
| `axo-outline-trees.png` | 树冠仅轮廓 | |
| `plan.png`、`plan-detail.png` | 平面，格网北朝上 | |
| `section-cross.png` | 横剖 Section 4，1:1 | 被剖：Henry Angus 19.0 m、Chemistry 16.4 m |
| `section-long.png` | 沿 Mall 纵剖 228 m，1:1 | 地面上升约 1.9 m |
| `section-long-ve5.png` | 同一剖切，竖向 5× | **仅显示**，图上注明 |
| `terrain-alone.png` | 只显示地形：高程色阶 + 等高线 | 建筑下方的起伏是裸地模型的插值 |
| `env-sun-summer.png`、`env-sun-winter.png`、`env-sun-axo.png` | 日照：6-21、12-21（平面），9-22（轴测） | 潜在直射小时，晴空几何 |
| `env-slope.png` | 坡度 | 建筑边缘的高值带来自 LiDAR 在墙脚的误差 |
| `env-proximity-path.png`、`env-proximity-crown.png` | 到步道 / 到树冠的距离 | |
| `env-soil-unknown.png` | 土壤 pH | **没有证据的显示状态**：斜线 = 无数值，覆盖率 0 % |
| `env-multi.png` | 坡度 + 土壤水分同时显示 | 土壤水分同样是无证据状态 |
| `extent-one.png` | 选中一块 + 点查询 Inspector | |
| `extent-multi.png` | 选中三块（跨 Section 3、4）+ 区域汇总 | |
| `extent-all.png` | 全部 7 块 | |
| `inspect-tree.png` | 红橡 tree.2017 的记录 | |
| `narrow.png`、`narrow-section.png` | 390 × 780 | 窄屏默认不显示地名 |
| `gateA-plan-diagnostic.png`、`gateA-sun-diagnostic.png` | Gate A 检查图（matplotlib，非界面） | 官方红线、候选草坪、等高线、屋面分区高度、冠幅；12 张日照平面 |
| `e2e/*.png` | 交互测试各步骤的画面 | 见 TEST_REPORT |
