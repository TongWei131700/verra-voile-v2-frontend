<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Verra Voile 2.0 工程规范

### 路由、组件和数据

- 使用 Next.js App Router 和 TypeScript。保留 `app/layout.tsx` 作为全站根布局，`app/page.tsx` 作为首页路由入口。路由入口负责路由配置和元数据，页面界面交给对应功能入口组装。容易混淆的入口用一行注释说明职责。
- 每个页面功能使用一个组装入口。首页的入口是 `app/home/home-page.tsx`，其余 React 组件统一放在该功能的 `components/`，模拟数据放在 `mock/`，专用 Less 放在 `styles/`。按页面需要创建这些目录。
- 跨功能复用的普通工具放在项目根目录的 `utils/`。使用 `utils/public-asset.ts` 处理 `public/` 下资源的部署前缀。站内跨页导航使用 Next.js `Link`，页面内跳转使用锚点。
- 新增服务端逻辑时留在同一 Next.js 项目。HTTP 入口放在 `app/api/**/route.ts`，按业务把服务端逻辑放在根目录 `server/`。Route Handler 负责请求校验与响应，业务规则和数据库读写放在对应服务端模块。服务端密钥通过运行环境提供，避免进入客户端包和版本库。

### Tailwind 与 Less

- 全站 Tailwind 入口和公共主题变量放在 `theme/globals.css`，由根布局统一引入。Tailwind 负责常规布局、间距、对齐和响应式排列。
- 功能专用 Less 负责裁图、遮罩等独立视觉细节。区块样式按职责拆分，共享 Less 变量由各入口显式导入。同一元素在同一断点的同一属性只由一个地方维护。
- Less 源文件通过 `styles:build` 编译到 `.generated/styles/`，组件用 `@generated/styles/` 引用对应的 CSS Module。日常编辑 Less 源文件。生成目录由 Git 忽略，新增 Less 入口时同步检查构建和开发监听。

### 方案、测试与发布

- 扩展对外接口的数据时，同步更新 OTA 数据后台的字段、服务端校验、保存逻辑及回归测试。新可编辑字段需验证保存后可从公开接口读取，并保留既有记录兼容性。

- 重大变更遵循 [OpenSpec](openspec/README.md)。先读 openspec/specs/ 基线和相关在途变更，在 openspec/changes/ 下按四位递增编号与英文短名登记。中文编写提案、设计、增量规范和任务，记录人工批准后再编码。历史 SPEC 已归档到 openspec/changes/archive/ 下各变更目录。
- 按任务更新验收证据，运行 npm run spec:check。交付验收后同步基线并归档到 openspec/changes/archive/，复核差异并再次严格校验。未完成变更不得提前归档。
- 行为变更按 TDD 处理。新增或调整 `test/` 下独立的 `*.test.mjs` 用例，先确认旧实现会失败，再实现并复跑。纯目录调整运行现有测试。确保 `npm test` 覆盖新增测试文件。
- 涉及路由、静态素材或构建配置时，分别运行 `npm test` 和 `NEXT_PUBLIC_BASE_PATH=/verravoile npm test`。确认链接、样式和图片兼容两种部署路径。
- 发布与递增开发分支的流程以 [部署规范](openspec/specs/deployment/spec.md)和 [Docker 发布记录](openspec/changes/archive/2026-12-15-0008-docker-production/original.md) 为准。从通过 CI 的 `main` 提交发布，验收通过后再切出下一个本地 `daily/*` 分支。日常发布的服务切换只针对 2.0。

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

### 婚礼场地 3D 制作

新建、照片还原、优化或验收场地模型（含内外景、花艺、材质、灯光及运镜）时，自动使用 $verra-voile-3d。无论技能列表能否发现，都先读 [.agents/skills/verra-voile-3d/SKILL.md](.agents/skills/verra-voile-3d/SKILL.md) 和 [统一标准](docs/3D_QUALITY_STANDARD.md)，核对深海秘境参考图与代码，简短报告实际读取情况。各空间独立渲染、对照并记录验收，不以原型代替正式交付。

所有新建及更新场地都要遵守 [首屏可操作与无损交付](docs/3D_QUALITY_STANDARD.md#首屏可操作与无损交付)。真实三维首帧即可拖动，补图保持镜头，按内容去重，各档最终画质与原件一致。使用场地生成器完整渲染并逐空间验证。模型和分段资源只放场景存储，禁止提交到 Git。
