## 路由与页面

统一在 `/listing?category=<section>` 提供板块分类目录，`category` 使用设计目录的七个板块标识（`venue`、`wedding-team`、`flowers`、`dresses`、`photography`、`wine`、`travel-photo`）。路由入口 `app/listing/page.tsx` 读取查询参数：合法时渲染列表页并生成对应板块元数据，缺省或非法时重定向到 `/listing?category=venue`；保留 `force-dynamic`，界面由同目录 `listing-page.tsx` 组装。七个板块统一由通用 `app/listing/section-listing.tsx` 渲染为深色市场模式，各板块横幅、灵感面板、筛选与空/错态文案集中在 `app/listing/section-config.ts`，场地模板原有文案保持不变；常规布局、间距、对齐与响应式使用现有 Tailwind 工具类，不新增 Less 样式。头部返回链接指向首页对应板块锚点（场地为 `/#venues`，其余为 `/#<section>`），并提供进入整板块设计页的入口。

场地列表页（`category=venue`）由 `app/listing/section-listing.tsx` 渲染为深色市场风格：`#0a0a0a` 背景与居中标题、左侧返回按钮；顶部标题栏使用 `sticky top-0` 与不透明背景，页面滚动时固定于视口顶部，返回按钮与标题保持可见；搜索按钮、横向可滑的分组标签（全部、类型、场地，选中标签白色下划线）与带图标及“筛选”文案的筛选按钮位于标题栏下方工具行；圆角深灰横幅按钮“您最想去哪办婚礼”，点击打开与设计页输入想法一致的底部灵感输入面板（复用 `app/design/components/tag-sheet.tsx` 的 `TagSheet` 并传入场地文案：标题“您的场地灵感”、底部输入框占位文字“您最想去哪儿办梦中婚礼”与推荐目的地卡片：法国、意大利、西班牙、希腊、云南、三亚，不展示动图，卡片从两侧横向飞入、横向排列后轮流合拢旋转叠加成堆并最终整体上移，堆叠下方在卡片动画结束后淡入展示提示文案“您最想去哪儿办梦中婚礼”，替代提示文案；面板与推荐卡片一起播放展开入场与收起退出动画），发送想法或点击推荐卡片解析出可选灵感后在面板中以与设计页编排区一致的图文选项卡展示（卡片图片使用默认板块主图，场地面板取 `moduleCover('venue')`，选中卡片带描边与状态标记、可点选切换），确认“加入编排”后按设计页相同规则将所选标签写入场地设计计划 `verra.design.catalog.venue.plan` 与排序 `verra.design.catalog.venue.order` 并进入 `/design?category=venue`，设计页直接将这些灵感带入设计框；面板中已加入的标签标记为不可重复选择，关闭按钮、遮罩或 Esc 带动画关闭面板；静态类别以两列圆角方图卡片展示，图下为白色名称与灰色英文副标题或“筹备中”。点击搜索展开类别搜索框，静态分组按中英文名称过滤，数据分组以搜索词请求接口；分组标签支持切换展示范围。每个静态分组超过两行时默认展示前两行（2 列共 4 张）卡片并提供“展开更多/收起”，各分组折叠状态互相独立；点击“收起”后依据固定顶栏高度计算目标位置并以平滑滚动（尊重 `prefers-reduced-motion`）将对应分组标题锚定在顶栏下方；数据分组（场地或其余板块目录分组）保持虚拟滚动，不参与折叠。筛选按钮仅在“全部”与数据分组标签显示，带已选数量角标，点击打开 `app/listing/components/listing-filter.tsx` 底部筛选抽屉。其余六个板块（婚礼团队、花艺、礼服、摄影、酒水、旅拍）复用同一模式，各自配置横幅文案、灵感面板标题/提示/关闭文案与推荐卡片、空态与错态文案以及筛选底部按钮文案。

页面按组展示类别卡片，分组标题与英文副标题下以三级标题呈现卡片名称；首图取该类别匹配到的第一条原站封面，无内容时回退到板块主图。读取失败展示“分类暂时无法加载”和重试按钮，不使用本地模拟数据替代。

## 分类定义与匹配

