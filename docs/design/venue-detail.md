# Design 场地详情与数据库接入方案

## 首版运行
在项目目录运行 `npm run dev:db`，本机开发数据保存在 `~/Library/Application Support/VerraVoile/local-pg`。已有独立数据库先配置 DATABASE_URL，执行 `node db/migrate.mjs` 和 `npm run db:import:chapels`。同一来源的变更记录进入 venue_import_records，需人工审核后更新公开表。用户方案仍只保存在浏览器。

首版使用 venues、countries、venue_design_profiles 和 venue_facts，通过 GET /api/design/chapels 与 GET /api/design/chapels/{slug} 读取，未改变 OTA 的 GraphQL 接口。当前 profiles 仅用于教堂。缓存全量简卡后在服务端筛选分页。下文为原始规划，多风格映射、空间和标签拆表留待后续。

## 规划
首批范围为教堂入口现有的 18 处候选场地。来源为 [目的地目录](https://europewedding.cn/destinations) 与各场地公开详情。配套的 [核对样本](./chapels-review.json) 是待审核的元数据，未下载整套图集，也未写入业务库。

## 体验与内容

主选项、全部主选项、已选场地共用同一个详情面板。点击卡片先用列表封面与名称打开，再按 slug 加载详情。拖入编排无需等待详情。面板建议占 85dvh，头图可左右滑动，有页码和关闭按钮。标题下依次显示国家和城市、场地特色、参考起步价、场地容量、简介与分组设施，地址和地图入口置于末尾。固定底栏沿用黑色「加入」与浅灰「取消」。关闭返回原列表位置，保留筛选和排序。仅在数据存在时显示对应模块。

[施皮茨城堡](https://europewedding.cn/destinations/schloss-spiez) 原型

- 施皮茨城堡 / Schloss Spiez，瑞士 · 施皮茨。主图和相册合计 9 个不同的场地图片地址。
- 来源参考价 €8,000 起。原页未说明是场租、人均还是套餐，不进入总价计算。整处场地最多 150 人来自结构化字段，教堂座位数未提供。
- 仪式空间可展示城堡教堂、公园。接待空间可展示花园大厅、露台。服务、交通分别成组。详情页标记资料来源与最近核对日期，未核实的预订条件不作承诺。
- 加载失败保留名称、封面及重试入口。切换场地取消前一次请求，杜绝旧响应覆盖。已下架时保留历史选择的移除操作，禁止新增。

## 存储设计

沿用 PostgreSQL。一个场地使用一个 venues.id，对外 URL 用稳定的 slug。教堂、城堡是多对多风格。一个城堡里的小教堂作为空间记录，避免复制场地。风格入口下的说明和推荐位可独立维护。

| 对象 | 数据与约束 |
| --- | --- |
| 已有 venues、countries | 中文名、原名、国家、发布状态。导入前核对同名异 slug 记录，禁止按中文名自动合并 |
| 已有 venue_styles、venue_style_memberships | 补 chapel，按 position、venue_id 稳定排序。新增入口前检查现有 listingStyles 和默认风格，避免意外改变原目录 |
| 已有 venue_photos、venue_ota_media | 前者供应列表缩略图，后者为详情封面、竖图及画廊。共享同一资源地址，记录尺寸、顺序、替代文本。不把二进制图片写入 PostgreSQL |
| 已有 venue_ota_details | 城市、地区、简介、分组特色、地址、地图、官网及来源。保留旧接口约束，完整度不足时先暂存，禁止伪造地址或竖图 |
| 新增 venue_facts | venue_id 主键兼外键，capacity_raw、venue_capacity_max、price_from numeric(12,2)、currency char(3)、price_unit、verified_at。金额非负，人数为正，未知字段允许空，金额与币种同时有值或同时为空 |
| 新增 venue_spaces | id、venue_id、space_key、name、kind、seated_capacity、notes。唯一键 (venue_id,space_key)，独立存教堂、露台等空间人数 |
| 新增 venue_tags、venue_tag_links | 标签表含唯一 slug、维度和名称，关联表主键 (venue_id,tag_id)，反向索引 (tag_id,venue_id)。筛选按 slug，避免改名影响查询 |
| 新增 venue_import_records | source_url、source_slug、venue_id、content_hash、fetched_at、review_state、候选字段 JSONB、错误明细。唯一键 (source_url,content_hash)，仅内部可读 |

为新增公开表注册现有 bump_catalog_revision 更新触发器。暂存和用户选择不应触发公共缓存更新。价格、人数与特色需要按字段做来源核对。保留人工编辑字段，冲突进入审核。

## 导入与读取

1. 优先由源站数据接口或授权导出提供数据，其次按公开详情页解析。先核对本地 18 条样本，检查图片链接、价格口径、同名冲突。例外样本拉马西亚庄园标注 €50 起，在计价方式明确前不与其他场地做价格排序。
2. 单场地事务写入主表、风格、设施、媒体、事实及标签。复用 db/import-ota.mjs 校验逻辑，拆出可传事务连接的写入函数。当前导入会重建媒体，发布前要验证完整性，避免空相册覆盖已有数据。相同内容跳过，单条异常保留上次已发布版本。源站缺失只标记待复核。
3. 首页四条推荐和 GET /api/design/chapels 共用数据库查询，保留 6 条分页和虚拟滚动。国家和特色分别使用 OR，维度间 AND，标签用 EXISTS 避免重复。查询和总数应用同一组过滤条件，排序白名单加唯一键兜底。列表不携带图集与长文。
4. 详情复用 GraphQL otaVenue(slug) 并增加可空 facts、spaces 字段，更新 schema、操作与生成类型。复用 server/ota.ts 的已发布检查和缓存。缓存键区分详情与列表，个人已选状态不进公共缓存。图库首屏只加载封面和相邻图。
5. 场地内容与用户方案分开迁移。先用 slug 兼容当前 localStorage，批量解析已选项目，保留排序与多选。若后续需要跨设备，另建 design_plans 与 design_plan_items，按归属校验。现有 design_drafts 是按场地保存的备注，不能代表整份多选编排。不要默认上传本地视频。

## 上线与验收

先在持久化开发库导入施皮茨城堡并跑两次验证幂等。当前 preview 脚本会删除临时库，不能作为正式存储。再核对其余 17 条，按审核状态发布。切换前保留 JSON 读取开关，回退只切读路径，不删除数据。迁移使用独立数据库角色，运行账号只授予必要权限。

验收覆盖目录和详情同源、同场地多风格、图集去重、未知价格单位、空字段、下架处理、请求竞态、重复导入、数据库重启后恢复、用户旧选择保留及分页无遗漏。仅当授权、图片可用性与源数据核对完成后，才将对应记录发布到正式环境。
