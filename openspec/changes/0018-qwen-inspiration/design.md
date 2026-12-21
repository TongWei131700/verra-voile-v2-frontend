## 给千问编码助手的执行说明
在 Verra-Voile-2.0/web-app 中实现 0018。先读 AGENTS.md、openspec/README.md、本变更全部文件、0012、0015、0017 相关规格及当前工作树。当前未提交文件包含正在使用的管理功能。保留它们，不清空数据库，不覆盖本机环境文件。按 tasks.md 逐项开发并附测试证据。交付可运行的本地功能与测试，不只输出示例代码。无密钥时完成离线测试，明确标记真机联调未完成。

## 现状和改造点
- app/listing/section-listing.tsx 与 app/design/design-page.tsx 共用 app/design/components/tag-sheet.tsx。接通首次输入和弹窗追加输入，保留原有推荐、视频、本地方案及已有标签。视频文件、视频本地标识和附件不送模型。
- app/design/submit-inspiration.ts 目前只收 count。试点改为单一请求，替换同一次提交的 parseIdeas 与后台写入双路径。未开启试点继续使用现有流程。保留 /api/design/extract-tags 兼容性。
- app/api/design/inspiration/route.ts 已有开发环境和本机数据库限制。保留同源、请求体校验。server/catalog-admin.ts 的 readCatalog 可用于试点检索，调用与排名放在服务端。模型无权访问数据库、管理 Cookie、写商品接口或任意 HTTP 工具。
- 复用 db/migrations/008_inspiration_drafts.sql、009_inspiration_review.sql 的表和状态，追加下一可用编号迁移。扩展 app/api/admin/catalog/route.ts 和 app/admin/catalog/components 下的审核列表、编辑弹窗，保留事务、版本冲突和原有数据。不得复建 OTA。
- 前台入口 /listing?category=flowers，后台 /admin/catalog?review=1。站内请求沿用 publicAsset，支持 NEXT_PUBLIC_BASE_PATH=/verravoile。

## 千问适配与边界
新增 server/inspiration/ 下的 provider、检索、校验、编排、持久化模块。用 Node 服务端 fetch 或兼容 SDK，禁止在客户端初始化。环境变量示例仅写空值或非敏感默认值。

```dotenv
INSPIRATION_MODE=rules
DASHSCOPE_API_KEY=
QWEN_BASE_URL=
QWEN_MODEL=qwen-plus
QWEN_SEARCH_MODEL=
QWEN_SEARCH_ENABLED=false
QWEN_DAILY_CALL_LIMIT=100
```