`server/design/categories.ts` 保存纯定义与匹配函数，不直接请求网络；`server/design/catalog.ts` 提供数据加载、60 秒缓存和 `categoryDirectory()`，并让 `directory()`/`designOptions()` 共用 `findStyle()` 规则。既有 21 个风格标识与中文标题保持不变，继续用原有关键词正则匹配以保证兼容；新增类别按原站字段匹配，并对字段标签去掉多余空白后匹配：

- 场地：类型匹配 `venue_types` 中文标签；“场地”分组不再使用国家规则，改由原站 `destinations` 接口实时读取场地。
- 婚礼团队：专长匹配 `specialties`。
- 花艺：花束分类匹配 `category`；工作室服务匹配 `specialties`。
- 礼服：系列匹配 `category` 标识；廓形匹配 `highlights`。
- 摄影：风格匹配 `photo_styles`。
- 酒水：类型、产区、年份匹配 `tags.type`、`tags.region`、`tags.vintage`，法国产区兼容原站法文子产区名。
- 旅拍：主题匹配 `tags`。

2026-12-19 用户确认分类与筛选不需要“国家”维度，已移除婚礼团队、花艺、摄影、旅拍的国家分组及其匹配规则，不提供国家类别入口。

类别分组（中英文与标识）：

| 板块 | 分组 | 类别（标识） |
| --- | --- | --- |
| 场地 | 类型 | 草原与草坪(meadow)、教堂(chapel)、城堡(castle)、庄园(estate)、酒店(hotel)、花园(garden)、历史建筑(historic)、海滨(seaside)、酒庄(winery)、度假村(resort)、别墅(villa) |
| 场地 | 场地 | 场地(destination)，由 `GET /api/design/destinations` 分页读取原站场地，无静态类别规则 |
| 婚礼团队 | 专长 | 奢华婚礼(luxury)、私密婚礼(intimate)、庄园婚礼(estate)、城堡(castle)、海滨(seaside)、目的地(destination)、极光(aurora)、托斯卡纳(tuscany)、阿马尔菲(amalfi) |
| 婚礼团队 | 团队 | 团队(catalog)，由 `GET /api/design/listing/wedding-team` 分页读取原站团队 |
| 花艺 | 花束与花礼 | 混合花束(mixed-bouquet)、夏季花束(summer)、玫瑰花束(roses)、花艺师精选(curated)、花卉与礼物(gifts)、花艺摆件(arrangement)、绿植(plants) |
| 花艺 | 花艺工作室 | 奢华花艺(luxury-floral)、可持续花艺(sustainable)、婚礼策划(planning)、定制花艺装置(installation)、当日配送(delivery)、日常花束(daily) |
| 花艺 | 花艺 | 花艺(catalog)，由 `GET /api/design/listing/flowers` 分页读取原站花束与工作室 |
| 礼服 | 系列 | Atelier 系列(atelier)、White 系列(white)、Couture 高定(couture)、Bridal Alchemy(bridal-alchemy)、Gemini(gemini)、Alma de Oro(alma-de-oro)、Amore in Fiore(amore-in-fiore)、Endless Styles(endless-styles)、Miami Bliss(miami-bliss)、Maison Blanche(maison-blanche)、Veils 头纱(veils) |
| 礼服 | 廓形 | 鱼尾裙(mermaid)、直筒裙(sheath)、蓬蓬裙(ball-gown)、A 字裙(a-line) |
| 礼服 | 礼服 | 礼服(catalog)，由 `GET /api/design/listing/dresses` 分页读取原站礼服 |
| 摄影 | 拍摄风格 | 纪实叙事(documentary)、自然光(natural-light)、复古胶片(vintage-film)、电影感(cinematic)、情感叙事(emotional)、编辑式美学(editorial)、目的地婚礼(destination)、私密婚礼(elopement) |
| 摄影 | 摄影 | 摄影(catalog)，由 `GET /api/design/listing/photography` 分页读取原站摄影师 |
| 酒水 | 酒款类型 | 红葡萄酒(red-wine)、白葡萄酒(white-wine)、香槟(champagne)、甜葡萄酒(sweet-wine)、桃红葡萄酒(rose-wine) |
| 酒水 | 产区 | 法国、西班牙、意大利、新西兰(new-zealand)、澳大利亚(australia)、葡萄牙、英国、美国(united-states)、阿根廷(argentina)、德国、希腊、匈牙利(hungary) |
| 酒水 | 年份 | 2025、2024、2023、2022、2021、2020、2019、2018、2017、2016、2014、NV |
| 酒水 | 酒水 | 酒水(catalog)，由 `GET /api/design/listing/wine` 分页读取原站酒水 |
| 旅拍 | 拍摄主题 | 湖畔(lakeside)、宫殿(palace)、海岛(island)、城堡(castle)、教堂(church)、世界遗产(heritage)、中世纪(medieval)、巴洛克(baroque)、城市地标(landmark)、自然奇观(nature)、阿尔卑斯(alps)、极光(aurora) |
| 旅拍 | 旅拍 | 旅拍(catalog)，由 `GET /api/design/listing/travel-photo` 分页读取原站旅拍目的地 |

