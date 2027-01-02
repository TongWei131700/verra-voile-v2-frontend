# 三维场景存储

## 新增与恢复

从 OTA 商品与风格管理进入「三维场景」，选择场地，上传内嵌贴图的 GLB 2.0 和横版封面。可以另传手机轻量模型和手机、竖版封面。在「材质、机位与自动漫游」中调整机位。保存后预览，通过后点击发布。选择历史版本重新发布可回退。撤下场地版本后使用默认场景。默认场景无法撤下。

管理员身份和场地目录沿用现有 OTA。模型、相机和场景版本无需写入 PostgreSQL。原有深海场景沿用程序化绘制，场地映射、机位、图片和试放模型由清单提供。访客接口为 `GET /api/design/scenes?venue=<场地编号>`。清单读取失败返回 503，未配置任何可用版本时返回 404。设计页保留返回浏览入口。

## 开发和备份

本机 `npm run dev` 默认使用主目录下的 `Library/Application Support/VerraVoile/scene-objects`。首次启动可从同级 `scene-bundle` 或 `SCENE_BUNDLE_DIR` 导入。测试使用隔离样例。生产和命令行发布者使用明确的绝对路径。按以下方式导入外部包和导出当前已发布数据。

```sh
export SCENE_STORAGE=disk
export SCENE_STORAGE_DIR="$HOME/Library/Application Support/VerraVoile/scene-objects"
npm run scenes:import -- "$HOME/Library/Application Support/VerraVoile/scene-bundle"
npm run scenes:export -- "$HOME/Library/Application Support/VerraVoile/scene-release-$(date +%Y%m%d%H%M%S)"
```

导入仅新增缺少的场地。导出时新建目录，按指纹校验每个文件，最后写入 manifest.json。手工上传时先上传指纹文件，核验后再上传清单。禁止直接开放或同步工作目录。工作目录包括原始文件、草稿和 .history.json，需独立备份并仅供发布服务读写。建议将导出目录放在工作目录之外，以便区分公开文件和私有备份。只保留一个发布端，命令行同步和 OTA 发布分时执行。

## OSS 和 CDN 接入

在域名验证、私有回源、证书、跨域和缓存测试全部通过后，向 2.0 运行环境注入以下只读配置。只读站点无需 OSS 写入密钥。

```sh
SCENE_STORAGE=oss
SCENE_PUBLIC_URL=https://scenes.verravoile.com/scenes
```

需要在线管理时，给单个发布端挂载含原始文件的持久目录，配置 SCENE_STORAGE_DIR、SCENE_OSS_REGION=oss-cn-hangzhou、SCENE_OSS_BUCKET=verravoile-scenes-prod 和 SCENE_OSS_PREFIX=scenes。仅通过服务器受保护的环境注入 SCENE_OSS_ACCESS_KEY_ID、SCENE_OSS_ACCESS_KEY_SECRET 及临时凭证对应的 SCENE_OSS_STS_TOKEN。发布身份仅需要目标前缀的读写权限。反向代理需支持相应的上传大小和时限。OTA 每个主模型和轻量模型上限各 32 MiB，单张图片上限 8 MiB，整个表单上限 89 MiB。

从完整的本地发布目录初始化线上对象时，设置上述 shell 环境变量后可执行 `npm run scenes:sync`。此操作写入缺失的对象，并向 CDN 核验文件大小。显式追加 `-- --publish` 会替换整份远端清单，执行前备份并核对最新版本。日常按场地增量发布使用 OTA。

## 切换前检查

- 私有桶保持阻止公共访问。直连对象匿名请求应返回 403。只向新场景域名授予所需回源读取权限。
- 只为场景域名添加 CNAME。检查 HTTPS 证书和网站实际来源的跨域 GET、HEAD。多来源时按 Origin 区分响应。禁止修改旧站域名与已有 CDN。
- 将 /scenes/manifest.json 的缓存时间设为零，避免缓存错误响应。按哈希命名的 GLB 和图片可以缓存一年。切换前逐个比对清单内对象的 SHA-256，并在浏览器验证模型、预览和查看详情。
- 若分发服务尚未就绪，保持现有生产版本。出现问题时恢复前一个清单或应用镜像，保留旧资源。

## 场地分段交付

在真实工作区使用 Node 24，设置 `VENUE` 为 venue.mjs 中的场地代号，`out` 指向仓库外的该场地独立输出目录。执行前核对代号和目标目录。

