## ADDED Requirements

### Requirement: 统一设计入口
系统 SHALL 让 /design 及其带参数入口展示 3D 设计场景，并保留独立可访问的旧工作台。

#### Scenario: 从首页、目录或方案进入
- **WHEN** 访问 /design 或带分类、风格、场地和来源的设计地址
- **THEN** 统一展示深海秘境，保留原查询参数。

#### Scenario: 直接打开旧工作台
- **WHEN** 访问 /old-design
- **THEN** 原编排工作台可使用，首页、列表和方案页不链接旧入口。

### Requirement: 初次漫游
系统 SHALL 等待当前画质加载完成和已选商品还原后自动漫游一次。

#### Scenario: 无操作进入场景
- **WHEN** 访客首次进入场景且画面可见
- **THEN** 漫游一轮后停在全厅，仍可手动播放。

#### Scenario: 提前操作
- **WHEN** 访客已切换机位、调整场景、手动播放或设置了减少动态效果
- **THEN** 精细模型完成后不自动启动或重启漫游。
