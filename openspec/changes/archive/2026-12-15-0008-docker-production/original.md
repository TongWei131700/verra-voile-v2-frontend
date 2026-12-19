# 0008 · 欧婚纪 2.0 Docker 生产部署

**状态** 已上线

2026-12-13，已审核同意三项方案。
**更新日期** 2026-12-13

## 目标与范围

把欧婚纪 2.0 的 Next.js 应用打包成 Docker 镜像，通过 GitHub Actions 发布到现有阿里云服务器。线上入口继续使用 `https://www.europewedding.cn/verravoile`，沿用现有 Nginx、证书、PostgreSQL 和生产发布服务。欧婚纪 1.0 继续使用现有部署。业务页面、数据库迁移和 OTA 后台上线分别按各自的 SPEC 执行。

当前流程由服务器根据通过 CI 的 `main` 提交构建产物，再由 `verravoile-2.service` 启动。迁移后由 GitHub Actions 构建镜像，服务器拉取已验收的镜像，通过 Docker Compose 启动。现有流程见 [0002](../2026-12-15-0002-production-preview/original.md) 和 [0006](../2026-12-15-0006-actions-production/original.md)。

## 仓库和服务器改动

| 位置 | 拟变更 |
| --- | --- |
| 应用仓库 | 新增 `Dockerfile` 和 `.dockerignore`。生产 Compose 配置由发布管理仓库维护。提议启用 Next.js standalone 输出，镜像包含运行所需的服务端文件、`public` 和 `.next/static`。保留现有 Less 构建步骤，生产构建写入 `NEXT_PUBLIC_BASE_PATH=/verravoile`。 |
| GitHub Actions | 保留根路径和 `/verravoile` 两组 CI。提议把通过本次镜像验收的产物推到私有 GHCR，记录 Git 提交和镜像摘要，生产按摘要拉取。GitHub Actions 获得该镜像的发布权限，部署任务使用本次 GitHub Actions 的只读短期令牌拉取镜像。 |
| 生产服务器 | 确认 Docker 和 Compose 的版本、磁盘与内存容量，以及容器到现有 PostgreSQL 的连通性。Compose 使用服务端提供的运行配置，应用容器以非 root 用户运行，宿主机仅发布回环端口，配置重启策略、健康检查和资源限制。生产密钥由服务器在运行时注入。 |
| 发布服务 | 延用 GitHub OIDC、授权操作者和 `main` 双路径 CI 的门槛。接收并校验提交与镜像摘要的对应关系，负责候选容器、切流、验收、回滚和发布回执。应用容器的运行配置不包含 Docker 管理权限。 |

镜像构建上下文排除本地依赖、构建缓存、日志及本地环境文件。应用使用现有数据库账号和连接范围。如果数据库当前仅监听宿主机回环地址，审核后先确定容器可用的私有连接方式，再实施生产切换。

