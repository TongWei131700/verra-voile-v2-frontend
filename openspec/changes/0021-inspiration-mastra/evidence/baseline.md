# 0021 基准冻结（任务 1.2）

冻结时间 2026-12-22，工作树 HEAD 4fbb199（= origin/main，线上版本）。以下样本区分「已上线行为」（HEAD 提交内容）与「本地未发布改动」（工作树差异）。脱敏：不含密钥、用户原话、会话 ID 真实值；来源署名与公开图片地址按原样保留。

## 1. 已上线 vs 本地改动清单

已上线（HEAD 4fbb199，origin/main）：0018 花艺试点管线、0019 七板块扩面、0020 配置门控与 GET 探测、代理 HTTPS 来源校验。线上 INSPIRATION_MODE=qwen、七板块全开、预算 500/日。

本地未发布（git status 全部未提交）：
- 引擎切换：server/inspiration/mastra.ts（新增）、provider.ts、service.ts、plan.ts、categories.ts（enabledCategories 可注入 env）、landmarks.ts（destination 标记）、utils/destination-regions.ts（新增）、utils/landmark-copy.ts、utils/inspiration.ts（savedCardSnapshot）。
- 本地 UI 改动（仅工作树，线上仍是旧气泡/旧布局）：app/design/components/inspiration-cards.tsx、tag-sheet.tsx、design-detail.tsx、app/design/design-page.tsx、app/order/components/plan-module.tsx、theme/globals.css。内容：去对话气泡与千问说明、简洁结果卡、扫光占位与错峰入场、四处 Pad 共用快照。
- 运行配置：next.config.mjs（serverExternalPackages @mastra/core）、package.json/lock（@mastra/core 1.91.0、zod 4.6.7）、scripts/local-postgres.mjs（预览透传灵感 env）。
- 测试：test/mastra.test.mjs（新增）、design.test.mjs、inspiration-harness.test.mjs、inspiration-browser.mjs、landmark-browser.mjs、review.test.mjs、wedding-inspiration.test.mjs。

## 2. JSON 响应契约样本（冻结）

GET /api/design/inspiration → `{"enabled":true,"categories":["venue","wedding-team","flowers","dresses","photography","wine","travel-photo"]}`；未配置门控 → `{"enabled":false,"categories":[]}`。0021 任务 4.1 后加法兼容新增 `streaming` 布尔字段（默认 false，旧客户端忽略）。

POST 成功（qwen/mock，result 字段顺序无关）：
```json
{"intent":{"keywords":["雪景"],"exclude":[],"preferences":[]},"cards":[{"id":"…","name":"…","category":"venue","kind":"concept|web|catalog","keywords":["…"],"image":"/home/styles/castle.jpg","illustrative":true,"reason":"…","description":"…","pad":{"fit":"…","suggestion":"…","check":"…"},"sources":[{"title":"…","url":"https://…"}],"catalogId":"仅 catalog 卡","landmark":{"city":"…","address":"…","credit":"…","photoSource":"https://…","destination":true}}],"warnings":[],"question":"","mode":"qwen","category":"venue","requestId":"uuid","contextId":"uuid","count":1}
```
规则降级 POST → `{"count":N}`（仅草稿计数，无卡片）。错误：400 请求编号无效/联系方式/输入非法；403 跨源或非 JSON；404 门控关闭；409 `{"error":"请求编号冲突"}` 或 `{"error":"该请求仍在处理中"}`；410 `{"error":"上次对话已过期，请开始新一轮"}`（含跨板块上下文）；429 `{"error":"请求较多，请一分钟后再试"}` 或 `{"error":"今日模型调用已达上限，可使用本地标签"}`；503 `{"error":"千问暂时无法生成卡片，请重试或使用本地标签"}`。

逐场景完整 JSON 样本见 replay-baseline.json（任务 1.3 回放集对当前工作树离线回放生成，96 项单测同批复核）。

## 3. 数据库副作用样本（冻结）

- inspiration_requests（010）：主键 (session_id,request_id)。占位行 `{session_id:"uuid",request_id:"uuid",fingerprint:"sha256([input,contextId])",created_at:now(),result:null}`；成功后 result 写入上述完整 JSON。同指纹重放返回已存 result；处理中或指纹冲突 409。每次请求前清理 created_at<now()-30min。
- inspiration_drafts（008/009/010）：主键 (category,normalized_name)。qwen 非 catalog 卡 upsert：`{category,name,normalized_name,request_text:用户原话,mentions:pending 时 +1,status:'pending',metadata:{...card,model:"qwen-plus"}}`；approved/rejected 行不覆盖（WHERE status='pending'）；mock 模式与 catalogId 卡不写草稿；规则降级仅写 candidates 拆词草稿（无 metadata）。事务内按 id 排序逐卡写入，与 result 更新同事务，失败整体 ROLLBACK。
- inspiration_budget（010）：`{day:current_date,calls:N}`。每次真实外调前原子 upsert +1（-1 不限量仍计数，0 拒绝，正数限额）；Mastra 模型调用与搜索/图片调用共用同一扣减点（provider.ts），无第二套计数。
- 审核写库（catalog-admin.reviewDraft，仅管理员）：approved 写 catalog_edits 并回写 product_id；灵感管线本身不注册任何写库工具。

## 4. 照片缓存样本（冻结，.inspiration-photos/）

| 键（请求哈希） | 图片 | 署名 | 来源 |
| --- | --- | --- | --- |
| 170423a2…7067 | 4272583d…84bd.webp (82KB) | Wikimedia Commons · 摄影署名与许可 | commons.wikimedia.org/wiki/File:天鹅湖.jpg |
| 64416c2d…cec8 | 8890ec8d…f7e7.webp (223KB) | 图片来源 · www.sohu.com | sohu.com/a/884310935_267106 |
| 15e1a036…3c.json 指向 d4d229a2…a0c5.webp (29KB) | d4d229a2…a0c5.webp | 图片来源 · www.scribd.com | scribd.com/document/791170694/… |

结构：`{id:图片哈希,credit,photoSource}`；命中缓存不再外调。失败回退本板块封面（moduleCover），缺图不阻断文字。

## 5. 浏览器快照样本（冻结，localStorage）

键格式：`vv.inspiration.<category>.name.<名称>` → 卡片 id；`vv.inspiration.<category>.card.<id>` → 完整卡片 JSON。旧花艺键 `vv.flower.name.*` / `vv.flower.card.*` 读取时兼容并补写新键（utils/inspiration.ts savedCardSnapshot）。跨板块读取校验 saved.name 与 saved.category；缺字段旧快照（无 category/pad/sources）仍可读。

代表样本（合成脱敏，与 design.test.mjs 跨页用例一致）：
```json
{"id":"idea-ice","name":"冰雪婚礼","category":"venue","kind":"web","keywords":["雪景"],"image":"","description":"冰雕环绕的仪式区","reason":"喜欢雪景","pad":{"fit":"冰灯映照","suggestion":"蓝调时刻入场","check":"确认开放时间"},"sources":[{"title":"冰雪介绍","url":"https://example.org/ice"}]}
```
旧花艺快照样本（缺 category 字段）：`vv.flower.card.<id>` → `{"id":"…","name":"紫藤花瀑布","image":"/catalog/…","illustrative":false}`。四处 Pad（设计卡、全部设计要素、我的方案、订单汇总）共用同一快照，打开不重新计费。