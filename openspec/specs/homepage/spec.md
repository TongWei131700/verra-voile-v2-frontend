# homepage Specification

## Purpose

让访客从首页发现婚礼场地。定义移动端上下屏之间的导航、精选风格卡片到列表的跳转方式，以及场地数据暂不可用时为访客提供的恢复路径。

## Requirements

### Requirement: 首页双屏锚点
系统 SHALL 提供两屏精选风格及页脚。

#### Scenario: 首页双屏锚点的验收
- **WHEN** 访客依次点击探索和返回顶部
- **THEN** 页面分别滚动到 #venue-preview 和 #home，支持键盘和减少动态效果偏好。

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

### Requirement: 首页加载失败
系统 SHALL 提供可重试的状态。

#### Scenario: 首页加载失败的验收
- **WHEN** 目录读取失败
- **THEN** 保留品牌及上下屏导航，展示失败提示和重试按钮。
