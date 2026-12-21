## 1. 实现与验证
- [x] 1.1 回归测试与增量存储
- [x] 1.2 后台与公开目录联动
- [ ] 1.3 双路径完整集成测试
- [ ] 1.4 上线验收

## 2026-12-21 本地证据
- 新增分类用例在旧实现报 managedRows is not a function，完成后独立测试 16/16 通过。
- npm run spec:check 通过 16 项，tsc --noEmit 和 git diff --check 通过。
- npm test 默认构建因沙箱禁止端口绑定失败。临时副本以 IS_WEBPACK_TEST=1 分别对根路径与 NEXT_PUBLIC_BASE_PATH=/verravoile 运行 npm test，独立测试、接口检查与生产编译通过。scripts/local-postgres.mjs 监听 127.0.0.1 返回 EPERM，真实数据库、浏览器及 HTTP 集成待验证。
- 两种构建均在进程内直接调用路由，模拟 pg 查询和原站酒款，验证登录、图片校验、冲突、商品增改删、公开筛选与详情、风格改名同步首页。未执行线上迁移或发布。
