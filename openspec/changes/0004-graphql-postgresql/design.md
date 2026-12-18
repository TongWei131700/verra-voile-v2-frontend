## Context

目录和草稿已经通过本地验证，预发恢复演练尚无验收记录。

## Goals / Non-Goals

已实现的数据契约记入 catalog 基线，保留预发恢复和回切验收。 迁移沿用原范围，未完成事项见 tasks.md。

## Decisions

# 0004 · GraphQL 数据契约与 PostgreSQL 迁移

**状态** 已实现并通过本地验证，待预发验收
**更新日期** 2026-12-09

## 1. 目标和范围

欧婚纪 2.0 的首页和 `/listing` 统一通过 GraphQL 读取业务数据，PostgreSQL 保存目录和设计草稿。首期移除 `app/home/mock/venue-styles.ts` 和 `app/listing/mock/products.ts` 的运行时依赖，迁移完成后删除这两个生产模拟数据文件。测试数据只进入独立的测试数据库。

| 现有功能 | 拟迁移内容 |
| --- | --- |
| 首页的两个场地首屏 | 风格卡片名称、中英文文案、图片、展示顺序和跳转配置。两屏共享同一套卡片数据。 |
| Listing 和风格切换面板 | 风格标题、完整及收起简介、主视觉、风格图标标识、场地名称与首图、国家筛选项、计数、排序与分页。默认城堡。 |
| 卡片的「设计」入口 | 正式场地 ID 和设计草稿读取、保存。界面仍保留原来的按钮、交互和布局。 |
| 公共 UI | 品牌标识、导航文案、AI 动效、样式以及加载和错误提示继续由前端维护。图片文件由现有静态资源或站点图库提供，API 返回其引用。 |

本期覆盖 2.0 应用。旧站及其数据库维持现有服务边界。AI 按钮的视觉和现有提示属于界面范围，真实 AI 能力另行立项。场地后台编辑器、账号系统和数据自动同步也单独评审。

### 同批修复：首页锚点滚动

点击首屏「探索更多婚礼场地」时，页面平滑滚动到第二屏 `#venue-preview`，结束后第二屏顶边与视口顶边对齐。第二屏的「返回首页顶部」使用相同的滚动规则。保留手势整屏吸附、原生锚点和键盘操作。启用系统「减少动态效果」时直接定位目标。

用例评审需覆盖点击和键盘触发、滚动过程、最终对齐、双向手势吸附和减少动态效果。此项与本 SPEC 一起进入后续用例评审，通过后实施。

## 2. 架构和字段放置

采用标准 GraphQL SDL、Query 和 Mutation。Next.js App Router 的 `app/api/graphql/route.ts` 提供同源端点，分别通过 `/api/graphql` 和 `/verravoile/api/graphql` 对外可用。Route Handler 负责 HTTP、会话和请求限制，`server/catalog/`、`server/design/` 负责业务规则，`server/db/` 负责 PostgreSQL 连接和查询。首屏服务端渲染执行同一套 GraphQL 操作和解析器，浏览器交互请求 HTTP 端点，两端使用同一契约。站点构建无需连接生产数据库。

| 建议位置 | 保存内容 |
| --- | --- |
| `graphql/schema.graphql` | **唯一字段契约**。记录字段、类型、必填性、枚举、参数、查询和变更。业务字段的含义、单位、来源、排序规则放在 SDL 描述中。 |
| `graphql/operations/` | 页面使用的命名 Query、Mutation 和 fragment。CI 对照 SDL 校验并生成 TypeScript 类型。 |
| `graphql/README.md` | 端点、认证、错误约定、操作示例、字段变更流程和兼容性规则。字段定义引用 SDL，避免维护两份字段表。 |
| `db/migrations/` | 版本化 PostgreSQL 迁移。数据库内部字段与 GraphQL 公共字段通过 resolver 映射，可以分别演进。 |
| `test/fixtures/` | 仅用于自动化测试的数据。真实目录通过独立导入流程写入 PostgreSQL。 |

