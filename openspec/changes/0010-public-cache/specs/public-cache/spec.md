## Purpose

降低公开目录和场地详情反复聚合的成本，同时保证提交后的修改能够及时生效，并在缓存依赖未就绪时保持原有读取行为。

## ADDED Requirements

### Requirement: 缓存范围
系统 SHALL 仅复用公开查询，最多 256 项。

#### Scenario: 缓存范围的验收
- **WHEN** 请求首页或风格、非搜索首屏、OTA 详情
- **THEN** 有效期分别为 30、5、10 分钟，后台事务、搜索、翻页和私有数据直读。

### Requirement: 版本一致性
系统 SHALL 按数据库版本隔离结果。

#### Scenario: 版本一致性的验收
- **WHEN** 后台、导入或直接 SQL 提交目录更改
- **THEN** 新请求读取新版本，回滚不引起版本变化。

### Requirement: 降级
系统 SHALL 支持关闭缓存并避免缓存失败结果。

#### Scenario: 降级的验收
- **WHEN** 版本表缺失、无读取权限或 PUBLIC_CACHE_DISABLED=1
- **THEN** 直接查询业务表。
