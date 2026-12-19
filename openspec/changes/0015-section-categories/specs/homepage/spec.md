## MODIFIED Requirements

### Requirement: 首页风格导航
系统 SHALL 在首页七个板块各提供标题“查看更多”和横滑末尾 All Styles 两个 `/listing?category=<section>` 入口进入该板块列表页，按展示位呈现风格卡片。

#### Scenario: 首页风格导航的验收
- **WHEN** 点击任一板块的标题“查看更多”或横滑末尾入口
- **THEN** 进入对应 `/listing?category=<section>` 列表页；风格卡仍按既有规则进入 `/design?category=<板块>&style=<风格>`。

#### Scenario: 横滑末尾
- **WHEN** 触屏滑到底或键盘聚焦最后一项
- **THEN** 末尾卡完整可见且不编号，原纵向锚点仍有效。

#### Scenario: 数据异常
- **WHEN** 卡片为空或加载失败
- **THEN** 保留标题入口，隐藏空轨道及末尾卡，失败可重试。
