# 0020 实施交接

2026-12-22 用户批准「预算充足直接放开上线」。工作目录 web-app，分支 daily/0.0.20。禁止打印密钥；服务器 SSH 别名 verra-production。

- 01 门控与探测实现（TDD）。红测先行：test/qwen.test.mjs 新增门控用例曾报 inspirationAvailable is not a function，实现后 11/11 绿。server/inspiration/categories.ts 新增 inspirationAvailable(env)：ADMIN_DATABASE_URL + INSPIRATION_MODE(rules/mock/qwen)，qwen 另需非 sk-sp- 密钥与固定地域端点；route.ts POST 改用该门控、新增 GET 返回 {enabled,categories}。前端 tag-sheet.tsx 探测提前到页面加载（模块级单例 Promise，避免开弹窗瞬间首条消息降级），inspired=enabled&&categories.includes(category)；submit-inspiration.ts 去除 NODE_ENV 硬编码。test/home.test.mjs 改「未配置环境关闭+探测不泄露配置」。
- 02 生产准备完成。服务器 /etc/verravoile-2/docker-runtime.env 掩码追加 DASHSCOPE_API_KEY/QWEN_BASE_URL/QWEN_MODEL/QWEN_SEARCH_ENABLED/LOCAL_ADMIN_HASH（取自本地 .env.development.local）+ INSPIRATION_MODE=qwen + QWEN_DAILY_CALL_LIMIT=500 + ADMIN_DATABASE_URL（取服务器 DATABASE_URL 同值）；GRANT INSERT,UPDATE ON catalog_edits TO verra2_app；compose 模板备份 production-compose.yml.bak-20261222-photos 后挂命名卷 verra-inspiration-photos:/app/.inspiration-photos；Dockerfile runtime 创建 node 属主缓存目录。
- 03 规格与文档。0020 四件套登记（spec:check 19 通过）；0019 增量「非开发环境关闭」场景对齐为「未配置环境关闭」；README 与 docs/api/README 门控说明更新；api:check、tsc --noEmit --incremental false 通过。
- 04 首页反馈同批处理。atlas.tsx 移除矮横屏 left-[12%] 覆盖，滚动提示恢复全视口居中（用户反馈位置不对）；sky.tsx 当前章封面 Image 启用 home-float（原仅第 0 章）、连线 path 非 lite 时启用 constellation-dash 24s 虚线流动（globals.css 新增 keyframes），满足用户「封面屏要动起来」；lite 与 prefers-reduced-motion 约束保留。
- 05 验证。含 0020 改动的双路径 npm test 首轮均 EXIT:0（/tmp/vv-0020-default.log、/tmp/vv-0020-prefix.log）；首页动效与居中改动后复跑见 /tmp/vv-0020b-*.log。test/inspiration-browser.mjs 需补 GET 拦截（现有 mock 把 GET 探测也返回卡片体导致 enabled 缺失误判关闭），该文件被 IDE 旧会话待审冲突阻挡待用户「保留当前内容」后补改并重跑 14 组。用户处理后已补 GET 拦截，14 组（七板块×390/1280）全 OK；含首页动效与居中改动的双路径复跑均 EXIT:0（node 87、smoke 12、Jest 6 套件 89；/tmp/vv-0020b-default.log、/tmp/vv-0020b-prefix.log）。
- 06 待办：双路径复跑绿后提交推送 main（两个提交：0020 放开、首页动效与居中），CI 通过后用户触发 docker 部署；公网验收 GET enabled=true、真实板块出卡、审核页登录；PROGRESS 补验收证据。回滚方式：移除服务器 env 的 INSPIRATION_MODE 或密钥并重启容器即整体关闭。
