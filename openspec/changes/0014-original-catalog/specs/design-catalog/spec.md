## ADDED Requirements
### Requirement: 原站目录编排
系统 SHALL 从原站公开接口读取七个板块的目录与详情，在 2.0 内提供可选项。
#### Scenario: 选择并恢复
- **WHEN** 用户进入某个板块并选中条目后刷新
- **THEN** 以原站标识恢复该板块选项，不覆盖其他板块
#### Scenario: 原站不可用
- **WHEN** 来源请求失败
- **THEN** 显示错误并提供重试，不用本地模拟数据替代
