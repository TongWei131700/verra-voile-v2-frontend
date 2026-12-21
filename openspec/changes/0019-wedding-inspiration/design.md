# Design

## Context

0018 已在花艺板块跑通千问编排并留下真实联调证据（3/3 请求、9/9 调用），但前端 gating 写死 `category === 'flowers'`，`plan.ts`/`provider.ts` 的提示词、归一化同义词、缺图示意与快照键也写死花艺。七板块目录已由 `readCatalog(category)` 统一为 products/styles 结构，审核页已支持板块筛选，候选表已有 category 列与可空 metadata。动机见 proposal.md。

## Goals / Non-Goals

**Goals:**
- 七板块共用一条编排管线与一套护栏，板块差异只落在配置表。
- 灰度可收窄到任意板块子集，收窄后行为与扩面前完全一致。
- 旧花艺快照与旧草稿零迁移兼容。

**Non-Goals:**
- 不做跨板块合并编排、自动上架、图片生成、生产部署。
- 不新增数据库迁移、模型端点或地域；不改 0018 已验收的花艺行为。

## Decisions

1. **泛化组件而非复制七份**：`floral-cards.tsx` 泛化为 `app/design/components/inspiration-cards.tsx`，hook 改为 `useInspiration(category, …)`，请求体带当前 category；`tag-sheet.tsx` 的 gating 改为「开发环境且 category 属于七板块」，不再判断 flowers。替代方案（每板块复制组件）被否：七份漂移无法维护。
2. **板块差异集中到配置表**：新增 `server/inspiration/categories.ts`，每板块声明意图/组卡提示词片段、澄清问题、缺图示意图、归一化同义词补充；`plan.ts` 的 `plan/select` 接收 category 参数并输出对应 category 字段，`provider.ts` 按板块拼装 instructions。替代方案（让模型自行判断板块）被否：越权与串板块风险不可校验。
3. **灰度只由服务端裁决**：新增 `INSPIRATION_CATEGORIES`（逗号分隔，默认七板块）。route 对未启用板块走既有 rules 兼容分支（响应无 mode），前端沿用 0018 已有「无 mode 回退本地标签」分支。前端不读名单，避免前后端配置不一致；UI 统一呈现灵感卡入口。
4. **跨板块路由在意图层拦截**：意图提示词要求明确跨板块诉求时 keywords 为空并给出切换板块的澄清问题；服务端检索与组卡始终限定当前板块目录，草稿 category 取自请求而非模型输出。
5. **空态示例进 section-config**：`section-config.ts` 每板块新增 `hintExamples`（两个示例词），`tag-sheet.tsx` 空态提示改用当前板块示例，替换写死的「蕾丝」「长拖尾」。
6. **快照键按板块命名并兼容旧键**：新键 `vv.inspiration.<category>.card.<id>` 与 `.name.<name>`；读取时先查新键、缺失时回退旧 `vv.flower.*` 并补写新键，保证花艺老用户刷新不丢卡。
7. **审核与入库零迁移**：沿用 008/009/010 表结构与 `reviewDraft` 事务；category 列与 metadata 已足够表达七板块候选。审核页仅验证七板块数据与来源展示，不改结构。
8. **测试分层**：新增 `test/wedding-inspiration.test.mjs` 离线覆盖七板块 plan/select、跨板块拦截、灰度名单、快照键兼容与提示示例；扩展 `test/qwen.test.mjs` 断言提示词板块化；`test/home.test.mjs` 将非 dev 404 断言遍历七板块；Jest 界面用例以拦截响应验证非花艺弹窗的多轮/多选/刷新。真实联调按板块抽样（venue、dresses、wine 各一次，≤9 调用），须用户另行批准预算后执行，mock 不算真实联调。
9. 等待时显示单张扫光预览卡，返回后按实际数量淡入，偏好减少动态效果时静态显示。按实际需求生成 1 至 4 项，手机单列，缺少对应图片时卡片与 Pad 使用文字排版。
10. **详情面板复用与中性配色**：点击卡片改为打开复用 `DesignDetail`（inspiration 模式，默认示意图 + 名称/描述/理由/关键词），选择动作移入面板「加入/取消」；嵌套 dialog 的 close/cancel 事件 `stopPropagation`，避免连带关闭外层灵感面板（实测曾因此丢失卡片）。用户明确讨厌绿色：对话气泡、芯片、选中环、种类标签与回执改用 neutral 系；等待文案改「正在生成您的婚礼选项…」。替代方案（新写一套面板）被否：与站内其他 Pad 体验不一致。

