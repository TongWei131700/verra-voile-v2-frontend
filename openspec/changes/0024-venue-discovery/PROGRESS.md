# 0024-venue-discovery 实施进度

## 01 · 2026-12-22 人工批准与开工（任务 1.1 ✓）

- 负责人以「请开始实现」指令批准开发，采用 proposal 建议默认值；审批日期、首期范围、预算、调度与执行环境已记录到 proposal.md「人工审核」节。
- 基线核实：工作树位于 daily/0.0.23，含 0022/0023 在途改动，不重置，直接在其上实施。
- 复用接口核实（详见任务 1.2 记录）：
  - 0022 审核：server/catalog-admin.ts reviewDraft/rejectDrafts，inspiration_drafts（category+normalized_name 主键、mentions、status、batch_id、suggested/approved_category）。
  - 0023 制卡：server/card-agent/{jobs,workflow,material}.ts，card_batches/card_budget，租约+advisory lock 230023 幂等提交，download 逐跳公网 IPv4 校验。
  - 0021 Mastra：server/inspiration/mastra.ts SingleCallModel/qwenBase/generateJson，createWorkflow/createStep 模式。
  - 测试基建：node --test --experimental-transform-types + test/support/ts-resolve.mjs 可直接 import server/*.ts；嵌入式 PostgreSQL 隔离库模式见 test/review.test.mjs。
- 遗留待办：任务 1.2 来源矩阵与接通核实。

## 02 · 2026-12-22 来源矩阵与接通核实（任务 1.2 ✓）

- evidence/source-matrix.md：0022/0023 复用契约表、6 站只读探测（民政部区划/文旅部公告/北京通报/浙江/四川文旅厅均 200；5A 查询为 SM4 加密动态接口，记待适配不绕过）、34 省级地区矩阵（授权/频率/接通/缺口）。
- 样本 fixtures：test/fixtures/discovery/{beijing-heat,mct-notice,mct-5a}.html。北京通报含前十名单式榜单与全市总量（不得分摊）；文旅部公告含 19 家 5A 省+市+景区名（含自治州/地区样例）。
- 下一步：任务 2.1 地域清单 TDD（迁移 013 + venue-regions.json + regions.ts）。

## 03 · 2026-12-22 地域清单与覆盖统计（任务 2.1 ✓）

- 新增 db/migrations/013_venue_discovery.sql（纯新增表：versions/regions/changes/sources/plans/tasks/runs/places/place_regions/external_ids/evidence/budget/pages 待补；inspiration_drafts 增 discovery_place/discovery_run 列）。发布注意：生产迁移门禁需人工执行 013 并 OWNER TO verra2_migration + GRANT verra2_app（见历史教训）。
- db/data/venue-regions.json：2024.1 版，34 省级地区、全部地级市与自治州/盟/地区驻地、省直管县域、港澳台本地层级、4 条行政变更映射（莱芜/日喀则/昌都/林芝）。
- server/discovery/regions.ts：简繁字符表+别名解析（全称优先省、简称优先城市）、版本化幂等导入、覆盖统计（驳回/删除/无证据/重复/冲突不计数，缺口保留，一级达标口径）。
- 验证：test/discovery-regions.test.mjs 先红（ERR_MODULE_NOT_FOUND）后绿 10/10，嵌入式隔离库。
- 下一步：任务 2.2 来源登记/限速/指纹/条件请求/异常隔离。

## 04 · 2026-12-22 来源采集边界（任务 2.2 ✓）

- server/discovery/sources.ts：登记校验（公开 HTTPS 白名单+路径前缀、间隔≥5s、用途枚举）、幂等登记保留运行状态、pageLinks 同站分页、contentFingerprint 正文指纹、ETag/Last-Modified 条件请求与 304、discovery_pages 指纹缓存、RateLimiter（单域名串行+间隔+全局并发 3，可注入 sleep/now）、robots 解析（Disallow/crawl-delay/拒绝访问隔离）、recordFailure 三次隔离/forbidden 立即停用、noteParseCount 骤降暂停。
- material.ts download 扩展：options{headers,conditional,text}，返回 status/headers；429 携 retryAfter、401/403→forbidden；既有调用方不受影响。
- 验证：test/discovery-sources.test.mjs 先红后绿 9/9（替身传输层，离线无外调）。
- 下一步：任务 2.3 适配器与样本（公示/正式/闭园/恢复/时段缺失/转载/动态拒绝）。

## 05 · 2026-12-22 来源适配器（任务 2.3 ✓）

- server/discovery/adapters.ts：announcement（省/市/景区三段正则，含自治州/地区/自治区；公示/拟定/正式/撤销阶段；文号日期）、heat（名单式前十+数值表格；显式时段/节假日推断；listId=机构+时段+名单哈希供转载去重；全市总量单列不分摊）、closure/reopening、listing（静态表格；SM4 动态接口记待适配）。
- 修复：redact 将日期误脱敏为[电话]→material.ts 抽出 plainPage（未脱敏正文），extractPage 包装脱敏保持 0023 行为；指纹改用未脱敏正文（新统计期可检出）；机构名懒惰匹配止于局/厅/部/委/司/院；「颐和园」含和名称不误拆。
- 样本：test/fixtures/discovery/ 新增 comment-notice/closure/reopening/heat-noperiod/heat-table/heat-reprint/list-static 7 份。
- 验证：adapters 9/9 + sources 9/9 绿；0023 review 回归后台运行中。
- 下一步：任务 3.1 计划/执行器/队列/租约/断点/暂停/重试/预算 TDD。

## 06 · 2026-12-22 调度与独立执行器（任务 3.1 ✓）

- server/discovery/scheduler.ts：北京时间计划（每日 03:00 热点/周一 04:00 目录/每月首日区划）、重启只补当日最近槽位、轮转优先级（无候选>久未更新>代码序+游标）、claimTask（FOR UPDATE SKIP LOCKED+租约+运行记录）、heartbeat/checkpoint/finishTask（租约校验）、pause/resume/cancel、reclaimExpired 保留断点、retryTask（指数退避最多两次/Retry-After/预算不足延至下一周期）、spendPage/spendModel（北京日界原子扣减、并发不超额、独立预算）。
- server/discovery/worker.ts：runWorker 独立循环（不依赖页面轮询，心跳失效即中止不写入）+ start() 进程入口（待 3.2 workflow 就绪后接线 local-postgres.mjs）。
- 修复：PG now() 微秒 vs JS Date 毫秒导致同毫秒创建任务被误判未来排期→claimTask 比较前双方 date_trunc('milliseconds')。
- 验证：test/discovery-scheduler.test.mjs 先红后绿 8/8，连跑两次稳定；0023 review 回归 12/12 EXIT:0（material 重构安全）。
- 下一步：任务 3.2 只读工具/结构化抽取/证据核验/别名合并与冲突复核。

## 07 · 2026-12-22 Mastra 工作流与地点身份（任务 3.2 ✓）

- server/discovery/places.ts：外部标识优先→地域+类型+名称/别名合并；仅同名/模糊/坐标接近不合并；跨区单实体多关联；省内歧义→conflict 人工核实；父子关系。
- server/discovery/workflow.ts：venue-discovery Mastra 工作流 collect→extract→verify→compose→summary；withReadTools 只读（登记来源+任务范围，拒任意 URL/写/审批）；verifyItems 逐字摘录+已采集链接核验；模型仅规则失配时辅助（动态/拒绝不请模型）；applyResult 公告/名录/客流/闭园恢复；仅标省不默认挂省会拦截制卡；转载 listId 去重；时段缺失仅观测；总量不分摊；闭园优先不提交新卡。
- 接线：scripts/discovery-worker.mjs + local-postgres.mjs persistent 分支随开发服务 spawn 独立 worker（计划默认关闭）。
- 修复：证据发布机构以页面为准（登记机构兑底）；noteParseCount 按页比较避免不同页面条目数误判骤降；测试注入快速限速器。
- 验证：test/discovery-workflow.test.mjs 先红后绿 9/9（1.4s）。
- 下一步：任务 3.3 热度窗口/涨幅/撤标/跨区域/重放一致性。

## 08 · 2026-12-22 热度判定（任务 3.3 ✓）

- server/discovery/heat.ts：classifyHeat（7/30/90 窗口以统计期结束日计、未来/缺期/总量/单点观测不标热、来源榜单入选、闭园优先、超窗撤标保留 lastValid、official 名录计基础公示不计、新发现不自动贴热）；growthOf（同机构/口径/单位/天数/日期类型两期正数，门槛 20%+1000 人次，前期为零/不同节日/样本改变不可比）；computeHotRanking（≥10 同类样本前 10% 展示样本量与方法）；nationalRanking（跨区口径不一致不排）；sortHot 确定比较器。
- 验证：test/discovery-heat.test.mjs 先红后绿 9/9（纯函数离线，重放一致）。
- 下一步：任务 3.4 复用 0023 制卡/0022 审核，独立来源/私有预览/图片依据/差异更新/原商品关联/幂等入库。

## 09 · 2026-12-22 制卡复用与幂等入库（任务 3.4 ✓）

- server/discovery/cards.ts：commitCandidates 事务+advisory lock 230023；写卡前检索正式商品/用户待审/手动制卡/已驳回；明确重复只补来源关联不改原话提及；异地同名城市限定显示名；实质变化→更新建议（before/after）不覆盖正式商品；仅热度变化不建卡；12 张上限；闭园/冲突拦截；ON CONFLICT DO NOTHING 幂等；discovery_place/discovery_run 独立来源标记 inputKind=discovery；私有占位 illustrative；syncApprovedPlaces 审核通过后关联原商品。
- worker.start 接线真实 executor（assistModel 按配置启用 + commitCandidates）。
- 验证：test/discovery-cards.test.mjs 先红后绿 9/9（含 0022 reviewDraft/rejectDrafts 复用回归）；workflow 9/9 复跑绿。
- 下一步：任务 4.1/4.2/4.3 管理界面（service.ts 视图/动作 + discovery route + venue-discovery.tsx 四视图 + 来源筛选）。

## 10 · 2026-12-22 管理界面与访问控制（任务 4.1/4.2 ✓，4.3 离线部分✓）

- server/discovery/service.ts：overview/coverage/hotView（窗口+地区筛选、classifyHeat+computeHotRanking+sortHot）/recentRuns/placeDetail（历次观测/别名/关联/审核/更新对照/子景点）/planPreview（不采集不调模型）/action（plan/run/pause/resume/cancel/retry/source/sync）；featureEnabled 生产关闭。
- app/api/admin/discovery/route.ts：GET 六视图 + POST 动作；dev+开关+管理员会话守卫，Origin 同源校验。
- UI：venue-discovery.tsx 四视图（中性黑灰配色，遵用户偏好）+筛选下钻+证据 dialog+空状态（未接入/陈旧/无数据/失败）+计划控制+配额；第四 Tab 集成 page/catalog-editor/inspiration-drafts；来源筛选增「自动采集」+运行批次；GET inspirations 增 discovery_run/discovery_place 列。
- 验证：test/discovery-admin.test.mjs 8/8；test/discovery-route.test.mjs 4/4（生产/开关 404、未登录/普通用户 401、跨站 403、同源 200）；ts-resolve 增 next/server 映射；npm run build EXIT:0（17 页）。
- 4.3 遗留：桌面/移动端浏览器验收需用户许可；双部署前缀待 5.4 npm test 验证。
- 下一步：任务 5.1 隔离库试跑、5.2 韧性实测、5.3 制卡审核查询删除回归、5.4 双路径 npm test + spec:check。
## 11 · 2026-12-22 发布检查点

- 用户要求先评估用户体验，风险可控时发布，并保留后续任务。候选包含 0022、0023 和 0024 已完成部分。发布前公网与 origin/main 均为 c34efca7dc312f02d4ea81cdb1f3d73967319400，数据库截至 010。
- 本次仅发布代码，不在生产启用采集、模型采集预算或新管理入口。生产容器只运行 Next.js，独立采集 worker 只随本地持久化开发服务启动。用户可感知首页预览图弱化，灵感选项卡共用预览组件。用户灵感写入依赖 011，切流前必须核实 011–013 已应用。
- 已验证 npm run spec:check 23/23。隔离数据库运行 test/discovery-*.test.mjs、test/review.test.mjs、test/mastra-service.test.mjs 共 103/103 通过。发布状态以此后实际版本核对为准，禁止据提交或构建成功标记已上线。
- 接续点为 4.3 桌面和移动端验收，然后执行 5.1–5.4。先在隔离库按预算跑北京、浙江、四川，核实真实来源与实际卡片数，补齐来源矩阵，再扩展全国。不得把 34 地区清单当作实采完成。保留闭园、失败重跑、成本、审核入库和清理验证。

## 12 · 2026-12-22 生产发布成功，下次从 4.3 继续

- 发布提交 [320eec0](https://github.com/TongWei131700/verra-voile-v2-frontend/commit/320eec02f9477d7a054d30befc5959d3278347f2)。[CI 113](https://github.com/TongWei131700/verra-voile-v2-frontend/actions/runs/51049814024) 的 test、test (/verravoile)、image-smoke 全绿。[Docker 发布 32](https://github.com/TongWei131700/verra-voile-v2-frontend/actions/runs/51050738961) 的 image 和 deploy 均成功。公网 deploy-version.json 已核对一致。
- 服务器本地留存迁移前 PostgreSQL 自定义格式备份，检查目录含 inspiration_drafts。011–013 由迁移角色单事务提交，锁等待限制 1 秒，应用角色 EXPLAIN 验证灵感写入权限，未写生产测试商品。新容器 3104 与回退版本 c34efca 的 3103 均健康。新镜像 ID sha256:3ddac7ba5860328c363c7fd6846f412e302386e8e3a31f2336344047b4b892e2。本次无需回滚。
- 公网新旧首页、设计、列表、订单、管理页、首页数据和灵感探测 HTTP 200，首页 JS/CSS 13/13 正常。灵感七板块启用、流式关闭，与发布前一致。切流后一次探测 2.47 秒，随后五次 0.132–0.149 秒，新容器日志初查无异常。以上为短时探测，未在生产提交真实用户请求、付费模型调用或订单。
- 智能制卡和场地发现管理接口均为 404，生产采集任务 0，原 3 条草稿仍在。未开放生产采集或后台制卡。发布代码不表示完成采集验收。
- 下一分支 daily/0.0.24。4.3 继续验证本地桌面与手机后台，5.1–5.3 继续隔离库试采、韧性和入库删除验证。5.4 已有本次双路径 CI 和发布证据，补充试采成本、后续改动回归及人工验收后再归档。0022、0023 保留原待办。
