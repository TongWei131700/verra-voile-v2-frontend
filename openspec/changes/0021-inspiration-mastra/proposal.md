# 用 Mastra 管理婚礼灵感 Agent

## Why

当前七个板块共用千问，但调用协议、意图识别、目录匹配、工具调用和兜底规则集中在少数函数。一个国家被套用地标摄影建议、首条输入抢在可用性探测前提交，都说明需要明确各阶段的输入、输出和失败处理。Mastra Workflow 控制阶段顺序，Mastra Agent 负责模型与工具调用，地点语义、来源核验和人工审批仍由应用保证。

## What Changes

- 在 Node 服务端引入 @mastra/core 和 Zod，千问文本通过 Mastra 内建模型路由调用，应用不直接依赖其他 AI 框架。保留千问直连、现有 PostgreSQL、Next.js 路由、Docker 和地域限制。
- 先验证结构化结果、工具调用、计费及取消，再按板块启用有步数上限的 Agent。首先试点场地，验证后分批覆盖其余六个板块。
- 将现有目录、联网、图片和审核流程拆清读写边界。模型只能申请只读操作，应用统一校验、去重并保存。
- 保留本地已完成的卡片动效、简洁结果和跨页 Pad。流式进度单独验收，继续兼容原 JSON 客户端。
- 暂不引入 Vercel 托管、AI Gateway、新模型、新数据库、跨会话画像、自动上架或七个独立 Agent。

## Capabilities

### New Capabilities

无新增独立业务域。

### Modified Capabilities

- inspiration：新增受控 Mastra 编排、结构化结果、按板块切换及协议兼容。更新等待展示、详情面板和需求展示三条要求。

## Impact

涉及 server/inspiration、app/api/design/inspiration、设计和方案组件、utils、测试、依赖锁文件与运行配置。公开路由、已有快照、审核表结构和线上域名保持兼容。

0018、0019、0020 仍在途。以 0020 的配置门控为准，保留 0018 的人工审核和 0019 的板块隔离。当前基线还没有 inspiration，归档前依次合并前三项并复查同名条款，再合并 0021。本提案不改写在途文件。

## Approval

2026-12-22 用户在本会话审核通过，授权实施、提交、发布和同步。按场地试点验收后扩面，流式能力独立控制。

随后用户暂停实施，并选定 Mastra 为主框架。用户随后要求全部统一到 Mastra。保留 0021 编号，目录改为 0021-inspiration-mastra。本次恢复本地修改与验证，生产发布仍暂停。

2026-12-22 用户追加授权：测试通过后合并到 main，跳过 GitHub Actions 直接部署上线，随后拉新的本地 daily 分支；期间用户不参与，全程由代理自主完成并记录证据。生产发布暂停解除，按场地试点→花艺→其余五板块分批验收扩面。

2026-12-22 用户撤销跳过 Actions 的直发授权（直发遇 basePath 缓存陷阱与 npm 慢源，候选健康检查失败已自动回滚，线上未受影响），要求改走 GitHub Actions 部署。main 69db72bf 已推送且 CI 三 job 全绿，经 deploy.yml workflow_dispatch（target=docker）发布，随后拉新 daily 分支。