## Risks / Trade-offs

- [提示词串板块或模型越界] → 板块固定传入、草稿 category 取请求值、select 校验引用与排除项，离线用例覆盖越权输入。
- [扩面放大调用成本] → 共享每日预算与会话限流不变，灰度名单可即时收窄；真实联调抽样且需人工批准。
- [非花艺目录字段差异（wine tags、venue destinations）] → plan 仅消费 readCatalog 统一后的 name/local/description/styles；实施首步对七板块 readCatalog 输出做离线断言。
- [旧花艺快照丢失] → 旧键回退读取并补写新键，Jest 刷新用例覆盖。
- [0018 未归档导致基线缺失] → 本变更仅 ADDED 增量；归档顺序强制 0018 → 0019，同步后复核基线。

## Migration Plan

1. 实施前置：0018 剩余人工验收（审核页通过/驳回、指定文案浏览器核对）完成；代码实施不依赖 0018 归档。
2. 上线开关：`INSPIRATION_MODE=qwen` 且 `INSPIRATION_CATEGORIES` 默认全开；回滚只需 `INSPIRATION_MODE=rules` 或把名单收窄为 `flowers`，草稿与快照保留。
3. 无数据库迁移，故无回滚脚本；双路径（根路径与 /verravoile）回归后交付。
4. 归档：先 0018 验收归档建立 inspiration 基线，再 0019 同步增量并复核 `npm run spec:check`。

## Open Questions

无。真实联调抽样板块与预算额度已在 Decisions 8 固定为需用户批准的执行项，不影响规格与任务拆分。
## 11. 诉求与 Pad 同步生成

沿用 intent 的 keywords、preferences、exclude 分组展示。组卡响应增加可选 pad（fit、suggestion、check），与商品描述分开；按 catalogId 合并，目录充分命中也调用一次组卡，跳过联网。无效详情整体丢弃。打开 Pad 不发请求。旧上下文继续兼容。

## 12. 指定地标
千问识别 original、subject、city 与偏好。服务端检查纠错原文、排除项和主体一致性。保留城市或具体景观粒度，不维护地点名单、专属图片或介绍。地标与城市均复用 ChapelInfo。

## 13. 灵感回放与观测
npm run test:inspiration 离线执行。test/inspiration-harness.test.mjs 用 Provider 注入分阶段响应，校验调用次序、来源、卡片、Pad 和决策事件。新增样本用虚构来源，不保存原始会话。开发日志按请求编号查 decision。match 表示名称匹配，不代表事实核实。source_fallback 为同名标题补卡，pending 为待核实意向。invalid_source、invalid_fields、invalid_pad、invalid_product、blocked、wrong_subject 分别表示来源、字段、详情、商品引用、内容约束和主体偏差。
暂保留千问原生接入。AI SDK Output.object 可校验结构，不能替代上述业务判断。更换前应验证兼容端点、流式来源、调用预算和取消语义。

## 14. 搜图与本地照片
千问按主体独立发起图像检索，与详情生成并行。默认通过 web_search 选择图文页面，配置有权限的 QWEN_IMAGE_MODEL 后使用 web_search_image。仅采纳工具真实来源，忽略模型回答中的任意网址。百度检索适配器默认关闭，遇到拒绝不重试。下载限制 HTTPS 和公网地址，固定解析结果，禁用重定向。开发机的虚拟 IP 代理须显式配置 INSPIRATION_FAKE_IP_CIDR，仅对开发模式下的代理保留段生效。图片限制 8 MiB 和 2400 万像素。sharp 解码转 WebP 后本地存储，摘要去重。先实时搜索，失败再复用同名缓存，最后展示标注示意图的通用兜底。npm run test:inspiration:photo 使用真实请求，REPLAY_INTENT=1 用离线回放验证缓存，后者不代表实时下载成功。
