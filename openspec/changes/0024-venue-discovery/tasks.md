## 1. 项目评审
- [x] 1.1 记录人工审批日期、首期范围、预算与执行环境，批准后开始开发。（2026-12-22 批准，见 proposal.md 人工审核节）
- [x] 1.2 核实 0022、0023 的审核与生成接口。建立 34 个省级地区的来源矩阵，记录授权、频率、接通情况与缺口。（见 evidence/source-matrix.md，6 站探测 200，5A 加密接口记待适配）

## 2. 地域与来源
- [x] 2.1 先写地域清单、简繁别名、直辖市、自治州、县域、港澳台、跨省和行政变更失败用例，再实现版本化导入与覆盖统计。（test/discovery-regions.test.mjs 10/10；db/data/venue-regions.json 2024.1 版 34 省 374 条；迁移 013）
- [x] 2.2 实现来源登记、允许范围、分页检查、条件请求、内容指纹、域名限速和解析异常隔离。（test/discovery-sources.test.mjs 9/9；material.ts download 扩展条件请求/304/429/403/纯文本，0023 调用方兼容）
- [x] 2.3 建立官方名录、地方客流榜、运营公告样本及适配器。验证重复转载、公示与正式公告、时段缺失、闭园、恢复和站点拒绝。（test/discovery-adapters.test.mjs 9/9；7 份样本 fixtures；material.ts 抽出 plainPage 保留日期供解析/指纹，extractPage 脱敏行为不变）

## 3. 自动调度与 Mastra
- [x] 3.1 测试并实现计划、独立执行器、队列、租约、断点、暂停、重试和预算，不依赖页面轮询。（test/discovery-scheduler.test.mjs 8/8×2；scheduler.ts+worker.ts；修复 PG 微秒/JS 毫秒排期竞态；worker 随开发服务启动接线待 3.2 workflow 就绪后落地）
- [x] 3.2 实现只读工具、结构化抽取、地点证据核验、别名合并与冲突复核。未经校验的链接和字段不得提交。（test/discovery-workflow.test.mjs 9/9；places.ts 身份解析+workflow.ts Mastra 五步工作流；worker 随开发服务启动接线 scripts/discovery-worker.mjs + local-postgres.mjs）
- [x] 3.3 测试 7、30、90 天热度、可比涨幅、过期撤标与跨区域限制，验证相同输入重放结果一致。（test/discovery-heat.test.mjs 9/9；heat.ts 纯函数 now 注入，窗口/榜单/独立计算前10%/可比涨幅/闭园优先/跨区口径/确定排序）
- [x] 3.4 复用 0023 的制卡与 0022 的审核。实现独立来源、私有预览、图片依据、差异更新、原商品关联及幂等入库。（test/discovery-cards.test.mjs 9/9；cards.ts 查重/城市限定/差异建议/12 张上限/闭园拦截/syncApprovedPlaces；worker 接线真实 commit+assistModel）

## 4. 管理界面
- [x] 4.1 增加「场地发现」及全国覆盖、近期热点、运行记录、数据来源视图，支持筛选、下钻、证据查看和空状态。（venue-discovery.tsx 四视图+省/市/类型/窗口筛选+省略钻+证据详情 dialog+空状态；service.ts 读模型；test/discovery-admin.test.mjs 8/8）
- [x] 4.2 实现计划预览、启动、暂停、恢复、重跑、配额展示、批次审核、清空边界及更新对照。（预览不采集不调模型；plan/run/pause/resume/cancel/retry/source/sync 动作；配额页/模型展示；?review=1&origin=discovery 批次审核+运行筛选；更新对照 before/after；清空仅待审移驳回）
- [ ] 4.3 验证普通用户、未登录、跨站写入与生产关闭策略，覆盖桌面、移动端及两种部署前缀。

## 5. 验收
- [ ] 5.1 隔离库试跑北京、浙江、四川，再覆盖全国地域清单。分别提交清单范围、可用来源数、实际发现、缺口与失败原因，不能以创建任务数代替实际覆盖率。
- [ ] 5.2 实测关闭浏览器后执行、服务重启、同批重跑、断网、预算耗尽和来源结构变化。检查无重复卡和无意外外调。
- [ ] 5.3 验证场地制卡、审核、查询、删除测试商品，确认用户数据和手动制卡不受影响。
- [ ] 5.4 执行 npm test、NEXT_PUBLIC_BASE_PATH=/verravoile npm test 及 npm run spec:check，记录费用与范围。人工验收后再同步基线及归档。

## 2026-12-22 上线交接

已发布 320eec0，生产采集保持关闭。详见 [进度记录第 12 节](PROGRESS.md)。下次从 4.3 的后台桌面与手机验收开始，继续 5.1–5.4。双路径 CI 和镜像检查已通过，实采、成本及完整人工验收尚未完成。