新增字段先更新 SDL 和对应测试，现有字段需要改变含义、改名或删除时，先提供兼容字段并用 `@deprecated` 记录替代方式。CI 检查破坏性更改、操作合法性和生成类型是否与契约一致。[GraphQL 规范](https://spec.graphql.org/)

## 3. 首期 API 字段草案

| 类型 | 字段 | 规则 |
| --- | --- | --- |
| `HomeStyleCard` | `id: ID!`、`title: String!`、`englishTitle: String!`、`image: ImageAsset!`、`position: Int!`、`targetStyleSlug: String` | `position` 从 1 开始，支持现有 01、02、03。目标为空时进入默认列表。 |
| `VenueStyle` | `id: ID!`、`slug: String!`、`name: String!`、`description: String!`、`compactDescription: String!`、`summary: String!`、`iconKey: String!`、`heroImage: ImageAsset!`、`countries: [Country!]!` | `slug` 是稳定标识。收起简介使用独立字段。前端按已知 `iconKey` 渲染图标。风格顺序由目录返回。 |
| `Venue` | `id: ID!`、`slug: String!`、`name: String!`、`originalName: String`、`country: Country!`、`coverImage: ImageAsset!` | `name` 优先使用正式中文名称，缺少中文时使用原名。公开列表字段保留场地身份、名称和图片等页面所需内容。 |
| `Country` | `code: String!`、`name: String!` | `code` 使用两位大写国家代码，筛选按代码，界面显示中文名。 |
| `ImageAsset` | `url: String!`、`alt: String!` | `url` 为经校验且可直接加载的 HTTPS 地址，或含部署前缀的站内路径。装饰图的 `alt` 为空字符串。场地封面沿用详情首图规则。 |
| `VenueConnection` | `nodes: [Venue!]!`、`totalCount: Int!`、`pageInfo: PageInfo!` | 总数按当前风格、国家和搜索词计算，分页前统计。无匹配时返回空数组和 0。 |
| `PageInfo` | `hasNextPage: Boolean!`、`endCursor: String` | Cursor 为不透明字符串，与此次搜索、筛选和排序绑定。 |
| `DesignDraft` | `venueId: ID!`、`notes: String!`、`updatedAt: DateTime!` | 时间以 UTC ISO 8601 输出，草稿按会话和场地隔离。 |

拟提供的操作：

- `HomePage` 查询 `homeStyleCards`。
- `ListingStyles` 查询 `listingStyles { defaultStyleSlug styles }`。首期默认风格为 `castle`。
- `ListingVenues` 查询 `listingVenues(input)`。输入为 `styleSlug`、可选 `countryCode`、可选 `search`、`sort`、`first` 和可选 `after`。国家选项按风格取全部可用国家，切换风格时重置国家和搜索条件。
- `VenueDesignDraft` 查询 `designDraft(venueId: ID!): DesignDraft`，首次访问无草稿时返回 `null`。拟由 `saveDesignDraft(input)` 更新当前会话的草稿，输入含 `venueId` 和 `notes`，保存成功才关闭面板。

`sort` 枚举为 `FEATURED`、`NAME_ASC`、`NAME_DESC`。默认按风格内策展顺序，同名或同排序值以稳定 ID 作第二排序键。中文名称排序规则在数据库和测试环境保持一致。搜索范围为正式名称、原名与国家名，忽略大小写和首尾空白。首屏默认 8 张，`first` 接受 1–50，后续有数据才提供加载更多。错误使用稳定的 `extensions.code`，区分输入错误、场地不存在、未获授权和服务暂不可用。页面分别处理空结果、加载失败和重试，避免把异常当作空目录。

## 4. PostgreSQL 模型和导入

| 拟建表 | 主要约束 |
| --- | --- |
| `venue_styles` | 稳定主键、唯一 `slug`、必填名称和描述、显示顺序与发布状态。唯一的公开默认风格由迁移及数据库约束守护。 |
| `home_style_cards` | 唯一展示位和顺序，目标风格外键可空。首页展示配置独立于 listing 策展分类。 |
| `countries`、`venues` | 国家代码唯一；场地以现有站点 `slug` 导入并保持唯一，国家使用外键。 |
| `venue_photos` | 每个场地的图片顺序唯一。取官方详情图库第一张，详情没有图库时使用官网封面。 |
| `venue_style_memberships` | 场地和风格多对多，同一场地可同时属于多个风格。组合唯一，风格内顺序稳定。 |
| `design_sessions`、`design_drafts` | 会话存到 PostgreSQL，数据库只存会话令牌摘要。草稿按会话和场地联合唯一，以事务执行 upsert。 |

初始导入用官网「目的地」正式记录的名称、国家、详情图库及封面，以 `slug` 重复执行时更新既有记录。现有页面已验收的展示位、风格文案与策展归类可以作为一次性正式内容导入。保留城堡、森林、海岸各 8 条的现有首批选择，运营以后可调整。导入前校验来源字段、首图、外键及数量，事务失败时保留上次成功版本。网页请求期只查询 PostgreSQL。[目的地数据来源](https://www.europewedding.cn/destinations)

使用主键、唯一约束和外键防重复与孤儿数据。部署环境之间独立建库，2.0 使用独立数据库与低权限运行账号，迁移账号单独管理。待上线环境核验后固定 PostgreSQL 主版本，开发、CI 和生产保持一致。凭据通过运行环境注入，部署前验证备份和恢复，连接只走本机或私网。数据库变更优先采用可向后兼容的迁移，发布失败时回切应用并保留已写入的数据。[PostgreSQL 约束](https://www.postgresql.org/docs/current/ddl-constraints.html)

## 5. 权限、性能和故障行为

- 公开查询只返回发布状态的风格和场地。采用参数化 SQL，限制请求体、查询复杂度、分页和提交频率，错误响应省略内部堆栈和连接信息。
- 草稿建议按匿名会话保存，使用随机不透明令牌的 HttpOnly、SameSite Cookie，生产使用 Secure，Mutation 校验同源。服务端从会话确定归属，前端只提交场地 ID 和正文。建议保留 30 天，正文上限 2,000 字符。用户清除 Cookie 后无法恢复此前匿名草稿。
- 目录查询允许短期缓存并在导入后失效，草稿响应使用私有、不可缓存策略。接口不可用时展示可重试状态。快速切换筛选和风格时，以最后一次请求的结果为准。
- CI 使用独立 PostgreSQL 执行迁移和测试。根路径及 `/verravoile` 都覆盖 GraphQL、图片资源和直接访问。生产切换继续按 2.0 的部署流程执行。

## 6. 首期采用的方案

| 决策项 | 首期口径 |
| --- | --- |
| GraphQL 的形态 | 采用标准 GraphQL，字段以 `graphql/schema.graphql` 为唯一契约。 |
| 首页风格与列表的关系 | 首页保留草原、教堂、城堡，listing 保留城堡、森林、海岸。首页城堡直达城堡；草原、教堂沿用现有行为进入默认列表。若希望首页按卡片进入对应分类，先确认要补充的草原、教堂目录。 |
| 正式数据维护方式 | 首期经一次性导入建立 2.0 目录，后续通过明确的导入流程维护。定期同步和后台编辑器单独立项。 |
| 设计草稿 | 建议本期实现匿名私有草稿，30 天有效。账户归属与跨设备同步留到账号方案。 |
| PostgreSQL 部署落点 | 建议使用 2.0 专用数据库和账号，生产实例落点与主版本在基础设施验收前确认。 |

## 7. 审核与交付顺序

1. **方案评审**。确认本 SPEC 的范围、字段、数据来源和待确认项。
2. **用例评审**。方案通过后编写可执行的 Jest 用例，记录当前版本的预期失败，并评审测试矩阵。覆盖契约、真实 PostgreSQL 读写、导入幂等、权限隔离、两种路径和 UI 交互。
3. **TDD 开发**。用例通过评审后，从已记录的失败基线开始实现 GraphQL、数据库迁移和页面切换，再重新执行测试。
4. **验收与上线**。测试通过后做导入演练、线上验收和回滚演练，记录实际命令、结果和版本。

方案验收目标是首页与列表读取真实目录，默认城堡与正式名称及首图可检查，排序筛选和草稿权限可验证，发布失败可回切。

2026-12-09，方案和 [测试用例](../../../SPEC/0004-graphql-postgresql-test-plan.md) 已通过评审，可以进入 TDD 开发。

2026-12-09，本地根路径和 `/verravoile` 各通过 20 项测试。场地目录和草稿使用真实的隔离 PostgreSQL，已验证重跑迁移、重复导入、失败回滚和跨站写入拦截。生产于同日从 main 的 `6f90bf69b28a` 发布，部署和管理均通过直连 SSH。本地、CI 及生产使用 PostgreSQL 16，生产实例只监听本机。候选版本在回环端口用独立运行账号通过目录、会话隔离与草稿写入验证，全量备份成功恢复到临时数据库并核对 23 个场地。启用每日数据库备份及到期草稿清理，备份保存在生产主机。上线后验收 2.0 首页、场地列表、GraphQL 与旧站首页、目的地页。上一版本仍可通过回切 2.0 的 current 链接和重启服务恢复，保留 PostgreSQL 数据。

## Risks / Trade-offs

涉及预发备份和应用回切，生产环境不参与演练。实施和回退时按原始记录核对数据兼容性与双路径行为。
