# Design

## Context

0018/0019 已在本地验证七板块千问管线；生产容器（node:24-slim，user 1000，cap_drop ALL，host 网络）运行环境仅有 `DATABASE_URL` 与 `APP_ORIGIN`。前端 `tag-sheet.tsx` 与 `submit-inspiration.ts` 均硬编码 `NODE_ENV === 'development'`。照片缓存写 `process.cwd()/.inspiration-photos`，容器内默认不可写且随发布丢失。

## Decisions

1. **门控改为配置驱动**：在 `server/inspiration/categories.ts` 新增纯函数 `inspirationAvailable(env)`：`ADMIN_DATABASE_URL` 非空且 `INSPIRATION_MODE ∈ {rules, mock, qwen}`；qwen 模式额外要求 `DASHSCOPE_API_KEY` 有效（非 `sk-sp-` 前缀）且 `QWEN_BASE_URL` 为固定地域端点。POST 未开放返回 404；开发环境配置齐全行为不变；CI 冒烟无配置仍 404（既有断言保留，语义改为「未配置关闭」）。
2. **可用性探测用 GET**：`GET /api/design/inspiration` 返回 `{enabled, categories}`（enabledCategories 灰度名单），200 公开、无密钥、无副作用。前端挂载时经 `publicAsset` 探测一次，`inspired = enabled && categories.includes(category)`；探测失败按关闭处理。不引入构建期公共开关，避免前后端两道配置漂移。
3. **rules 回执分支泛化**：`submit-inspiration.ts` 与 tag-sheet 的回执分支去掉 NODE_ENV 判断，改为依赖服务端可用性（未开放时 POST 404，前端静默降级本地拆词，与现状一致）。
4. **生产密钥注入**：从本地 `.env.development.local` 掩码传输 `DASHSCOPE_API_KEY`、`QWEN_BASE_URL`、`LOCAL_ADMIN_HASH` 等到服务器 `/etc/verravoile-2/docker-runtime.env`（追加，不打印明文）；`ADMIN_DATABASE_URL` 取服务器 `DATABASE_URL` 同值（运行账号 `verra2_app`）。预算 `QWEN_DAILY_CALL_LIMIT=500`/日（用户预算充足，仍留护栏，可热调）。
5. **授权最小增量**：`GRANT INSERT, UPDATE ON catalog_edits TO verra2_app`（后台保存/审核回写）；灵感三表权限已具备。表所有权沿用 0.0.19 热修后的 `verra2_migration`。
6. **照片缓存**：Dockerfile runtime 阶段 `mkdir -p .inspiration-photos && chown node:node`；服务器 compose 模板（备份 `production-compose.yml.bak-20261222-photos`）追加命名卷 `verra-inspiration-photos:/app/.inspiration-photos`，卷初始化继承镜像目录属主。缓存丢失仅降级为示意图，不阻断组卡。
7. **规格对齐**：0019 增量「非开发环境关闭」场景外科手术式改写为「未配置环境关闭」，避免在途规格冲突；0020 以 ADDED 表达生产门控/探测/运行配置，归档顺序 0018→0019→0020。

## Risks / Trade-offs

- 生产真实调用计费：500/日护栏 + 会话限流 + 30 分钟请求清理沿用；密钥仅服务端环境变量，不进客户端包与版本库。
- compose 模板与 docker_health 一样属服务器侧补丁，不在版本库；发布服务升级时需保留（已记入 PROGRESS 与记忆）。
- GET 探测暴露灰度名单属公开信息，无安全风险；探测失败前端按关闭降级。
- 回滚：移除生产 env 中 INSPIRATION_MODE 或密钥即整体关闭（404 + 前端隐藏），无需回滚镜像。
