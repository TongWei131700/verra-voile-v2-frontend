# 欧婚纪 OpenSpec

2026-12-15 启用。specs/ 描述已纳入基线的行为，changes/ 描述尚未完成的增量，changes/archive/ 保留已结束变更。生产状态以各变更验收记录为准。

## 日常流程

使用 Node 24 与 npm ci。在仓库根目录执行 npm run openspec -- list 查看待办，npm run openspec -- list --specs 查看基线。执行 npm run openspec -- new change 0012-example 创建下一项时，将 example 换成描述性名称。

1. 先读相关基线，生成 proposal.md、design.md、specs/<能力>/spec.md 和 tasks.md。记录审核日期和决定，批准后再开发。
2. 按 TDD 逐项勾选，使用 npm run openspec -- status --change 0010-public-cache 检查文档齐备性。文档齐备不代表开发完成。
3. 执行 npm run spec:check 和相应测试。记录结果、发布范围与提交链接。
4. 验收完成后用 Codex 的 openspec-archive-change 技能检查差异、同步基线并归档。也可对尚未同步的增量执行 npm run openspec -- archive <变更名>，先审阅提示，避免重复合并。复查基线差异并重新执行 npm run spec:check。

## 迁移时仍有待办

- [0004](changes/0004-graphql-postgresql/tasks.md) 数据契约已纳入基线，预发恢复与回切待验收。
- [0007](changes/0007-ota-admin/tasks.md) 后台本地通过，生产配置待核实。
- [0010](changes/0010-public-cache/tasks.md) 已批准、本地通过，待发布验证。
- [0011 更多风格页](changes/archive/2026-12-15-0011-more-styles/design.md) 已上线并归档。

## 历史导入

原始文档已归档到各变更目录（`original.md`），索引见[历史 SPEC 索引](changes/archive/README.md)。下列为迁移索引，沿用原验收证据，不补造旧任务记录。0002 和 0006 的部署细节以 0008 Docker 方案及现行部署规范为准。

- [0001 欧婚纪 2.0 首页重构](changes/archive/2026-12-15-0001-homepage-rebuild/README.md)
- [0002 2.0 生产预览及发布流程](changes/archive/2026-12-15-0002-production-preview/README.md)
- [0003 风格商品列表](changes/archive/2026-12-15-0003-style-listing/README.md)
- [0005 OTA 场地详情接入服务端数据](changes/archive/2026-12-15-0005-ota-venue-data/README.md)
- [0006 GitHub Actions 手动发布 OTA 2.0](changes/archive/2026-12-15-0006-actions-production/README.md)
- [0008 欧婚纪 2.0 Docker 生产部署](changes/archive/2026-12-15-0008-docker-production/README.md)
- [0009 OTA 设计表汇总接入 GraphQL](changes/archive/2026-12-15-0009-ota-order-summary/README.md)
