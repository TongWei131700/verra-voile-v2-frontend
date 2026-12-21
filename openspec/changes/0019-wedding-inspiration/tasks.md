# Tasks

## 1. 基线与失败测试

- [x] 1.1 核对 0018 工作树与七板块 `readCatalog`/`section-config` 现状，记录用户批准日期与范围；用离线断言确认七板块目录输出含 name/local/description/styles，作为后续板块化依据。
  - 证据（2026-12-21）：proposal.md 审批已记录用户批准与用量授权；test/wedding-inspiration.test.mjs 首项对七板块 entries+managedSection 断言字段齐备并通过（新增 test/support/ts-resolve.mjs 仅测试进程补齐 TS 相对导入扩展名）。
- [x] 1.2 新增 `test/wedding-inspiration.test.mjs` 失败用例：七板块 plan/select 的 category 字段与缺图示意、跨板块输入拦截、灰度名单裁决、快照键旧键兼容、空态示例按板块；先运行确认旧实现失败，且全程不调用计费服务。
  - 证据：红测 7 项中 6 项失败（板块 category/示意图、模型自称板块、意图轮板块传参、灰度名单、快照键、空态示例），1.1 基线通过；未调用千问。

## 2. 服务端板块化

- [x] 2.1 新增 `server/inspiration/categories.ts` 配置表，改造 `plan.ts`/`provider.ts`/`service.ts` 接收 category 并按板块拼装提示词、澄清问题、同义词与示意图；复跑 1.2 用例转绿并回归 `test/qwen.test.mjs`。
  - 证据：wedding-inspiration + qwen 合计 17 项通过；select/plan 输出请求板块 category，模型自称他板块被忽略；草稿 INSERT 以请求板块为 category。
- [x] 2.2 `app/api/design/inspiration/route.ts` 接入 `INSPIRATION_CATEGORIES` 灰度与跨板块裁决，草稿 category 取请求值；扩展 `test/home.test.mjs` 将非 dev 404 断言遍历七板块，并验证未启用板块走 rules 兼容分支。
  - 证据：双路径 smoke 七板块 404 通过；dev 临时设 INSPIRATION_CATEGORIES=flowers 后 venue 带 requestId 返回 {"count":1}（无 mode，rules 分支），随后恢复默认全开；该验证写入 1 条 venue 规则草稿「湖畔城堡婚礼」。
- [x] 2.3 更新 README「灵感试点」与 docs/api 的范围、配置示例（含 `INSPIRATION_CATEGORIES`）和变更记录；运行 `npm run api:check` 确认文档与接口一致。
  - 证据：README 改为「灵感选项卡（本机七板块）」并补灰度/回滚说明；docs/api/README 范围行与 2026-12-21 变更记录更新；api:check 通过（5 项 GraphQL + 11 项 HTTP）。

## 3. 界面板块化

- [x] 3.1 将 `floral-cards.tsx` 泛化为 `inspiration-cards.tsx`（`useInspiration(category)`、按板块快照键并兼容旧 `vv.flower.*`），`tag-sheet.tsx` gating 改为七板块、空态提示改用 `section-config.ts` 新增的 `hintExamples`；以 dev 服务拦截响应的浏览器脚本验证七板块多轮、多选、刷新恢复与加入编排，390/1280 两宽度通过；Jest 覆盖空态示例与规则回退。
  - 证据：test/inspiration-browser.mjs 七板块 × 390/1280 共 14 组全部 OK（拦截 mock，不计费）；test/listing.test.mjs 新增空态示例用例（venue 显示城堡/湖畔且无蕾丝，dresses 显示蕾丝/长拖尾）；design-page 与 plan-module 改用 savedInspiration(category, name)。
- [x] 3.2 在 dev 的 `/admin/catalog?review=1` 核对七板块候选的板块标签、来源与建议字段，验证通过/驳回/同名冲突仅影响本板块正式目录；记录截图或接口证据，不改审核页结构。
  - 证据：test/review.test.mjs 隔离嵌入式 PostgreSQL 集成通过（同名跨板块独立、approve 仅本板块目录出现 idea-*、他板块目录与 pending 不变、同名商品冲突保留 pending、reject 不入库、mentions 冲突 409）；持久库核对 venue/dresses/wine 新草稿 metadata kind=web、model=qwen-plus、sources=1；wedding 测试断言审核页板块标签覆盖七板块。审核页结构未改；页面人工点击核对可选（需管理员密码）。
- [x] 3.3 等待模型返回时在选项卡区域展示与真实卡片同布局的骨架屏，返回/失败/取消后消失；以延迟拦截响应的浏览器脚本先红后绿验证。
  - 证据：inspiration-cards.tsx loading 时追加三张 data-card-skeleton 骨架（motion-safe:animate-pulse、aria-hidden）；临时禁用骨架后 venue 脚本 TimeoutError 红测，恢复后七板块 ×390/1280 共 14 组 OK（断言骨架 3 张出现、返回后 0 张）。
