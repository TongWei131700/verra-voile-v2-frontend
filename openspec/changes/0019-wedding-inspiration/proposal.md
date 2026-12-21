# Proposal

## Why

用户本机试用发现：千问灵感目前只接通花艺板块，其余六个婚礼板块的灵感弹窗仍走旧规则拆词，甚至把礼服示例提示（「蕾丝」「长拖尾」）显示在场地板块。用户希望描述任何婚礼相关想法都能得到可加入编排的图文卡，而不是仅限花艺。

## What Changes

- 将 0018 已验证的千问编排（意图识别→板块目录优先→缺口联网→来源校验→组卡→多轮调整→加入编排→待审核入库）扩展到全部七个板块：venue、wedding-team、flowers、dresses、photography、wine、travel-photo。列表页与编排弹窗两处输入统一生效。
- 板块化配置：意图与组卡提示词、澄清问题、空态示例提示、缺图示意图、本地快照键均按板块定制；修复非花艺板块复用礼服示例提示的问题。
- 新增服务端灰度配置 `INSPIRATION_CATEGORIES`（逗号分隔板块名，默认七板块全开）。未启用板块保持扩面前的规则标签流程与 `/api/design/extract-tags` 兼容，不调用千问。
- 跨板块诉求只在当前板块内提示切换或仅本地处理，不跨板块检索、不跨板块写草稿、不引用他板块商品 ID。
- 审核沿用 0017/0018 的板块筛选、事务审核与正式商品校验；候选表已有 category 列与可空 metadata，**不新增数据库迁移**。
- 成本与安全护栏沿用 0018：每日调用预算、会话限流、25 秒取消、脱敏、固定地域端点、密钥仅服务端；扩面不新增模型端点或地域。
- 首版不做：自动上架、图片生成、跨板块合并编排、供应商价格承诺、生产部署、历史草稿批量重算。

## Capabilities

- Modified Capabilities: `inspiration`。该能力基线由 0018 归档后建立；0018 尚未归档期间，本变更仅以 ADDED 增量登记新行为，不重写 0018 的需求块。归档顺序必须为 0018 → 0019。

## Impact

- 前端：`app/design/components/tag-sheet.tsx`、`floral-cards.tsx`（泛化为板块无关的灵感卡组件）、`app/design/submit-inspiration.ts`、`app/listing/section-config.ts`（新增板块示例提示）。
- 服务端：`app/api/design/inspiration/route.ts`、`server/inspiration/plan.ts`、`provider.ts`、`service.ts`，新增板块配置模块；`utils/inspiration.ts` 快照键与归一化补充。
- 后台：`app/admin/catalog/components/inspiration-drafts.tsx` 已支持板块筛选，仅做七板块数据验证，不改结构。
- 测试与文档：新增 `test/wedding-inspiration.test.mjs`，扩展 `test/qwen.test.mjs`、`test/home.test.mjs` 与 Jest 界面用例；更新 README 与 docs/api 的配置和接口范围。
- 无新增依赖、无数据库迁移、无客户端密钥。

## 审批

2026-12-21 用户本机试用后提出扩面要求，并选择以新变更 0019 承载；明确要求先审核规格、批准后才改代码。
2026-12-21 用户回复“好的，开始实现，模型用量不是问题，随便用”，批准实施并授权真实千问调用不受预算顾虑限制；实施仍保留服务端每日限额配置作为护栏，联调抽样按 design.md 执行。