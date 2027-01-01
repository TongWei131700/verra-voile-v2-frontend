# Verra Voile 2.0

[前后端接口文档](docs/api/README.md) · [离线手册](docs/api/index.html) · [发布管理 OpenAPI](docs/api/release.openapi.json)

The `web-app/` directory is the Next.js App Router project for the web UI and server-side code.

Use Node.js 24 and run `npm ci` followed by `npm run dev`.
Open http://localhost:3000. For production, run `npm run build` followed by `npm start`.

Admin: /admin/catalog (ADMIN_PASSWORD and ADMIN_DATABASE_URL).

## 三维场景

在 `/admin/scenes` 选择场地，上传模型并预览或发布。场景清单和文件保存在项目外，初次开发请准备外部导入包或指定已配置的 CDN。生产切换前请核对 [场景存储与发布说明](docs/scene-storage.md) 中的环境变量和访问检查项。

## 灵感选项卡（本机七板块）

开发环境可在七个板块（`venue`、`wedding-team`、`flowers`、`dresses`、`photography`、`wine`、`travel-photo`）的 `/listing?category=…` 与 `/design?category=…` 使用千问生成图文选项卡，待审核记录在 `/admin/catalog?review=1` 按板块查看。接口按服务端配置开放：`ADMIN_DATABASE_URL` 与 `INSPIRATION_MODE`（rules/mock/qwen）齐备，qwen 模式还需有效 `DASHSCOPE_API_KEY` 与固定地域 `QWEN_BASE_URL`；未配置的环境返回 404。`GET /api/design/inspiration` 返回 `{enabled, categories}` 供前端探测展示。生产环境通过服务器运行环境注入上述配置（密钥不入版本库），移除配置即整体关闭。

环境变量示例（写入不提交的 `.env.development.local`）：

```dotenv
INSPIRATION_MODE=rules
DASHSCOPE_API_KEY=
QWEN_BASE_URL=
QWEN_MODEL=qwen-plus
QWEN_SEARCH_MODEL=
QWEN_SEARCH_ENABLED=false
QWEN_DAILY_CALL_LIMIT=100
INSPIRATION_CATEGORIES=
```

- `INSPIRATION_MODE`：`rules` 为默认规则模式，`mock` 为本地模拟（不计费、不写草稿），`qwen` 为本机千问联调。
- `QWEN_BASE_URL` 须为密钥所属地域的百炼兼容端点；当前服务端仅接受 `https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1`，不跨地域切换，`sk-sp-` 前缀密钥会被拒绝。
- `QWEN_SEARCH_ENABLED=true` 时缺项可调用百炼 Responses `web_search`，只采用 HTTPS 真实来源；搜索失败或无结果时降级为目录或创意示意卡。
- `QWEN_DAILY_CALL_LIMIT` 按日计数，-1 不限次数但继续统计，0 禁用，正整数设置每日调用上限，超限返回 429。意图、搜索、搜图和组卡的千问调用分别计数。
- `INSPIRATION_CATEGORIES`：逗号分隔的启用板块名单，留空默认七板块全开；未启用板块不调用千问，沿用规则标签流程。板块提示词、澄清问题、缺图示意与快照键按板块定制，跨板块诉求只提示切换板块。
- 接口：`POST /api/design/inspiration`，JSON 请求包含 `category`、`input`（1–2000 字）以及试点的 `requestId`、`contextId`（首次为 `null`）。响应含 `requestId`、`mode`、`contextId`、`count`、`intent`、`cards`、`question`、`warnings`；缺少 `requestId` 的旧请求继续走原有规则分支。
- 发送前会拦截常见联系方式与个人信息；日志只记录请求编号、耗时、调用量、失败类型与命中数，不记录密钥、原话或模型完整返回。
- 回滚：将 `INSPIRATION_MODE` 设为 `rules`，或把 `INSPIRATION_CATEGORIES` 收窄为 `flowers`，重启后生效；草稿与正式目录保留；未经明确要求不要发布或归档。

## Editing styles

| To change | Edit |
| --- | --- |
| Tailwind layout and spacing | The component's `className` |
| Global Tailwind theme | `theme/globals.css` |

## Project conventions

See [AGENTS.md](AGENTS.md) for code structure, style ownership and testing conventions.
Major change proposals, review decisions and release verification are recorded in [OpenSpec](openspec/README.md).
