# 0018 实施交接
2026-12-21 用户已授权实现。工作目录 web-app，已有未提交更改，勿重置。读本目录 design.md、tasks.md 后继续。仅本地 flowers，原数据库保持运行，端口看 ~/Library/Application Support/VerraVoile/local-pg/data/postmaster.pid 第四行。禁止打印密钥。
- 01 已核对入口和迁移 009。控制台现有密钥为掩码，勿重置。下一步 010 迁移、模型适配、审核和界面、离线与真实验证。
- 02 已获新建授权，控制台创建欧婚纪花艺本地测试，仅 qwen-plus。真实试点 0/3。临时开发文件 /private/tmp/vv0018local。
- 03 新密钥已存入 .env.development.local，单模型，预算9次。010迁移与服务端接入，离线3项通过。真实0/3。下一步页面+联调。
- 试点 1/3 已发起，勿重复。
- 试点1 三调用，意图200，25秒总超时，未入库。压缩输出。
- 试点 2/3 已发起，勿重复。
- 04 试点2成功，意图+搜索超时+组卡共3次，新增蓝紫氤氲自然桌花1条。累计2/3，剩1次，每次最多3调用。每日数据库预算9已占6。不要重复创建密钥或重置已有改动。服务还在 localhost:3000。下一步接入 TagSheet、优化搜索并验证，真实测试用尽后只能 mock。若 Codex 额度用完，换 Agent 在此工作树续做，若千问额度不足请勿自动充值。
- 05 已接花艺列表与编排弹窗、多选和审核元数据。当前试点2/3。待浏览器验证、搜索参数调整。
- 试点 3/3 已发起，勿重复。
- 06 真实联调已结束 3/3，9/9 调用。严禁继续代跑计费请求。第三次 a4430496-9413-421b-8a27-94189161681a 成功，意图 1732ms，流式联网 2968ms 取得8个来源，组卡7575ms，目录 ROXANE、BOUQUET DIVIN + 待审核「法式铃兰手捧花灵感」。390/1280 模拟浏览器多轮、多选、刷新通过。OpenSpec 17通过。默认路径构建端口权限失败待重试，子路径测试见 /tmp/0018prefix.log。
- 07（2026-12-21 收尾交接）离线补测与双路径验证完成，未新增任何计费调用，未发布/未归档/未重置工作树。改动：test/qwen.test.mjs 增至 10 项（空搜索降级、非法 JSON/异常结构/越权、取消超时、改口解除排除）；test/postgres.test.mjs 新增 DB-04（旧草稿 metadata 可空、待审 upsert、approved 不覆盖、mentions 冲突、事务回滚、requestId 复合唯一防重、30 分钟清理、预算限额）；test/home.test.mjs 新增非 dev 灵感接口 404；server/inspiration/service.ts 草稿 metadata.model 默认 qwen-plus；README.md 新增「灵感试点（本机花艺）」配置/接口说明，docs/api/README.md 补范围行与变更记录。验证：默认路径与 NEXT_PUBLIC_BASE_PATH=/verravoile 两路 npm test 均 EXIT:0（node 27、smoke 12、Jest 6 套件 87；日志 /tmp/0018default3.log、/tmp/0018prefix2.log）；npm run spec:check 17 passed。持久库只读核对：预算 9/9、请求 3、草稿 5（3 条旧草稿 metadata=null；2 条试点含 metadata：蓝紫氤氲自然桌花 concept，法式铃兰手捧花灵感 pending/kind=web/model=qwen-plus/sources 含知乎）。未决待人工：3.2 dev 审核页通过/驳回与正式目录回读；4.2 指定文案与 /admin/catalog?review=1 浏览器核对；4.3 目录命中零搜索与搜索无结果真实补证（需先获用户确认充值并调高 QWEN_DAILY_CALL_LIMIT 后重启 dev）。task 4.3 剩余预算已尽，勿直接重跑真实接口；test/qwen-browser.mjs 为拦截 mock 的辅助脚本。
- 08（2026-12-21 扩面提案）用户本机试用后要求灵感不限于花艺、覆盖全部婚礼板块，并选择新建变更承载。已创建 openspec/changes/0019-wedding-inspiration（proposal/design/specs/tasks 四件齐备，spec:check 18 通过），仅 ADDED 增量、无迁移；核心决策：七板块共用管线+板块配置表、INSPIRATION_CATEGORIES 服务端灰度、跨板块意图层拦截、快照键按板块并兼容旧 vv.flower.*、空态示例按板块（修复场地弹窗显示礼服示例）。**用户尚未批准 0019，未改任何代码**；批准后按 0019 tasks 实施，归档顺序 0018→0019。0018 剩余人工验收项不变。
- 09（2026-12-21 扩面实施完成）0019-wedding-inspiration 已按用户批准实施完毕：七板块共用灵感选项卡管线，详见 0019/PROGRESS.md 与 tasks（10/10）。双路径 npm test 与 spec:check 18 通过；真实抽样 venue/dresses/wine 各一次成功（预算限额已调 100，当日累计 18 次）。0018 的花艺行为未变，剩余人工验收项（3.2/4.2/4.3）仍待用户；归档顺序 0018→0019。注：07 提到的 test/qwen-browser.mjs 已更名为 test/inspiration-browser.mjs 并扩为七板块。
