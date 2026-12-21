## 1. 基线与测试
- [x] 1.1 核对现有工作树、接口和迁移顺序；记录本次执行授权及范围。先用 test/inspiration.test.mjs 和新增测试复现缺口。
  - 证据（2026-12-21）：daily/0.0.19 已有未提交更改保留未重置；核对迁移 009→010、app/api/design/inspiration 与 server/inspiration；范围仅本地开发 flowers，未新增计费调用。
- [x] 1.2 固定模拟响应，覆盖有来源、空搜索、非法 JSON、越权指令、否定、多轮、超时和重复请求。默认测试不得调用计费服务。
  - 证据：test/qwen.test.mjs 10 项覆盖有来源、空搜索降级、非法 JSON/异常结构/越权、否定与改口、多轮沿用排除项、搜索故障降级、仅拒绝不调用、取消超时；postgres.test.mjs DB-04 覆盖重复请求去重；默认测试全部离线。

## 2. 服务端
- [x] 2.1 实现规则、模拟、千问三种模式，服务端配置与脱敏、会话隔离、预算、取消、限流和日志。
  - 证据：INSPIRATION_MODE 支持 rules/mock/qwen；clean 隐私拦截不发送；Cookie vv_inspiration 会话隔离与 30 分钟上下文；inspiration_budget 每日预算；AbortSignal 25 秒取消；每分钟 6 次限流；日志仅输出脱敏 code。
- [x] 2.2 实现意图抽取、目录排序、缺口搜索、来源校验、组卡与降级。补充接口文档与配置示例。
  - 证据：plan.ts 实现意图→目录优先（≥3 命中零联网）→缺口搜索→来源校验→组卡/降级；provider.ts 固定地域端点、拒绝 sk-sp- 密钥、校验 SSE 来源；README.md 与 docs/api/README.md 已补配置与接口说明。
- [x] 2.3 增量迁移并验证旧草稿，完成事务、幂等、并发去重、上下文过期清理及权限测试。
  - 证据：010 迁移；持久库只读核对 3 条旧草稿 metadata=null、2 条试点草稿含 kind/sources；DB-04 覆盖旧草稿可空、待审 upsert 提及数、approved 不覆盖、mentions 冲突、事务回滚、requestId 复合唯一防重、30 分钟清理、预算限额；smoke 覆盖 /api/admin/catalog 401 与非 dev 灵感接口 404。注：原生 Node 不支持导入含 parameter property 的 server/admin-db.ts，审核事务以 SQL 级测试覆盖。

## 3. 界面
- [x] 3.1 接通花艺两处输入、关键词与排除项编辑、进度、图文多选、追问、重试及加入编排。验证移动端和桌面端。
  - 证据：floral-cards.tsx、tag-sheet.tsx、submit-inspiration.ts 已接通输入、关键词/排除项芯片编辑、加载状态、重试、多选、追问与加入编排，localStorage 快照 vv.flower.* 刷新恢复；test/qwen-browser.mjs 拦截接口在 390/1280 通过多轮、多选、刷新、跳到 /design?category=flowers。注：该脚本使用 mock 响应，未做真实计费 UI 回归。
- [ ] 3.2 扩展现有灵感审核页，展示来源与建议字段，验证通过、驳回、冲突、旧数据和正式目录回读。
  - 进展：审核页 app/admin/catalog/components/inspiration-drafts.tsx 与 reviewDraft 已实现；持久库核对试点草稿 metadata/sources 与旧草稿空 metadata；DB-04 覆盖状态/冲突/回滚 SQL。待人工在 dev 的 /admin/catalog?review=1 验证通过、驳回、同名冲突及正式目录回读。

## 4. 验收与交付
- [x] 4.1 执行 npm run spec:check、npm test 和 NEXT_PUBLIC_BASE_PATH=/verravoile npm test，记录结果与已知失败。使用隔离数据库，保护现有草稿。
  - 证据（2026-12-21）：spec:check 17 passed；默认路径 npm test EXIT:0（node 27、smoke 12、Jest 6 套件 87）；子路径 npm test EXIT:0（同计数）；测试使用隔离 PostgreSQL schema，未写持久库草稿。日志：/tmp/0018default3.log、/tmp/0018prefix2.log。
- [ ] 4.2 浏览器从 /listing?category=flowers 输入“我想要紫罗兰手捧花和睡莲桌花，不要玫瑰”，继续输入“紫色少一点，多些白绿”，验证多选与持久化。检查 /admin/catalog?review=1 的数据和来源。
  - 进展：390/1280 模拟浏览器已验证多轮、多选、刷新、加入编排（接口为拦截 mock）；指定文案与 /admin/catalog?review=1 浏览器核对未执行（未打开浏览器且真实预算已尽），待人工验收。
- [ ] 4.3 配置有效且允许计费时进行小额真实千问联调，分别证明目录命中零搜索、缺项时有真实来源、搜索无结果可降级。记录脱敏请求 ID、耗时、用量、卡片和草稿数。模拟结果不能算作真实联调。
  - 进展：真实联调 3/3 共 9/9 调用已用尽并停止；试点 2 搜索超时降级产出蓝紫氤氲自然桌花；试点 3（a4430496-9413-421b-8a27-94189161681a）意图 1732ms、联网 2968ms 得 8 个来源、组卡 7575ms，产出目录 ROXANE/BOUQUET DIVIN + 待审「法式铃兰手捧花灵感」（含知乎来源）。“目录命中零搜索”与“搜索无结果降级”未分别做真实计费证明（离线测试覆盖）；补测前需用户确认充值/调高 QWEN_DAILY_CALL_LIMIT 并重启 dev。
- [x] 4.4 提交变更清单、本地启动与配置说明、验证链接、测试证据、剩余风险。回滚时关闭开关并切回 rules，保留数据。未经明确要求不发布、不归档。
  - 证据：交付记录见 PROGRESS.md 06/07、README「灵感试点（本机花艺）」与 docs/api/README.md；未发布、未归档、未重置工作树。
