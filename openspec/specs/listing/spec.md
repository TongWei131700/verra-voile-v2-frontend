# listing Specification

## Purpose

按风格查找已发布场地。统一从首页或直接链接进入列表时的风格选择规则，让国家筛选、关键词搜索、排序和分页始终返回同一个条件下的结果。

## Requirements

### Requirement: 默认风格
系统 SHALL 在 /listing 按有效 style 参数选择风格。

#### Scenario: 默认风格的验收
- **WHEN** 缺少或提供无效风格
- **THEN** 选中已发布的默认风格，初次请求按精选顺序取八条。

### Requirement: 筛选和排序
系统 SHALL 支持国家、名称搜索和精选或名称排序。

#### Scenario: 筛选和排序的验收
- **WHEN** 搜索原名并筛选国家
- **THEN** 只展示匹配项，无匹配时总数为零。

### Requirement: 分页范围
系统 SHALL 校验分页数量与游标对应的筛选和排序条件。

#### Scenario: 分页范围的验收
- **WHEN** 请求数量超过 50 或跨筛选条件使用游标
- **THEN** 返回 BAD_USER_INPUT，不返回其他筛选条件的结果。
