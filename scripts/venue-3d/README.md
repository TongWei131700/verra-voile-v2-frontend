# 城堡场景源文件

当前权威源位于真实 web-app 仓库。使用 Node 24、已安装的项目依赖和 Playwright Chromium。模型按米构建，Y 轴向上，首镜朝向负 Z。石材、织物、玻璃、木纹、天空等采用程序纹理。花艺、椅子和植物以 EXT_mesh_gpu_instancing 复用。同一对模型必须用相同源码分别生成两档。

## 拉普吕姆庄园

在以下构建、渲染、安装和验收命令前加 `VENUE=plume`。默认输出为 `.generated/venue-3d/plume`，预览文件为 `local-spaces-domaine-la-plume.json`。只在校验两处空间后安装。使用庄园专属的几何和材质。生成封面时先等标准档加载完成。

[本地婚礼预览](http://localhost:3000/design?category=venue&venue=domaine-la-plume)默认使用玫瑰色傍晚。以相同机位[对照午后日光](http://localhost:3000/design?category=venue&venue=domaine-la-plume&lighting=day)，内外景会同时使用对应时段。保留庄园照片中的建筑辨识特征，露台花门、纱幕、花道、观礼席和厅内双人主桌、花环灯为创意设计。

## 本地构建

在仓库根目录运行。圣洛朗为默认场地，输出到 .generated/venue-3d。制作拉斯卡莱特时，在下列每条命令前加 `VENUE=pascalette`，默认输出到 .generated/venue-3d/pascalette。也可传同一个场地专用的绝对输出目录。

```sh
MESH_DETAIL=light node scripts/venue-3d/build.mjs
node scripts/venue-3d/build.mjs
ALL_VIEWS=1 node scripts/venue-3d/render.mjs
```

前两步写入经过 inspectAsset 验证的 GLB。第三步在隔离的 Chromium 页面中加载当前播放器模板与本地静态模块，生成横屏、平板竖屏、手机三个封面和 local-spaces.json。先核对 wide、phone、portrait、1 到 4 的画面，检查控制台和生成日志中的实际画质。若渲染设备仅支持轻量版，还需在支持标准版的设备复核。

## 本机预览

仅在需要更换本机预览时运行安装命令。以下文件名为圣洛朗默认值，拉斯卡莱特使用同目录的 local-spaces-chateau-de-la-pascalette.json。保留原文件和旧指针，写入新资源后才切换 ~/Library/Application Support/VerraVoile/scene-objects/local-spaces.json。不会写入 manifest.json。回退时用安装日志指明的 .local-spaces-*.json 还原该指针并重新打开设计页。

```sh
node scripts/venue-3d/install.mjs
node scripts/venue-3d/review.mjs
```

review.mjs 需要本地开发服务运行在 localhost:3000。它检查所选场地的桌面、模拟移动、轻量模式和往返，保存截图并统计漫游时的 WebGL 帧提交。审美按 [统一标准](../../docs/3D_QUALITY_STANDARD.md) 单独复核。

## 复用边界

geometry.mjs 负责几何和 GLB 编码，textures.mjs 负责贴图。decor.mjs 和 garden.mjs 只用于圣洛朗。拉斯卡莱特使用 pascalette- 前缀的独立建筑、花艺、材质与光照。exterior.mjs 和 interior.mjs 及对应的 pascalette- 前缀文件保留各自的建筑、相机和专属布置。增强光影使用 public/design/3d/local-atmosphere.js，依赖当前播放器暴露的场景及 Three.js 模块。升级播放器后复核模块导出和渲染。安装与验收脚本按 venue.mjs 的场地配置运行。其他场地按相片独立制作。只共享底层工具。

## 拉斯卡莱特本地试灯

本机拉斯卡莱特设计页默认显示夜间庭院，与 `&lighting=night` 相同。可加 `&lighting=day` 或 `&lighting=dusk` 对比白天和傍晚。场地布置是独立的婚礼构想。内景光线和发布清单不受影响。在项目根目录运行 `VENUE=pascalette LIGHTING=dusk node scripts/venue-3d/review.mjs /private/tmp/pascalette-dusk`，夜景时将两个 dusk 都改为 night。