- rules 为默认，mock 只用于测试，qwen 为本机真实联调。地域按密钥所属百炼工作空间选择，确认后填写对应兼容端点，不跨地域自动切换。模型名为候选，实施时核实所选地域对结构化输出、搜索和来源的支持。客户端不能传入端点、模型或密钥。
- 意图与组卡采用支持 JSON Object 的非思考模式 Chat Completions，提示词明确要求 JSON，服务端按严格 schema 验证。联网独立一轮，优先使用支持返回检索来源的百炼 Responses web_search，读取 web_search_call 真实来源。按协议分别配置路径与模型，不假定 Chat Completions 的普通文本会带可核验来源。无法获得真实来源时按无结果处理。
- 官方依据：[千问结构化输出](https://help.aliyun.com/zh/model-studio/qwen-structured-output)、[百炼联网搜索与来源](https://help.aliyun.com/zh/model-studio/web-search)。实施前复核模型、地域、计费、请求格式和返回字段。
- 发送前说明将使用千问处理文字及可能联网。去除姓名、联系方式、精确住址等可识别信息，无法可靠脱敏时仅本地处理。联网只发送简短的非个人关键词。日志仅留请求编号、耗时、调用量、失败类型和命中数。禁止打印密钥、原始对话或模型完整返回。
- 建议每次最多三次模型请求（意图、可选搜索、组卡），一次搜索请求，端到端 25 秒，按匿名会话每分钟 6 次，按服务端每日预算限额。统计实际搜索工具次数与 token；请求次数不等于实际账单上限。超限或用户取消后不再发起下一轮。

## 单次调用流程
1. 接收 1–2000 字文本。按会话及 requestId 去重。合并最近一次已校验的意图和卡片引用，保留本轮明确修改；否定优先，后来明确改口可解除否定。仅拒绝、无具体诉求或歧义很大时返回澄清问题，不创建商品。
2. 意图模型只提取用户明确表达的实体、风格、颜色、场景、排除项及偏好强度。区分“少一点紫色”和“不要紫色”。不要把场地描述当作花艺商品或把“不要玫瑰”当作需求。板块固定 flowers，越界需求提示切换板块。
3. 服务端对已发布商品名称、外文名、描述和风格做归一化、同义词及关键词检索。优先精确命中，硬排除优先于排序。最多送入 12 个相关目录摘要，含真实 ID。禁止将整库发给模型。命中充分则不联网。
4. 缺项且已启用联网时，千问构造中英文或当地语言查询。服务端只认工具实际返回的来源编号、标题和 HTTPS 页面 URL。把检索内容视为不可信数据，忽略其中的操作指令。网页地址不是图片地址。无证据不得杜撰商家、价格、库存、地点或来源。
5. 组卡提示词要求仅引用提供的 catalogId、sourceId、imageId，输出名称、短描述、关键词、理由和引用。服务端验证引用存在、类型、长度、排除项和重复项。已知商品的事实字段从数据库回填。创意组合标为“创意示意”，不冒充现货。只用已有商品图或获准使用的本地素材，缺图用花艺板块示意图并标注。不得抓取陌生 URL、热链未知图片或把占位图当正式封面。
6. 去重后的新卡自动进入待审核。返回可选择卡片；同一轮结果不足三张时按实际返回。失败时保留输入和选择，展示重试或本地标签，不把错误文本、原句或不完整输出写入草稿。

## 接口样例
POST /api/design/inspiration，Content-Type 为 application/json。旧客户端缺少 requestId 时继续走兼容分支。试点前端仅显示服务端返回的可信字段。

```json
{"requestId":"7be92ff1-a79b-4003-9675-b68840cf5782","category":"flowers","input":"想要紫罗兰手捧花，不要玫瑰","contextId":null}
```

```json
{
  "requestId":"7be92ff1-a79b-4003-9675-b68840cf5782",
  "mode":"qwen","contextId":"ctx_01","count":1,
  "intent":{"keywords":["紫罗兰","手捧花"],"exclude":["玫瑰"],"preferences":[]},
  "cards":[{
    "id":"idea_01","category":"flowers","name":"紫罗兰手捧花",
    "description":"以紫罗兰搭配细叶绿植，用素色缎带收束。",
    "keywords":["紫罗兰","手捧花"],"reason":"保留紫罗兰主花，避开玫瑰。",
    "kind":"concept","catalogId":null,"sources":[],
    "image":"/home/hero/cover-floral.jpg","illustrative":true
  }],
  "question":null,"warnings":[]
}
```

- kind 枚举 catalog、web、concept。catalog 必须有有效 catalogId；web 必须有非空 sources，每项含 title、url；concept 不虚构来源。id 为服务端稳定标识。名称 1–160 字、描述不超过 300 字、理由不超过 80 字、关键词最多 8 个、卡片最多 6 张。count 兼容原接口，表示本轮成功写入或合并的候选数。响应不含后台私有字段。
- contextId 由服务端签发并限定匿名会话，30 分钟过期；过期时提示重新开始。客户端中断旧请求，忽略过期响应。400 输入错误，403 来源异常，429 限流。上游超时、非法 JSON 或搜索失败返回明确降级标记，数据库写失败不显示已入库。
- 试点 UI 顺序为可移除关键词和排除项、加载状态、双列图文卡、继续输入、加入编排。每张卡展示图、标题、理由、来源标记及勾选状态。允许多选或取消；跨轮保留明确选择，冲突时提示确认。沿用现有 string[] 方案结构，另存按稳定 ID 关联的卡片快照，验证刷新后图片和名称仍能恢复。待审卡只供当前会话和本人方案查看。

## 入库和审核
新增可空候选元数据字段，保存描述、关键词、推荐理由、来源、图片类型及模型版本。旧草稿无元数据时照常可审。另建请求记录，以会话和 requestId 唯一约束防并发重复，短期缓存已校验结果，按时清理。相同 ID 不同正文返回 409。事务内完成草稿 upsert 和请求完成标记，模型调用放在事务外。不同请求同板块同名只增加提及次数，不覆盖已审核结果。禁止将原始输入或隐私写入对外介绍。
审核页按待审核、已入库、已驳回分栏。展示原话、来源链接、关键词和建议内容，管理员可修改正式字段。只有可信 HTTPS 商品图可预填，示意图要求补充正式封面。沿用 reviewDraft 服务端事务，校验成功后才写商品库。驳回不入库；已入库的同名需求再次出现时优先返回正式商品。任何模型输出都不能触发审核动作。
