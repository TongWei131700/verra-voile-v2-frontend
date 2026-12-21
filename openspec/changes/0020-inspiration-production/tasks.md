# Tasks

## 1. 规格与门控（TDD）
- [x] 1.1 红测：`inspirationAvailable` 门控纯函数用例（无配置关闭、rules/mock/qwen 分支、sk-sp- 拒绝、端点校验）与 GET 探测用例，先确认旧实现失败
- [x] 1.2 实现门控纯函数与路由 GET/POST 改造，转绿
- [x] 1.3 对齐 0019 增量「非开发环境关闭」场景为「未配置环境关闭」，spec:check 通过

## 2. 前端按可用性展示
- [x] 2.1 tag-sheet/submit-inspiration 去除 NODE_ENV 硬编码，页面加载探测 GET，按 enabled+categories 展示；探测失败降级
- [x] 2.2 inspiration-browser.mjs 拦截 GET 探测，14 组浏览器用例复跑通过

## 3. 生产运行准备
- [x] 3.1 Dockerfile 创建 node 属主照片缓存目录；双路径构建通过
- [x] 3.2 服务器 compose 模板备份后挂命名卷；docker-runtime.env 掩码注入千问配置/ADMIN_DATABASE_URL/LOCAL_ADMIN_HASH/预算 500
- [x] 3.3 GRANT INSERT, UPDATE ON catalog_edits TO verra2_app

## 4. 发布与验收
- [x] 4.1 双路径 npm test 全绿，README 与 docs/api 更新门控说明
- [ ] 4.2 提交推送 main，CI 通过后部署（用户触发），公网验收：GET 探测 enabled、真实板块请求出卡、审核页可登录
- [ ] 4.3 PROGRESS 记录验收证据与回滚方式
