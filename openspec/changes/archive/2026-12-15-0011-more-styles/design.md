## Context

访客需要从首页浏览全部风格，再选择场地。

## Goals / Non-Goals

增加独立风格目录和首页双入口，按 2026-12-15 批准的跳转及宽屏方案执行。 迁移沿用原范围，未完成事项见 tasks.md。

## Decisions

# 0011 首页「查看更多」与独立风格目录页

2026-12-15 · 已批准 · 已上线

## 用户路径与边界

访客在首页浏览少量精选风格，点击标题右侧或横滑末尾的「查看更多」，进入可直接访问、刷新和分享的 **/styles**。在此选择已开放风格后，进入已有的 **/listing?style=对应标识** 查看具体场地。

本次新增一个页面。/styles 负责选风格，/listing 继续负责场地筛选、搜索和分页。无需弹层、新详情路由、登录、数据库迁移或 Redis。仅恢复 /styles 根路径，不恢复旧版页面内容。本文取代此前对该路径下线的约束。

## 设计基准

[首页入口](https://www.figma.com/design/78wEYcWQHmltWVF7PNQvlp/?node-id=3-2) · [横滑末尾](https://www.figma.com/design/78wEYcWQHmltWVF7PNQvlp/?node-id=7-2) · [更多风格页](https://www.figma.com/design/78wEYcWQHmltWVF7PNQvlp/?node-id=3-3)

### 首页 /

- 首屏和第二屏共用 HomeHero。每屏标题「设计婚礼场地」右侧增加「查看更多」胶囊链接，风格列表最后追加一张「查看更多 / All Styles」链接卡。两屏合计四个入口，均使用 Next.js Link 指向 /styles。
- 末尾卡紧随最后一张数据卡，不占数据位、不编号。390px 稿中约 130 × 193px，沿用相邻卡片尺寸与圆角，深绿背景、细描边、居中金色圆框右箭头。滑至末尾可看到完整卡片和 24px 右留白。末尾稿是同一列表的滚动状态，不另建页面。
- 保留原生横滑和键盘焦点滚入可见区，宽屏放得下就直接显示。上下方向的「探索更多婚礼场地」和「返回首页顶部」仍分别指向 #venue-preview 和 #home。
- 首页数据为空或失败时保留标题入口，不单独展示空轨道和末尾卡。失败时保留重试。

### 风格目录 /styles

- 独立页面标题「婚礼场地风格 | 欧婚纪」，唯一 H1「婚礼场地风格」，英文副题 Wedding Styles。左上角返回箭头与欧婚纪共用返回首页链接 /#home，右侧为 THE WEDDING ATLAS。直接打开也能返回。浏览器后退沿历史记录返回，保留 /listing 原有返回首页按钮。
- 390 × 844px 设计基准。深绿底 #19281F、暖白字 #FFF8E8、香槟金 #D9C69D，延续首页中英文衬线字体。左右各 24px，顶部细分隔线。主卡 342 × 205px，底部渐变叠加中英文名称、摘要和右箭头。下方两列卡片各 165 × 203px，列距 12px、行距 14px，上图下文，圆角约 10px。
- 移动端等比缩放图片区域，文字区允许增高，窄屏标题可换行，页面允许纵向滚动。宽屏沿用首页 900px 断点和居中容器，主卡通栏、次卡四列。宽屏暂无独立设计稿。
- 可用卡片整卡一个链接，显示右箭头。筹备中卡片保留照片和名称，显示「筹备中」，无箭头、无链接、不进入 Tab 顺序。箭头与重复性照片作为装饰，交互有可见焦点，点击区域至少 44 × 44px。

| 当前展示顺序 | 图片来源 | 去向 |
| --- | --- | --- |
| 城堡 Castle | 首页城堡图，缺失时用目录主图 | /listing?style=castle |
| 森林 Forest | 森林主图 | /listing?style=forest |
| 海岸 Coast | 海岸主图 | /listing?style=coast |
| 草原 Meadow | 首页草原图 | 筹备中 |
| 教堂 Chapel | 首页教堂图 | 筹备中 |

## 数据与异常处理

1. 服务端通过 readOperation 并行读取 LISTING_STYLES 和 HOME_PAGE，沿用 0010 的公开数据缓存及失效逻辑。只查询风格和首页卡片，不逐卡请求场地列表。上表为当前数据示例，禁止硬编码已发布集合。
2. 以 listingStyles.styles 为可跳转集合，按 slug 去重。defaultStyleSlug 对应主卡，摘要取 summary，其余遵循接口顺序。按 targetStyleSlug 匹配首页卡，优先复用其英文名和照片。同一 slug 只展示一次。缺少英文名时用页面文案映射，未知 slug 仅显示中文。
3. 将 targetStyleSlug 为空的首页卡按 position 追加为筹备中。已指定但未匹配发布集合的卡不生成跳转。新风格上线时同步关联首页卡。沿用接口返回的图片地址，避免重复添加部署前缀。图片失败保留文字、背景及可用链接。
4. 首页卡查询失败时仅渲染已发布目录。目录查询失败时显示「风格暂时无法加载」、重试和返回首页，禁止回退至默认城堡。目录成功但无风格时展示空态。当前服务端缺少默认风格会抛错，按失败处理。

## 实现范围与测试

- 新增 app/styles/page.tsx 负责路由、动态渲染和元数据，app/styles/styles-page.tsx 负责页面组装，组件和 Less 放在相邻 components/ 与 styles/。接入 package.json 的 styles:build、监听和 @generated 样式模块。修改 app/home/components/ 下的 home-hero、venue-style-list 及对应 hero.less。
- 按 TDD 先更新 test/home.test.mjs 中禁止 /styles 入口及断言 404 的用例。保留 /styles/castle/venue-1、/my-wedding 的 404 断言。新增 test/styles.test.mjs，登记至 jest.config.cjs 并确认 npm test 执行。扩展 test/home-scroll.test.mjs 验证横滑和原纵向锚点。
- 不改 OTA、订单、设计表和后台。若后续要求独立管理风格英文名、主推顺序或发布状态，另行评审数据契约与后台范围。

## 验收清单

- [x] 两屏标题入口和横滑末尾卡均可到达新页。触屏滑动和键盘 Tab 可完整看到末尾卡，Enter 可进入。原纵向锚点正常。
- [x] /styles 直达和刷新返回 200，页面标题正确。按当前数据只出现一张城堡卡，三种开放风格进入列表后选中正确分类，两张筹备卡不可点击。
- [x] 从目录进入列表再浏览器后退可回目录。目录左上角能返回首页。旧详情和个人页面仍为 404。
- [x] 覆盖默认风格改变、重复关联、未发布、空数据、单个查询失败及重试。核对 320、390、768、1440px 下的排版和图片裁切，无整页横向溢出。
- [x] 分别串行运行 npm test 和 NEXT_PUBLIC_BASE_PATH=/verravoile npm test，核对 /verravoile/styles、链接和静态资源前缀。交付后在本文记录结果、截图和提交链接。

## 2026-12-15 审核通过的决策

当前首页的草原、教堂没有 targetStyleSlug，按既有接口约定会进入默认城堡列表。本期将这两张首页卡改为进入 /styles 查看可选风格，城堡仍直达列表。实施时需同步更新首页六张卡均指向 /listing 的测试，按卡片名称分别断言，避免误计四个「查看更多」入口。宽屏采用通栏主图和四列次卡。

## Risks / Trade-offs

新增 /styles 独立路由，复用现有查询，保留旧详情 404。实施和回退时按原始记录核对数据兼容性与双路径行为。

## 2026-12-15 本地交付

旧实现验证了 /styles 返回 404、横滑列表仅三项和缺少查看更多入口。实施后根路径与 /verravoile 串行 npm test 均通过，每套 4 项单元、8 项冒烟和 23 项 Jest 测试，另跳过 1 项容器用例。已验证 Chromium 模拟触屏、键盘、目录刷新、三类跳转、后退和返回首页。数据测试覆盖失败后重新读取，未在生产环境模拟故障。OpenSpec 严格检查通过，尚未提交、发布或归档。

[末尾卡](screenshots/home-end.png) · [320](screenshots/styles-320.jpg) · [390](screenshots/styles-390.jpg) · [768](screenshots/check-768.png) · [1440](screenshots/check-1440.png)。后两张按 0.65 倍导出。

## 2026-12-15 生产验收

[PR #15](https://github.com/TongWei131700/verra-voile-v2-frontend/pull/15) 仅发布目录与首页改动，未带入本地后台及缓存迁移。[主分支 CI](https://github.com/TongWei131700/verra-voile-v2-frontend/actions/runs/49371239821) 和 [Docker 发布](https://github.com/TongWei131700/verra-voile-v2-frontend/actions/runs/49372605850) 通过。线上版本匹配 622c4f26d90d4841366093e9e44e774008468ba9。公网新旧首页、目录和三种分类列表均返回 200，目录链接及分类标题正确。