除场地外，每个板块末尾的数据分组 `items` 为空且 `source` 为 `catalog`，不参与静态类别匹配规则与“筹备中”判断，由原站目录接口实时读取；数据分组保留在既有静态分组之后，不改变既有分组索引与 `findStyle()` 兼容。

类别有匹配内容时卡片链接 `/design?category=<板块>&style=<类别>` 并显示 `DesignPending` 骨架；无匹配内容时仍展示卡片并标记“筹备中”，不提供链接。

## 目的地接口与虚拟滚动

`server/design/destinations.ts` 只保存纯映射、搜索归一化、筛选与分页规则；`server/design/catalog.ts` 的 `destinationPage()` 从原站 `crawled-venues` 读取全部场地，沿用 60 秒 `createCache` 缓存并在 `PUBLIC_CACHE_DISABLED=1` 时直连。`app/api/design/destinations/route.ts` 提供 `GET /api/design/destinations`：`page` 默认 1 且不超过 100000、`pageSize` 默认 20 且范围 1–40、`q` 去除首尾空白且不超过 100 字符，重复的 `country` 与 `venueType` 去除首尾空白并去重，单值不超过 60 字符且每类最多 30 项，非法参数返回 400，原站不可用返回 502；成功响应 `{ items, page, pageSize, total, hasMore, facets }`，保留原站顺序，过滤缺少 `slug`、名称或有效 `/uploads/` 封面图的记录。每项映射 `slug`、`name`、`nameEn`、`country`、`countryEn`、`region`、`city`、`cityEn`、`tagline`、`cover`、`venueTypes`、`capacity`、`price`、`priceUnit` 与 `source`（原站 `/destinations/<slug>`）。搜索在名称、国家、地区、城市、标语与场地类型上进行，忽略大小写、重音符号与空白；同一筛选维度内多选按任一命中、跨维度及搜索取交集，`facets.countries` 与 `facets.venueTypes` 按关键词匹配范围的场地数量降序（并列保持原站顺序）返回完整选项与计数。接口保留 `country` 查询参数与 `facets.countries` 以兼容既有调用，页面流程仅使用场地类型筛选（见 2026-12-19 用户确认）。

场地列表的“场地”分组由通用组件 `app/listing/components/listing-grid.tsx`（场地模式）渲染：两列网格按测得的列宽计算固定行高，容器总高度由接口 `total` 决定，只绝对定位渲染视口附近的行并保留一行 overscan，未加载行显示占位；监听窗口滚动、尺寸变化与容器 `ResizeObserver`，以 `requestAnimationFrame` 合并更新。渲染窗口末端到达已加载行数时请求下一页并去重追加；搜索输入防抖 160ms，与场地类型的 `venueType` 组合为查询键（不发送 `country` 参数），变化时以第一页重新请求、重置已加载页并通过 `AbortController` 取消旧请求，配合 `publicAsset()` 兼容部署前缀；响应中的接口筛选项与总数回传给 `section-listing.tsx`。顶部筛选抽屉（`app/listing/components/listing-filter.tsx`）采用浅色面板，仅列出场地类型选项、计数和选中态（不展示国家筛选），切换即生效并显示“清除全部”，底部按钮显示当前总数，打开时锁定背景滚动并支持遮罩与 `Esc` 关闭。卡片只展示封面与名称，不展示任何描述与价格；点击卡片打开 `app/listing/components/listing-detail.tsx` 底部详情抽屉，沿用设计页 `app/design/components/design-detail.tsx` 的交互结构、原有浅色色调（白底、黑色主按钮）与 `useChapel`/`Gallery`/`ChapelInfo` 详情内容，通过 `GET /api/design/catalog/venue/<slug>` 读取轮播照片、描述、场地特色、地点与图集；底部按钮为“开始设计”，点击携带场地标识 `venue=<slug>` 进入 `/design?category=venue`。设计页读取 `venue` 参数后按标识从当前场地目录匹配该场地，直接将其加入设计框（写入场地选择与排序并展开编排区，已存在时不重复添加），随后用 `window.history.replaceState` 清理地址中的 `venue` 参数，刷新后仍保留已选结果。