```sh
MESH_DETAIL=light node --experimental-transform-types scripts/venue-3d/build.mjs "$out"
MESH_DETAIL=standard node --experimental-transform-types scripts/venue-3d/build.mjs "$out"
node --experimental-transform-types scripts/venue-3d/render.mjs "$out"
```

完整渲染两处空间后，render.mjs 自动调用 packVenue，验证预览与两档原件、生成压缩包和 local-spaces.json。单独渲染一个空间只供检查。若仅需重打包已装入本机场景库的两处空间，在新目录执行 `node --experimental-transform-types scripts/venue-3d/pack.mjs "$out"`。只有本项目的内嵌 PNG 布局可由此工具自动处理，外来模型需适配后再按相同标准验收。OTA 更换 GLB 会清除过期包关联，须在正式交付前重新生成并校验。

```sh
node --experimental-transform-types scripts/venue-3d/install.mjs "$out"
node scripts/venue-3d/review.mjs "$out/review"
node scripts/venue-3d/review-stream.mjs "$out/drag"
TOUCH=1 node scripts/venue-3d/review-stream.mjs "$out/touch"
```

- 先核对输出目录的两档原件、封面与首镜，再安装并运行实际设计页测试。本机选择文件与发布索引分离。覆盖前保存选择文件，测试过程中不更改线上清单。
- 可信清单的每个 GLB 空间带有 `model.stream`。base 和 lite 是各档位的几何预览，textures 为标准原图，liteTextures 仅在轻量原图不同的时候存在。整套相同按一个键复用，部分相同用两个键分别指向共用图像块和本空间的索引及独有图像块。每个 .bin 按 SHA-256 命名，使用 application/octet-stream。首包内部已压缩，勿再添加 Content-Encoding。
- 先校验并上传新资源，按内容命名的 .bin 沿用静态场景文件缓存策略。核对 CDN 全量文件摘要和官网跨域。通过双路径 CI 后部署兼容播放器。切清单前重读线上指纹，保留默认场景、照片、来源、机位与未修改的配置。只改目标空间的资源关联和版本。切换后核验公开接口、实际播放器、低配与正常缓存往返。出现问题恢复上一份清单，保留旧版资源。

## 场景域名与证书维护

`scenes.verravoile.com` 指向阿里云 CDN，源站为杭州私有桶 `verravoile-scenes-prod`，通过 STS 临时令牌回源。服务角色 `AliyunCDNAccessingPrivateOSSRole` 只绑定 `VerraVoileSceneCdnReadOnly`，仅对 `verravoile-scenes-prod/scenes/*` 允许 `oss:GetObject`。不要使用会扩大读取范围的一键授权。CDN 公开分发该目录中的内容，跨域来源校验只限制浏览器读取，草稿和备份应保留在目录之外。

当前允许的浏览器来源为 `https://www.verravoile.com` 和 `https://verravoile.com`。清单缓存为 0 秒，GLB、WebP、JPG、PNG、BIN 为 365 天。替换资源需更换指纹路径。开发和预览使用本机资源，避免把 localhost 加入生产白名单。

首张独立证书由 Let’s Encrypt 签发，已部署至阿里云 CDN，2027 年 4 月 1 日 23 时 15 分（北京时间）到期。**当前未自动续期**，建议 2027 年 3 月上旬开始办理。后续以 CDN 实际返回的证书为准。证书与主站分离，私钥和 ACME 账号保留在运维机的用户目录，禁止同步到仓库或场景桶。

在原签发机器上使用已有账号和隔离的 Certbot 工具。进入续期窗口后运行以下命令。

```sh
umask 077
base="$HOME/Library/Application Support/VerraVoile/tls/scenes.verravoile.com"
"$base/tools/bin/certbot" certonly --manual --preferred-challenges dns \
  --cert-name scenes.verravoile.com -d scenes.verravoile.com \
  --config-dir "$base/config" --logs-dir "$base/logs" --work-dir "$base/work" \
  --key-type rsa --rsa-key-size 2048
```

1. 依据当次提示为 `_acme-challenge.scenes` 新增独立的 TXT，等公共解析可查再继续。签发完成后只清理本次新增的验证记录。
2. 通过阿里云数字证书管理服务上传该域名的叶证书、中间证书链及配对的私钥。仅替换该场景加速域名的 HTTPS 证书。使用新的实例名称，保留前一实例直到新证书生效。
3. 从公网校验证书有效期、域名和 SHA-256 指纹，再核对清单、资源与官网跨域。单独在本机完成签发不会自动更新 CDN 上的证书。
