# styles Specification

## Purpose

为希望比较婚礼风格的访客提供可分享的独立目录，统一呈现已开放与筹备中的类别，并将可用类别准确连接到对应场地列表。

## Requirements

### Requirement: 独立访问
系统 SHALL 在 /styles 提供可刷新、分享的目录页。

#### Scenario: 独立访问的验收
- **WHEN** 直接访问或刷新
- **THEN** 返回 200，显示婚礼场地风格和返回 /#home 的入口。

### Requirement: 目录组合
系统 SHALL 按已发布 slug 去重并突出默认风格。

#### Scenario: 目录组合的验收
- **WHEN** 当前数据正常返回
- **THEN** 城堡主卡、森林和海岸分别进入对应 /listing?style= 路由，草原和教堂标注筹备中且不可点击。

### Requirement: 布局
系统 SHALL 支持窄屏双列和 900px 起四列。

#### Scenario: 布局的验收
- **WHEN** 在 320 至 1440px 查看
- **THEN** 主卡通栏，无整页横向溢出。

### Requirement: 目录容错
系统 SHALL 区分首页卡失败与目录失败。

#### Scenario: 目录容错的验收
- **WHEN** 首页卡查询失败
- **THEN** 仍显示公开目录，目录失败时提供重试和返回，成功但无数据时提供空态。