## 通用板块目录接口与虚拟滚动

`server/design/listings.ts` 只保存纯映射、搜索归一化、筛选与分页规则，不进行运行时相对导入；`server/design/catalog.ts` 的 `catalogListing()` 将 `sectionCatalogs[category].groups` 与 `entries(category)` 传入规则模块，沿用 `entries()` 的 60 秒缓存并在 `PUBLIC_CACHE_DISABLED=1` 时直连。`app/api/design/listing/[category]/route.ts` 提供 `GET /api/design/listing/<category>`：仅接受除场地外的合法板块，否则 404；`page` 默认 1 且不超过 100000、`pageSize` 默认 20 且范围 1–40、`q` 去除首尾空白且不超过 100 字符；对每个含静态类别的分组按分组标识读取重复参数值，去除首尾空白并去重，单值不超过 60 字符且每组最多 30 项，非法参数返回 400，原站不可用返回 502；成功响应 `{ items, page, pageSize, total, hasMore, facets }`，保留原站顺序，过滤缺少标识、名称或封面的记录，每项映射 `slug`、`name`、`nameEn`、`country`、`feature`、`tagline`、`cover`，其中 `slug` 使用设计目录既有卡片标识（含花束 `bouquet-` 前缀与酒水 `productId`）。搜索在名称、英文名、国家、标语、特征与关键词上进行，忽略大小写、重音符号与空白；同一分组内多选按任一命中、跨分组及搜索取交集，未知分组参数忽略；`facets` 为按分组定义顺序排列的数组 `[{ key, title, english, options: [{ value, label, count }] }]`，基于关键词匹配范围统计各分组类别命中数量，仅保留出现项并按数量降序（并列保持分组定义顺序）。目录列表组件 `app/listing/components/listing-grid.tsx` 复用场地分组的虚拟滚动、分页去重、防抖搜索与请求取消逻辑，场地模式仅取场地接口返回的 `venueTypes` 作为筛选组（不展示或发送国家筛选），目录模式兼容通用接口的 `facets` 数组并过滤 `country` 分组；`listing-filter.tsx` 以浅色面板按接口返回的分组标题与选项渲染多选抽屉（不展示国家分组）并显示角标、已选数量、清除全部与底部查看结果按钮（场地保持“查看 N 处场地”文案，其余板块为“查看 N 项结果”）；`listing-detail.tsx` 复用 `ChapelInfo` 与 `useChapel` 读取 `/api/design/catalog/<category>/<slug>`，保持浅色详情面板与“开始设计”按钮，点击后携带 `venue=<slug>` 进入 `/design?category=<category>`，设计页沿用既有场地参数逻辑将该标识加入对应板块设计计划与排序，重复进入不叠加并清理地址参数。其余六个板块的数据分组标签分别为团队、花艺、礼服、摄影、酒水、旅拍，静态分组分类卡片继续链接到 `/design?category=<板块>&style=<类别>`。

## 数据观察

2026-12-19 实测原站记录数：场地 146、团队 57、花艺店铺 4 与花束 46、礼服 369、摄影 83、酒水 66、旅拍 440。按上表匹配各板块类别均有内容，仅酒水 2018 年份当前为空，用于验证“筹备中”状态；页面每次仍从原站查询，记录数仅为当次观察。

## 删除旧页面与保留契约

删除旧 `/listing` 场地列表页实现（`app/listing/listing-page.tsx` 原实现、旧 `page.tsx`、`components/style-hero.tsx`、`components/style-picker.tsx`、`public/listing/ai-sparkle.gif` 与 `ai-sparkle.png`），删除 `/styles` 风格目录页（`app/styles/**`）及对应测试 `test/styles.test.mjs`、`test/styles-data.test.mjs`。`package.json` 移除 `directory.less` 编译与样式监听，`jest.config.cjs` 用 `test/listing.test.mjs` 取代分类与 styles 用例。原 `app/categories/[section]` 路由与目录删除，原 `/styles` 回退分支移除。

