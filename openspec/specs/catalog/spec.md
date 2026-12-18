# catalog Specification

## Purpose

维护 GraphQL 与 PostgreSQL 的目录和草稿契约。确保前台始终读取已发布数据，批量导入失败时可以继续服务，并保证每个访客只能通过自己的会话读取和修改设计草稿。

## Requirements

### Requirement: 发布过滤
系统 SHALL 从数据库读取公开目录，使用版本化 GraphQL 定义。

#### Scenario: 发布过滤的验收
- **WHEN** 场地被下架
- **THEN** 公开列表和详情均不再提供该场地。

### Requirement: 事务导入
系统 SHALL 支持重复迁移和按标识重复导入。

#### Scenario: 事务导入的验收
- **WHEN** 同一批数据重跑后再导入含非法图片的批次
- **THEN** 已有场地 ID 稳定，失败批次全部回滚。

### Requirement: 匿名草稿
系统 SHALL 隔离匿名会话并校验写入来源。

#### Scenario: 匿名草稿的验收
- **WHEN** 其他会话读取或跨站请求写入
- **THEN** 其他会话无法读到原草稿，跨站写入被拒绝。
