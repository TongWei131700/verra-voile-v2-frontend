# 欧婚纪 2.0 前后端接口文档

[打开离线手册](index.html) · [GraphQL 契约](../../graphql/schema.graphql) · [前端操作集](../../graphql/operations/index.ts) · [OTA OpenAPI 3.1](ota-admin.openapi.json) · [发布管理器 OpenAPI 3.1](release.openapi.json)

在浏览器中打开 index.html 即可查阅和搜索。文件自包含，不需要登录或连接服务器。OpenAPI JSON 可导入接口工具。服务器地址采用相对前缀，导入后先设置本地测试环境。文档不包含有效令牌、密码或生产操作按钮。

## 范围与依据

| 服务 | 覆盖范围 | 依据 |
| --- | --- | --- |
| 主站 | 7 个 Query、1 个 Mutation、完整字段字典 | [HTTP 层](../../app/api/graphql/route.ts)、[执行层](../../server/execute.ts)、[目录](../../server/catalog.ts)、[草稿](../../server/design.ts) |
| OTA 管理 | GET 清单与详情、POST 登录、退出与保存 | [开发分支路由](../../app/api/admin/ota/route.ts)、[字段](../../utils/ota-admin-fields.ts)、[校验与事务](../../server/ota-admin.ts) |
| 发布管理 | 7 个面板操作、4 个 Actions 操作及可选 OAuth 跳转说明 | 独立仓库 verra-release-manager 的 b641969，核对 release_manager.py、github_gate.py、console.js 和 production.py |

主站生产参照 622c4f2。OTA 管理接口仅描述开发分支，发布管理的操作仅供运维客户端使用。OAuth 浏览器重定向未列入 JSON API。写操作示例仅演示格式，禁止把配置样例直接保存到生产。

## 维护与验收

1. 使用 Node 24。在 web-app 根目录完成 npm ci。
2. 修改 GraphQL 时同步 SDL、操作、build.mjs 内的样例和业务说明，执行 npm run graphql:generate。修改 OTA 字段时同步表单与校验。REST 路由、状态码和发布器版本在 rest.mjs 维护。
3. 运行 npm run api:generate，再运行 npm run api:check。后者使用本地模拟返回值执行每条 GraphQL 操作，检查根字段覆盖、操作合法性和三个生成物是否过期。该检查纳入 npm test。
4. 发布管理器位于另一仓库，版本改变时人工比对权限、路由和返回字段。手写说明与后端逻辑差异不能仅靠生成结果发现。运行相应服务的回归测试，在隔离环境检查登录、失败分支和兼容性。
5. 修改契约时在本页记录日期、受影响操作、兼容性与迁移步骤。不要直接编辑生成的 HTML 或 JSON。

## 变更记录

2026-12-15 · 1.0.0 首次收录三个服务。纠正首页无目标风格的导航注释，未改变接口行为或字段类型。