GraphQL 服务端 `listingStyles`、`listingVenues` 及其公开文档示例保留，避免破坏已发布 API 并通过 CI 的 schema 破坏性变更检查；页面流程文档改为 `/listing?category=<板块>` 与原站分类目录说明。

## 首页与兼容

`utils/design-sections.ts` 为七个板块补充分类标识；`app/home/components/home-hero.tsx` 所有板块标题“查看更多”统一指向 `/listing?category=<category>`，`style-list.tsx` 横滑末尾 All Styles 指向同一路径并移除 `/styles` 分支。首页风格卡继续指向 `/design?category=<板块>&style=<风格>`。

## 验证

- 单元测试覆盖分类定义完整性、既有风格兼容、各板块字段匹配、空类别回退、目的地参数校验、场地类型筛选（目的地接口保留国家参数与 `facets.countries` 兼容）及筛选项计数、字段映射、无效记录过滤、分页与中英文重音无关搜索；通用板块目录覆盖参数校验、字段映射、无效记录过滤、分页、中英文重音无关搜索、多组筛选与 `facets` 计数排序、分类分组与 `facets` 不含国家维度且 `country` 参数按未知参数忽略，以及六个板块末尾的数据分组定义。
- 浏览器测试覆盖七个列表页的状态码、标题、分组、响应式无横向溢出、卡片进入对应设计页、空类别“筹备中”、缺省或非法板块重定向、旧 `/listing?style=` 参数不再展示旧风格列表、`/styles` 与 `/categories` 返回 404、返回首页锚点与首页入口跳转；其余六个板块另覆盖深色模式与固定顶栏、各自横幅文案与灵感面板（推荐卡片、默认板块主图、加入编排后带入对应板块设计框）、静态分组独立折叠与收起平滑锚定、数据分组分页加载与虚拟滚动、按板块分组维度的浅色筛选抽屉（不展示国家分组、请求参数、角标与清除全部）与搜索、详情抽屉及“开始设计”自动带入对应板块设计框并持久保存；场地列表页另覆盖深色背景、固定顶栏、顶部横幅“您最想去哪办婚礼”打开与设计页同款灵感输入面板（标题“您的场地灵感”、底部输入框占位文字“您最想去哪儿办梦中婚礼”、无动图与推荐目的地卡片横向飞入后合拢叠加成堆并最终上移、底部在卡片动画结束后淡入展示提示文案“您最想去哪儿办梦中婚礼”的动画、打开与收起时面板与推荐卡片一起动画，发送想法或点击推荐卡片解析后以设计页同款默认图片卡片展示并确认“加入编排”后进入 `/design?category=venue` 且灵感直接出现在设计框并持久保存）、分组切换、类别搜索、展开更多与收起平滑锚定到类型分组标题，以及“场地”分组接口分页加载与虚拟滚动（仅渲染可见卡片、滚动触发下一页、搜索重置、浅色筛选抽屉仅按场地类型请求接口且不展示或发送国家筛选、角标与清除全部）；点击场地卡片打开与设计页一致的浅色详情抽屉（读取场地详情接口、轮播、描述、场地特色、地点、图集、关闭与“开始设计”）；从具体场地点击“开始设计”后自动将该场地带入设计框并持久保存，重复进入不重复添加且地址参数已清理。
- Smoke 测试覆盖 `GET /api/design/destinations` 的分页连续性、末页 `hasMore`、关键词过滤、场地类型筛选（保留接口国家参数与 `facets.countries` 兼容）、筛选项返回、原站封面/详情字段，以及非法分页与筛选参数返回 400；通用板块目录覆盖 `GET /api/design/listing/<category>` 的分页连续性、末页 `hasMore`、`facets` 返回且不含国家分组、未知 `country` 参数忽略、关键词过滤、按 `facets` 选项筛选、原站封面与详情字段、非法参数返回 400 以及未知或场地板块返回 404。
- 串行在根路径与 `NEXT_PUBLIC_BASE_PATH=/verravoile` 下执行完整 `npm test`，并运行 `npm run spec:check`。
