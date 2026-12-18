## Purpose

让运营人员在独立授权范围内编辑已有场地和配置，确保修改能够被审计，避免多个管理员在同时编辑时覆盖彼此的有效结果。

## ADDED Requirements

### Requirement: 管理权限
系统 SHALL 限制未登录访问并使用独立写入账号。

#### Scenario: 管理权限的验收
- **WHEN** 未登录请求管理数据
- **THEN** 拒绝访问，不返回管理文档。

### Requirement: 版本与审计
系统 SHALL 在事务内校验文档版本和字段。

#### Scenario: 版本与审计的验收
- **WHEN** 提交过期版本
- **THEN** 返回冲突且不覆盖最新修改。

### Requirement: 保存生效
系统 SHALL 保留变更前后快照。

#### Scenario: 保存生效的验收
- **WHEN** 管理员保存有效修改
- **THEN** 写入审计，公开查询可读到最新结果。
