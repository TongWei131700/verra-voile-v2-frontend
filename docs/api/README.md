# 欧婚纪 2.0 前后端接口文档

[打开离线手册](index.html) · [GraphQL 契约](../../graphql/schema.graphql) · [前端操作集](../../graphql/operations/index.ts) · [发布管理器 OpenAPI 3.1](release.openapi.json)

在浏览器中打开 index.html 即可查阅和搜索。文件自包含，不需要登录或连接服务器。OpenAPI JSON 可导入接口工具。服务器地址采用相对前缀，导入后先设置本地测试环境。文档不包含有效令牌、密码或生产操作按钮。

## 范围与依据

| 服务 | 覆盖范围 | 依据 |
| --- | --- | --- |
| 主站 | 4 个 Query、1 个 Mutation、完整字段字典 | [HTTP 层](../../app/api/graphql/route.ts)、[执行层](../../server/execute.ts)、[目录](../../server/catalog.ts)、[草稿](../../server/design.ts) |
| 商品与风格 | GET 读取板块、POST 登录、退出与编辑 | [后台路由](../../app/api/admin/catalog/route.ts) |
| 全板块灵感选项卡 | POST 生成七板块灵感卡（按服务端配置开放，未配置 404；GET 探测 `{enabled,categories}`；`INSPIRATION_CATEGORIES` 灰度） | [路由](../../app/api/design/inspiration/route.ts)、[编排与校验](../../server/inspiration/plan.ts)、[板块配置](../../server/inspiration/categories.ts)、[千问适配](../../server/inspiration/provider.ts)、[持久化](../../server/inspiration/service.ts)，配置见 [README](../../README.md#灵感选项卡本机七板块) |
| 发布管理 | 7 个面板操作、4 个 Actions 操作及可选 OAuth 跳转说明 | 独立仓库 verra-release-manager 的 b641969，核对 release_manager.py、github_gate.py、console.js 和 production.py |

主站生产参照 622c4f2。发布管理的操作仅供运维客户端使用。OAuth 浏览器重定向未列入 JSON API。写操作示例仅演示格式，禁止把配置样例直接保存到生产。

## 维护与验收

1. 使用 Node 24。在 web-app 根目录完成 npm ci。
2. 修改 GraphQL 时同步 SDL、操作、build.mjs 内的样例和业务说明，执行 npm run graphql:generate。REST 路由、状态码和发布器版本在 rest.mjs 维护。
3. 运行 npm run api:generate，再运行 npm run api:check。后者使用本地模拟返回值执行每条 GraphQL 操作，检查根字段覆盖、操作合法性和三个生成物是否过期。该检查纳入 npm test。
4. 发布管理器位于另一仓库，版本改变时人工比对权限、路由和返回字段。手写说明与后端逻辑差异不能仅靠生成结果发现。运行相应服务的回归测试，在隔离环境检查登录、失败分支和兼容性。
5. 修改契约时在本页记录日期、受影响操作、兼容性与迁移步骤。不要直接编辑生成的 HTML 或 JSON。

## 变更记录

2026-12-15 · 1.0.0 首次收录三个服务。纠正首页无目标风格的导航注释，未改变接口行 为或字段类型。

2026-12-19 · 页面流程说明改为 `/listing?category=<板块>`，移除 `/styles` 与旧 `/listing` 页面描述；更新 `targetStyleSlug` 说明文字，未改变接口行为或字段类型。

2026-12-19 · 页面流程补充场地目的地分页接口 `GET /api/design/destinations` 说明，未改变 GraphQL 契约或字段类型。

2026-12-19 · 页面流程补充场地目的地接口的搜索、国家与场地类型筛选及 `facets` 筛选项说明，并记录场地列表固定顶栏、筛选抽屉与类型分组收起锚定交互；未改变 GraphQL 契约或字段类型。

2026-12-19 · 页面流程补充点击场地卡片打开沿用设计页浅色色调的详情抽屉、读取场地详情接口、底部按钮“开始设计”进入场地设计页；未改变 GraphQL 契约或字段类型。
2026-12-19 · 页面流程补充从场地详情点击“开始设计”进入设计页时自动将该具体场地带入设计框并持久保存；未改变 GraphQL 契约或字段类型。

2026-12-19 · 页面流程补充场地列表顶部横幅“您最想去哪办婚礼”打开与设计页同款灵感输入面板，首页不展示动图、以推荐目的地卡片横向飞入后合拢叠加成堆并最终上移的动画替代提示文案，堆叠下方展示提示文案“您最想去哪儿办梦中婚礼”，底部输入框占位文字同为“您最想去哪儿办梦中婚礼”，面板与推荐卡片一起展开收起，确认“加入编排”后将选中的灵感写入场地设计计划并进入设计框；未改变 GraphQL 契约或字段类型。

2026-12-19 · 页面流程补充场地灵感输入面板解析后的灵感以与设计页编排区一致的默认图片图文选项卡展示；未改变 GraphQL 契约或字段类型。

2026-12-19 · 页面流程补充场地灵感输入面板的提示文案在推荐卡片动画结束后再淡入出现；未改变 GraphQL 契约或字段类型。

2026-12-19 · 页面流程补充首页其余六个板块（婚礼团队、花艺、礼服、摄影、酒水、旅拍）列表页统一采用场地模式：通用深色列表、静态分组独立折叠与收起锚定、`GET /api/design/listing/<category>` 分页搜索与多分组组合筛选及 `facets` 接口、浅色筛选抽屉、详情抽屉“开始设计”带入对应板块设计框，以及板块专属灵感面板与推荐卡片；筛选抽屉面板采用浅色；未改变 GraphQL 契约或字段类型。

2026-12-19 · 页面流程按用户确认调整：筛选抽屉采用浅色面板，场地筛选仅保留场地类型（不展示或发送国家筛选，`GET /api/design/destinations` 仍兼容 `country` 参数与 `facets.countries`）；移除婚礼团队、花艺、摄影、旅拍的国家分类分组，六个板块目录接口 `facets` 不含国家分组且忽略未知 `country` 参数；未改变 GraphQL 契约或字段类型。

2026-12-21 · 增补本机花艺灵感试点接口 `POST /api/design/inspiration`（仅开发环境与本地数据库，支持 rules/mock/qwen 模式、每日预算与待审核草稿），未改变 GraphQL 契约与发布管理 OpenAPI。
2026-12-22 · 灵感接口门控改为按服务端配置开放（0020）：新增 `GET /api/design/inspiration` 可用性探测，生产注入配置后开放、未配置仍 404；前端选项卡按探测展示。

2026-12-21 · 灵感选项卡扩面至七个婚礼板块：新增 `INSPIRATION_CATEGORIES` 服务端灰度名单（留空全开），提示词、澄清问题、缺图示意与快照键按板块定制，跨板块诉求仅提示切换；响应新增 `category` 字段，草稿按请求板块入库；未改变 GraphQL 契约与发布管理 OpenAPI。
