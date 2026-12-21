# Proposal

## Why

0.0.19 已上线七板块灵感管线，但按 0018/0019 试点约束，灵感接口与选项卡仅在开发环境开放，生产返回 404、前端不显示。用户本机试用后确认预算充足，明确要求把 AI 灵感直接放开到生产。

## What Changes

- 灵感服务门控从「仅开发环境」改为「按服务端配置开放」：配置了数据库写入连接与编排模式（qwen 模式还需有效千问密钥与固定地域端点）即开放；未配置的环境（含 CI 冒烟构建）保持 404，不读库、不调模型。本变更取代 0018/0019 的 dev-only 约束，0019 增量中「非开发环境关闭」场景同步改写为「未配置环境关闭」。
- 新增 `GET /api/design/inspiration` 公开可用性探测，返回 `{enabled, categories}`，不含任何密钥信息；前端选项卡改为挂载时探测，按服务端可用性展示，替代前端硬编码的 `NODE_ENV` 判断。
- 生产运行配置注入（服务器环境变量，不入版本库）：`INSPIRATION_MODE=qwen`、千问模型/端点/联网开关、`DASHSCOPE_API_KEY`、`ADMIN_DATABASE_URL`（复用运行账号连接）、`LOCAL_ADMIN_HASH`（审核页登录）、每日预算 `QWEN_DAILY_CALL_LIMIT=500`（可后续调整）。
- 数据库授权补齐：运行账号 `verra2_app` 增加 `catalog_edits` 的 INSERT/UPDATE（后台保存与审核回写所需），灵感三表权限已在 0.0.19 热修中授予。
- 照片缓存生产可用：镜像内创建 node 属主的 `.inspiration-photos` 目录；服务器 compose 模板挂命名卷持久化，跨发布保留缓存，减少重复搜图计费。
- 成本与安全护栏不变：每日预算计数、会话限流、25 秒取消、脱敏、固定地域端点、拒绝专属 Key、密钥仅服务端、人工审核入库。
- 首版不做：自动上架、图片生成模型、跨板块合并编排、按用户配额、管理后台生产化以外的新页面。

## Impact

- 受影响规格：inspiration（新增生产门控、可用性探测、运行配置需求；对齐 0019 的关闭场景）
- 受影响代码：`app/api/design/inspiration/route.ts`、`server/inspiration/categories.ts`（门控纯函数）、`app/design/components/tag-sheet.tsx`、`app/design/submit-inspiration.ts`、`Dockerfile`、测试与文档
- 受影响运维：服务器 `/etc/verravoile-2/docker-runtime.env`、compose 模板（备份后修改）、`verra2_app` 授权
- 归档顺序：0018 → 0019 → 0020；0018 人工验收项不阻塞本变更（用户已确认放开）
