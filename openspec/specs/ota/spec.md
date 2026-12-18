# ota Specification

## Purpose

呈现可配置的婚礼场地详情。让访客通过可分享的场地链接查看对应的婚礼照片、场地介绍与地理信息，并在场地不存在或下架时得到明确反馈。

## Requirements

### Requirement: 场地详情
系统 SHALL 按 slug 读取已发布场地、地址、特色及图集。

#### Scenario: 场地详情的验收
- **WHEN** 访问有效的 /ota/[slug]
- **THEN** 展示对应场地的封面、介绍、地图、图集和咨询入口。

### Requirement: 缺失场地
系统 SHALL 避免用其他场地代替无效详情。

#### Scenario: 缺失场地的验收
- **WHEN** 访问不存在或未发布的 slug
- **THEN** 显示找不到场地的状态。