Next.js 构建约束参见 [basePath](https://nextjs.org/docs/app/api-reference/config/next-config-js/basePath) 和 [standalone 输出](https://nextjs.org/docs/pages/api-reference/config/next-config-js/output)。

## 发布与回滚

1. 合并到 `main` 后等待两组 CI 通过。人工触发生产工作流，构建镜像，用隔离数据库验证镜像，再将镜像摘要和对应提交交给现有生产发布服务。
2. 发布服务串行执行发布。先在空闲回环端口启动候选容器，检查前缀路由、静态资源和生产数据库只读查询。候选检查通过后，更新 Nginx 中 2.0 对应的上游，经配置检查后平滑重载。
3. 切换后从公网验收 2.0 及旧站入口。候选启动或切流前检查失败时维持当前服务。公网验收失败时，恢复 2.0 的上一上游并再次验收。首发回滚目标为现有 `verravoile-2.service`，后续发布回滚到上一已验收镜像。
4. 提议首发后保留原 systemd 版本和配置至少 7 天。稳定后再决定停用时间。后续至少保留当前和上一已验收镜像及对应配置。发布回执记录 Git SHA、镜像摘要、验收结果与回滚结果。

## 验收标准

- 根路径与 `/verravoile` 的 CI 均通过。通过镜像试跑验证首页、列表、OTA、订单页、GraphQL 读取、静态图标和图片优化。
- 从 OTA 保存配置进入订单汇总，点击逐项编辑返回对应 OTA 选项。用隔离数据库和独立浏览器会话完成操作验收。
- 公网验收 1.0 入口、2.0 首页、OTA 和订单页。核对线上应用提交与镜像摘要，检查容器重启后服务能恢复。
- 演练候选失败和切换后失败两种情况，核对旧入口仍可用，以及工作流是否记录实际验收和回滚结果。
- 通过镜像构建记录与服务器配置核对，确认生产凭据仅在运行时注入。

## 已确认事项

1. 首期只迁移欧婚纪 2.0，使用同一服务器和现有 PostgreSQL。
2. 使用私有 GHCR 保存镜像，保留人工触发生产部署。
3. 首发使用独立端口验收，保留旧 systemd 版本至少 7 天。实际切换窗口在服务器前置检查完成后确定。

## 实施记录

2026-12-13，生产机只读预检确认 CPU 为 x86_64，Docker 和 Compose 尚未安装，PostgreSQL 监听 `127.0.0.1:5432`。首期 Compose 采用 Linux 主机网络，Next.js 继续仅绑定回环端口，容器使用现有数据库的本地连接，无需开放 PostgreSQL 监听地址。首次切换前验证 Docker 网络影响、GHCR 只读拉取、回环端口和 PostgreSQL 可达性。

工作流提供 `image-only` 目标，允许先构建、验收并推送镜像。生产 `docker` 目标使用独立的发布接口，要求发布管理服务先完成升级。`systemd` 在首次切换前继续作为默认目标。

2026-12-13，首次 `image-only` 的 Linux 容器验收通过。GHCR 拒绝向同名公开包推送。生产包名调整为 `ghcr.io/tongwei131700/verra-voile-v2-production`，工作流在推送前后检查该包的公开可见性。原公开包保留现状。

2026-12-13，将目标 GHCR 包调整为 Private。工作流使用授权请求读取包的 `visibility` 字段，推送前后均要求值为 `private`。

2026-12-13，私有包推送与 OTA 浏览器验收已通过，见 [镜像工作流 49070591222](https://github.com/TongWei131700/verra-voile-v2-frontend/actions/runs/49070591222)。生产拉取使用部署任务的 `packages: read` 短期令牌。发布服务通过已验证的 OIDC 请求接收令牌，仅用于当前镜像拉取，Docker 临时凭据文件在拉取结束后清理。

2026-12-13，生产机直接从 GHCR 拉取大镜像层超过四分钟，原 systemd 服务继续提供流量。生产工作流继续向私有 GHCR 推送已验收镜像，并将同一镜像用生产机的公用证书加密后暂存为 GitHub Actions 构建产物。服务器使用本次工作流的只读令牌下载密文，校验上传摘要后在服务器解密，载入后核对镜像 ID 和应用提交。GitHub 保存的是密文，生产私钥仅由服务器 root 读取。

## 生产验收

2026-12-13，欧婚纪 2.0 已切换到 Docker。线上提交为 `7af75d262f0c5ed069b01e91d292560a6793de4a`，镜像摘要为 `sha256:74dd4f9edaf1585b04ad80d8ce7e34b29b2c70ac832b78df9f1b7afe03572fa0`。候选容器先通过独立回环端口验收，再由 Nginx 切换 2.0 流量。公网已确认旧站首页、2.0 首页、OTA、订单页、静态资源和 GraphQL 查询可用。旧 `verravoile-2.service` 作为首发回滚目标继续保留至少七天。[生产部署回执](https://github.com/TongWei131700/verra-voile-v2-frontend/actions/runs/49072989583)

后续手动发布的默认目标改为 `docker`；`image-only` 可用于单独验证及推送镜像。