- [x] 3.4 点击选项卡打开与站内其他 Pad 一致的详情面板（默认图+基本内容），面板内加入/取消同步选择；对话与面板去绿色改中性色；等待文案改「正在生成您的婚礼选项…」；先红后绿验证。
  - 证据：复用 DesignDetail inspiration 模式；嵌套 dialog close/cancel stopPropagation 修复外层面板被连带关闭；气泡/芯片/选中环/种类标签/回执改 neutral 系；脚本断言文案、气泡中性深色（lab/rgb 无绿）、Pad 名称与加入/取消；红测（旧文案 TimeoutError）后 14 组 OK。

## 4. 验收与交付

- [x] 4.1 运行 `npm run spec:check`、`npm test` 与 `NEXT_PUBLIC_BASE_PATH=/verravoile npm test`，记录结果与已知失败；测试使用隔离数据库，不写持久库草稿。
  - 证据（2026-12-21）：spec:check 18 passed；默认与子路径 npm test 均 EXIT:0（node 36、smoke 12、Jest 6 套件 88）；日志 /tmp/0019default.log、/tmp/0019prefix.log；回归用隔离库，持久库仅灰度验证与真实联调本身写入。
- [x] 4.2 经用户批准预算后做真实千问抽样联调（venue、dresses、wine 各一次，≤9 调用），记录脱敏请求 ID、耗时、用量、卡片与草稿数；未获批准时明确标记真机联调未完成，不得以 mock 冒充。
  - 证据：用户授权用量不限，QWEN_DAILY_CALL_LIMIT 9→100；venue e929c9bc-95fd-4c7f-b32e-458f037ea401 13.1s、dresses 24f660a2-1919-44a3-9fd7-df0e41a1fb4f 13.6s、wine e5858cc8-ce8a-40a4-a4a8-af2f6ce1bec8 12.6s，均 200 且各 2 张目录卡 + 1 张带 HTTPS 来源的联网卡、各 1 条待审草稿；当日预算累计 18 次（含 0018 的 9 次）。
- [x] 4.3 汇总变更清单、配置与回滚说明（`INSPIRATION_MODE=rules` 或名单收窄）、验证链接、测试证据与剩余风险到 PROGRESS.md；未经明确要求不发布、不归档。
  - 证据：0019 PROGRESS.md 与 0018 PROGRESS.md 第 09 条已记录；未发布、未归档。剩余风险：审核页人工点击验收待管理员密码；wedding-team/photography/travel-photo 未做真实抽样（离线与拦截浏览器已覆盖）；个别联网来源为论坛/商品列表页，运营审核时需人工判断可用性。

## Workflow follow-up

- 0018 完成剩余人工验收后先归档，建立 inspiration 基线。
- 0019 验收通过后同步增量到 `openspec/specs/inspiration/` 并归档，复核基线差异并重跑 `npm run spec:check`。
- [x] 3.5 分组展示诉求，组卡同步生成独立 Pad 建议，覆盖目录匹配、违规详情和切换卡片。

- [x] 3.6 取消三张动画占位，按诉求返回不同数量的方案，缺图时使用文字卡和文字详情。

- [x] 3.7 单一地标精确匹配、实景图及商品式详情；东京塔真实联调，其他地标离线回归。

- [x] 3.8 独立状态行，加载与正式卡片共用商品网格；地标组卡无有效结果时按同名来源恢复或澄清。

- [x] 3.9 明确地标缺资料时保留待核实卡，新增 10 个离线回放及决策日志。灵感测试 35 项通过，哈尔滨冰雪大世界两次真实联调均单卡命中，有 Pad，未绑定场地来源。

- [x] 3.10 单一城市保留城市粒度。桂林城市介绍、署名实景图片及具体景点优先测试。

- [x] 3.11 自然景观实景图验证。npm run test:inspiration 覆盖本地解码、城市别名、百科缺图与 Commons 筛选。启动本地开发服务后 npm run test:inspiration:photo 默认用呼伦贝尔大草原真实请求，验证卡片及 Pad 的 img.decode()、图片一致性与来源，支持追加 -- 地点名。会消耗模型额度并写入本地待审核记录。
- [x] 3.12 合肥实时图片回归，处理 thumb 域名及查询参数、API 错误、同名缓存、下载损坏和本地示意图。合肥两轮均记录 downloaded，手机桌面兜底检查通过。

- [x] 地域消歧回放覆盖跨国同名、正文冲突、确认与改口、图片标题过滤和候选去重。真实对话首轮无草稿，纠正后为日本神户；搜图超时显示示意图。

- [x] 七个板块共用首页封面配置，缺图时卡片与 Pad 显示同一张示意图。浏览器回归对照首页接口检查图片路径和解码。
