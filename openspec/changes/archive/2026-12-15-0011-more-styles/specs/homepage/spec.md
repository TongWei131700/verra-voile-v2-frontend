## MODIFIED Requirements

### Requirement: 首页风格导航
系统 SHALL 在首页两屏各提供标题查看更多和横滑末尾 All Styles 两个 /styles 入口，按展示位呈现风格卡片。

#### Scenario: 首页风格导航的验收
- **WHEN** 点击任一入口、无目标的草原或教堂卡
- **THEN** 进入 /styles，有目标的城堡仍直达 /listing?style=castle。

#### Scenario: 横滑末尾
- **WHEN** 触屏滑到底或键盘聚焦最后一项
- **THEN** 末尾卡完整可见且不编号，原纵向锚点仍有效。

#### Scenario: 数据异常
- **WHEN** 卡片为空或加载失败
- **THEN** 保留标题入口，隐藏空轨道及末尾卡，失败可重试。
