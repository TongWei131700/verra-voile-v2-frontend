# order Specification

## Purpose

让访客复核和修改自己的咨询配置。确保多选结果在刷新页面后仍可按模块复核，支持从汇总逐项返回对应的配置位置，同时准确表达尚未形成交易的状态。

## Requirements

### Requirement: 设计表汇总
系统 SHALL 按场地在当前浏览器保存选项 ID，由 otaOrderSummary 解析。

#### Scenario: 设计表汇总的验收
- **WHEN** 用户多选后保存并刷新 /order
- **THEN** 按模块呈现有效选择，提供返回对应选项的编辑入口。

### Requirement: 空设计表
系统 SHALL 区分咨询配置和真实订单。

#### Scenario: 空设计表的验收
- **WHEN** 没有保存记录或选项均失效
- **THEN** 提供空态及返回配置入口，不显示虚构订单号、价格或日期。
