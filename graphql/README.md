# GraphQL 维护说明

字段契约在 [schema.graphql](schema.graphql)，页面操作在 [operations](operations/index.ts)。改动后运行 `npm run graphql:generate` 更新类型。CI 校验查询、生成结果和相对基线提交的破坏性字段改动。整块下线等故意移除需先在 [removed.json](removed.json) 登记类型或字段及原因，门禁只豁免登记在册的移除，其余破坏仍拦截；登记条目在对应移除合入后保留一个发布周期再清理。

同源 POST 端点为 `/api/graphql`，带部署前缀时为 `/verravoile/api/graphql`。发送 JSON 的 `query`、可选 `variables` 和 `operationName`。例如 `{"query":"query DefaultStyle { listingStyles { defaultStyleSlug } }"}`。

公开目录可匿名读取。草稿查询和变更只使用服务端确定的匿名会话。写入需发送同源 Origin。生产必须配置公开站点的 `APP_ORIGIN`，并使用 HTTPS。错误码位于 `errors[].extensions.code`，输入、权限、速率和服务故障分别处理。

## PostgreSQL

首次启动使用专用迁移账号运行 `npm run db:migrate`，再运行 `npm run db:import`。两个命令都从环境读取 `DATABASE_URL`。导入文件默认是审核过的 [场地目录快照](../db/data/venue-catalog.json)，也可以给导入命令指定同格式的文件。场地保留官网 ID 对应的 slug，快照保留页面使用的首图。更新导入文件后重复运行可更新既有记录。只在服务器运行时注入运行账号的连接字符串，对目录授予读权限，对草稿表授予所需读写权限。

匿名会话在 30 天后失效。生产数据保留维护需要定期清理 `design_sessions` 中已过期的记录，外键会级联删除对应草稿。数据库主版本、生产角色权限、备份恢复和回切在上线环境验收。

本地可用 `npm test`、`NEXT_PUBLIC_BASE_PATH=/verravoile npm test`，测试脚本自动创建并清理隔离的 PostgreSQL 实例。Linux 测试环境先安装 Chromium，例如 `npx playwright-core install --with-deps chromium`。从已构建的版本运行 `NEXT_PUBLIC_BASE_PATH=/verravoile npm run preview:db` 可在 3045 端口预览，关闭预览会清理其临时数据库。
