# 数据来源清单 · UBC Main Mall Sections 3–5

2026-11-28 · Phase 01 · 对应模型 `data/main-mall/site.json`（geometry `dc5ce32be482bc3e` · terrain `364f1cf0b1b45dfe` · sun `6fc1f0de7b1e9c65`）

所有来源在取用当天（2026-11-28）实际下载或读取。原始文件放在 `private-inputs/main-mall/raw/`（已 gitignore），提交到仓库的只有派生资产。`raw/fetch_log.json` 记录每个文件的 URL、时间、字节数和 sha256。

## 1. 已使用的来源

| id | 内容 | 入口 | 版本 / 取得 | 许可 | 坐标 / 基准 | 采集年代 | 本模型的用法 |
|---|---|---|---|---|---|---|---|
| `ubc-landscape` | 软景（Lawn / PlantingBed）与硬景（Pedestrian / Driveway / Concrete）多边形 | [UBCGeodata · ubcv/landscape](https://github.com/UBCGeodata/ubc-geospatial-opendata/tree/master/ubcv/landscape) | commit `885732d332a20a59143f655c83fb15e1367ebe4d`（2026-08-04） | ODC PDDL 1.0（公有领域） | EPSG:4326（发布格式） | 2020 年 McElhanney 航测编绘，2021 更新，编辑至 2026 | `layers.softscape`（91 个）、`layers.hardscape`（16 个）、候选草坪 |
| `ubc-trees` | 校园树木点（位置、树种、树高、冠幅、枝下高、胸径） | 同上，[字段说明](https://github.com/UBCGeodata/ubc-geospatial-opendata/blob/master/ubcv/landscape/README.md) | 同一 commit | ODC PDDL 1.0 | EPSG:4326 | 位置 2019–2025；测量多为 2019–2020 | `layers.existingTrees`（范围内 143 棵；分析范围内 3452 棵参与遮阴） |
| `ubc-buildings` | 建筑轮廓、名称、`BLDG_HEIGHT`（地面至屋顶最高点） | [ubcv/locations](https://github.com/UBCGeodata/ubc-geospatial-opendata/tree/master/ubcv/locations) | 同一 commit | ODC PDDL 1.0 | EPSG:4326 | 持续维护 | `layers.buildings`（范围内 4 栋；另 139 栋只参与遮阴） |
| `ubc-waterfeatures` | 水景多边形（Martha Piper Fountain 等） | ubcv/landscape | 同一 commit | ODC PDDL 1.0 | EPSG:4326 | — | `fixedElements`（2 个） |
| `ubc-bollards` | 护柱点 | ubcv/transportation | 同一 commit | ODC PDDL 1.0 | EPSG:4326 | 2018–2020 | `fixedElements`（范围内 3 个） |
| `ubc-roads` | 道路中心线（简化） | ubcv/transportation | 同一 commit | ODC PDDL 1.0 | EPSG:4326 | — | 只用于确定 Main Mall 轴线原点（与 Agricultural Road 的交点） |
| `ubc-sitemap-annotated` | Main Mall Annotated Site Map，Sections 3–5（第 2 页） | [PDF](https://planning.ubc.ca/sites/default/files/2024-08/File_AnnotatedSiteMap_MAIN.pdf#page=2) | 2024-08 | © UBC；只读参考，**PDF 不随仓库分发** | 无坐标（示意图） | 2024 | 三个 Section 的红色边界（PDF 矢量路径）、3 个消防栓与 12 个电源点的符号位置 |
| `hrdem-2016` | HRDEM 1 m DTM 与 DSM，LiDAR 项目 BC-Lower_Mainland_2016 | [STAC item](https://datacube.services.geo.ca/stac/api/collections/hrdem-lidar/items/BC-Lower_Mainland_2016-1m)（NRCan CanElevation，COG 窗口读取） | 2026-11-28 读取 | Open Government Licence – Canada 2.0 | EPSG:3979；高程 CGVD2013 | 文件标注 2016-09-12 | 地形（DTM）、屋面分区与缺失树高（nDSM = DSM − DTM） |
| `eccc-normals-1981-2010` | 气候常年值，VANCOUVER INT'L A（1108447） | [MSC GeoMet API](https://api.weather.gc.ca/collections/climate-normals/items?CLIMATE_IDENTIFIER=1108447) | 2026-11-28 | Open Government Licence – Canada | 站点：海拔 4.3 m，距场地 9.4 km | 1981–2010 | `climate`（区域背景，不是逐格数据） |

同时查阅但只作对照、未进入模型：[Blank Site Map](https://planning.ubc.ca/sites/default/files/2024-08/File_BlankSiteMap_MAIN.pdf)（比例尺 0–15–30 m，用于核对比例）、[Main Mall location library](https://planning.ubc.ca/about-us/film-outdoor-events-outdoor-signage/location-library/main-mall)、[Campus Maps](https://planning.ubc.ca/about-us/campus-maps)。

## 2. 未能使用的来源（数据缺口）

| 来源 | 状态 | 影响 | 以后怎么补 |
|---|---|---|---|
| **City of Vancouver LiDAR 2022**（瓦片 `481000_5457000`、`481000_5456000`；49 pts/m²，垂直精度 0.081 m @95%，CGVD28GVRD） | 读到了瓦片索引和元数据；下载主机 `webtransfer.vancouver.ca` 对自动请求返回 **HTTP 403（Cloudflare）**，没有绕过 | 地形与屋面/树冠高度使用的是 **2016** 年 LiDAR（HRDEM），不是 2022 年 | 由人在浏览器下载这两个 zip 放入 `private-inputs/main-mall/raw/lidar/`；本阶段未写 LAS 读取，需要补一段点云栅格化再重建 |
| 土壤（水分、pH、质地、有效土深、排水、压实） | 没有任何实测或调查资料 | 三个土壤图层全部 `unknown`，覆盖率 0 % | 现场取样或管理方资料，以 override 方式写入（见 LAYER_SPEC §6） |
| 树木根区、灌溉、地下管线 | 无资料 | 候选草坪只是掩膜，不代表可施工 | 管线/灌溉图、根系调查 |
| 耐寒区（plant hardiness zone） | 本阶段没有从来源抓取 | `climate.notProvided` 中列出 | NRCan Plant Hardiness 数据 |
| 喷泉池壁、台阶、座椅等小品的高度与位置 | GIS 中只有喷泉平面多边形 | 喷泉只画平面轮廓，不挤出；没有添加任何家具 | 现场测量或施工图 |

## 3. 处理流程（可重跑）

```
python3 -m venv .venv && .venv/bin/pip install numpy scipy shapely pyproj rasterio pymupdf matplotlib pillow
.venv/bin/python tools/main_mall/fetch_sources.py     # 下载 → private-inputs/main-mall/raw + fetch_log.json
.venv/bin/python tools/main_mall/fetch_climate.py     # data/main-mall/climate.json
.venv/bin/python tools/main_mall/build_site.py        # data/main-mall/site.json, terrain.bin, sun.bin, build_report.json（约 2.5 分钟）
.venv/bin/python tools/main_mall/diagnostics.py       # docs/main-mall/qa/gateA-*.png
```

1. **坐标**：全部来源转到 EPSG:26910（NAD83 / UTM 10N），再减去固定原点 E 481560、N 5457000，得到局部米制坐标（frame `UBC-MM-LOCAL-2026`，x 东、y 北、z 上）。原点经纬度 −123.2534605, 49.2654843。子午线收敛角 −0.19206°（格网北在真北以西 0.19°，日照计算已换算）；点比例因子 0.9996042（100 m 实地 = 99.96 m 格网，4 cm/100 m，未改正，记录在模型里）。`tools/main_mall/frame.py` 提供正反算，往返误差 < 1 mm（测试）。
2. **基准差**：UBC 以 “WGS84” 发布，HRDEM 是 NAD83(CSRS)；pyproj 对 EPSG:26910 不做基准平移（理论上可有约 1–1.5 m 差）。实测配准：2016 年前建成的建筑轮廓与 LiDAR nDSM > 4 m 的重叠面积在 −3…+3 m 整数平移中 **(0, 0) 最大**（206 148 m² / 轮廓 215 896 m²），因此没有施加平移；亚米级偏差未量化。
3. **Main Mall 轴线**：方向取六块中央草坪并集的最小外接矩形长边（格网方位 151.871°），原点取 Agricultural Road 中心线与它的交点。`u` 沿 Mall 指向 University Blvd，`v` 指向 Chemistry 一侧。
4. **官方 Section 边界**：从 PDF 第 2 页读出三条红色矢量边界，用相似变换配到 GIS 草坪（3 个控制量：首块草坪西端、末块草坪东端、草坪横向中心）。独立检核：Section 3|4 分界与草坪中八边形铺地中心相差 0.29 m；量得长度 54.8 / 76.9·66.1 / 16.8·28.0 m，宽 13.0 m（官方标注 55 / 79·66 / 17·28，13 m；79 m 与图上量得的 76.9 m 不一致，属于官方图自身标注与图形的差异）。边界精度约 1 m。**这是活动场地范围，不是种植边界。**
5. **地面覆盖**：软景、硬景多边形 `make_valid` → 裁到范围 → 坐标取到 1 mm。范围 39 360 m² 中：硬景 14 619、软景 14 123、建筑 10 282、未分类 437 m²；硬/软重叠 11 m²（来源自身）。
6. **候选草坪**：六块中央草坪（OBJECTID 2676, 2649, 2648, 2597, 2538, 2491）减去硬景、建筑、水景，再按 Section 的沿轴界线切开 → 7 块、1827.1 m²（S3 647.5 · S4 882.7 · S5 296.9）。草坪总面积 1871.2 m²，其中 43.8 m² 落在三个 Section 的沿轴范围之外（斜向步道处的尖角），未计入。
7. **建筑高度**：`BLDG_HEIGHT` 是“最高点”，直接挤出会夸大裙房。对 2016 年前建成、且 LiDAR 最大值与记录高度相符（0.6–1.3 倍）的建筑，在与 Mall 对齐的 1 m 网格上把 nDSM 分成屋面高度区（层差 ≥ 3.5 m、面积 ≥ 120 m²），每区取 60 分位高度。范围内 4 栋共 13 个屋面区（例如 Henry Angus：19.4 / 23.1 / 28.6 m，UBC 记录 31.27 m）。不满足条件的建筑（如在建的 Sauder Expansion，记录 51.7 m）整体使用 UBC 记录高度并注明。
8. **树木**：位置、树种、树高、冠幅、枝下高来自 UBC 记录。范围内 143 棵：树高实测 133、由 2016 LiDAR 估计 9、未知 1；冠幅实测 132，其余用 `0.25 × 树高` 的显示代理并标 `estimated`；落叶/常绿按属名查表（`estimated`）。根区一律 `unknown`。
9. **地形**：HRDEM DTM（裸地）从 EPSG:3979 双线性重采样到局部 1 m 网格（283 × 314），以毫米整数存储。重采样不提高精度。等高线 0.25 m（计曲线 1 m）由 σ = 2 m 高斯平滑后的副本生成，仅为图面可读；查询使用未平滑网格。范围内高程 84.69–92.06 m；沿 Mall 中线从 Agricultural Road 到 University Blvd 上升约 1.9 m。
10. **日照**：见 LAYER_SPEC §4.3。

## 4. 生成的资产

| 文件 | 字节 | 内容 |
|---|---|---|
| `data/main-mall/site.json` | 360 803 | 统一场地模型 |
| `data/main-mall/terrain.bin` | 177 724 | Int16 LE，毫米，283 × 314，行 0 = 南 |
| `data/main-mall/sun.bin` | 472 320 | Uint8，12 个平面（4 日 × 3 假设），240 × 164，单位 0.1 h，255 = 无数据 |
| `data/main-mall/climate.json` | — | 区域气候常年值 |
| `data/main-mall/build_report.json` | — | 构建时的面积、残差、统计 |

同一输入重复构建，`sun.bin` 的哈希保持不变（两次构建均为 `6fc1f0de7b1e9c65`）。

## 5. 没有提交到仓库的内容

`private-inputs/`（UBC 开放数据克隆、官方 PDF、HRDEM 裁片、探索脚本）、三张用户批准的视觉参考截图、课程 PDF《Generative Planting at Scale》、`.venv/`。`site.json` 中不含这些文件的名称或内容（测试 `test_no_private_material_in_the_published_data`）。

第三方代码：`vendor/three`（three.js r186，MIT，含 `LICENSE`）。Hairline（MIT）只阅读未复制代码，见 HAIRLINE_ADAPTATION.md。
