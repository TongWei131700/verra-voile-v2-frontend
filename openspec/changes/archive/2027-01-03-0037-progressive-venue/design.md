# 拉斯卡莱特分段加载设计

## 保留原画面和操作

- 仅为本机拉斯卡莱特的两处空间配置传输包。先用当前屏幕比例的现有封面，接着显示真实三维场地。用户按原来的方式拖动和切换机位。
- 预览采用目标档位完整的网格、植被实例、材质参数和灯光，仅将 PNG 临时缩至最长边 64 像素。下载原图时保留三维场景。更新时沿用材质、相机、手势和渲染循环，刷新阴影。图像解码不兼容时用已还原的内存模型让原加载器接管。
- 省流量、低内存、低图形能力设备只加载轻量网格，保留原轻量画质。通过播放器现有就绪回调补完贴图。不会升级成标准几何。

## 传输与兼容

仅处理本项目生成器的内嵌 PNG 布局。对两档 GLB 分别替换图片，保留字节位置，按原整数位宽差分三角形索引并 gzip。共享包采用各张原图长度的 32 位小端序数组及原始图片字节区。构建时还原后与输入的两个 GLB 分别逐字节比对，并校验两档预览。两空间为同一套贴图生成同一内容键。

`model.stream` 是可信场景清单里的可选字段，包含 base、lite 和 textures 三个按 SHA-256 命名的资源。后台普通表单不能上传传输包，更换 GLB 时丢弃旧关联。场景 API 不暴露内部传输配置，播放器只解析当前空间的资源。磁盘、原有 OSS 路径和管理员预览沿用现有的权限与缓存策略。

支持分段的页面通过 import map 接入可选的加载模块。保留生成的查看器和原两档文件。更新播放引擎指纹时同步核对 player.ts 的资源提示、import map 和 progressive-hall.js 的原模块导入。无模块映射、无解压或无安全摘要能力时使用原流程。首包损坏回落到原 GLB，原图包失败则停留在可拖动预览。正式档在浏览器中核对原 GLB 摘要再替换贴图。

## 复现与回退

从真实仓库操作，输出目录位于 Git 工作区外。使用已安装的原始双空间选择文件，先在新目录打包和校验。确认后用原有安装脚本切换本地指针。脚本保留旧配置备份，无须改动发布清单。回退时恢复本次安装前的选择文件，保留原图和两档原始 GLB。

```sh
VENUE=pascalette node --experimental-transform-types scripts/venue-3d/pack.mjs "$out"
VENUE=pascalette node --experimental-transform-types scripts/venue-3d/install.mjs "$out"
VENUE=pascalette node scripts/venue-3d/review.mjs "$out/review"
node scripts/venue-3d/review-stream.mjs "$out/mouse"
TOUCH=1 node scripts/venue-3d/review-stream.mjs "$out/touch"
```

约一秒为体验目标。计量三维播放器从打开至可见并允许操作的时间、完整画质时间、实际网络字节和跨空间复用。与真实手机、外网及线上访问区分记录。
