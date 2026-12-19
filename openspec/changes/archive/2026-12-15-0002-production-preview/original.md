# 0002 · 2.0 生产预览及发布流程

**状态** 预览已上线
**更新日期** 2026-12-07

## 部署范围

[2.0 线上预览](https://www.europewedding.cn/verravoile)部署于阿里云杭州实例。复用现有 HTTPS 站点，只匹配 `/verravoile` 和 `/verravoile/` 子路径。域名、证书和旧应用沿用原配置。Next.js 在构建时配置 `NEXT_PUBLIC_BASE_PATH=/verravoile`，页面、静态资源和图片优化都走同一前缀。去掉该构建变量可生成独立域名所需的根路径版本。

2.0 由 `verravoile-2.service` 管理，绑定 `127.0.0.1:3100`。服务使用 systemd 动态用户和独立缓存，并配置内存上限与较低的 CPU 权重。发布目录为 `/opt/verravoile-2/releases/4785b82d955c`，运行版本由 `/opt/verravoile-2/current` 指向。此次范围为前端。咨询清单采用现有的前端回退机制，未来按单独后端地址接入。

## 验收

- 本机根路径和 `/verravoile` 构建各通过 5 项测试。Ubuntu 服务器通过依赖安装、带前缀的构建和测试。
- 新进程启动后先验证回环地址，再对现有 Nginx 执行配置检查和平滑重载。
- 旧站首页与目的地路径的响应在重载前后逐字节一致。公网验证旧站两个页面、2.0 首页、草原风格页、我的婚礼、CSS 和优化后的首屏图片均返回 HTTP 200。

## CI/CD

日常生产发布使用 [GitHub Actions 手动入口](../2026-12-15-0006-actions-production/original.md)。以下流程保留历史发布和独立回滚参考。

### 版本与分支

1. 日常开发使用 `daily/MAJOR.MINOR.PATCH`，例如 `daily/0.0.1`。提交并推送当前分支，CI 通过后合入 `main`。
2. 发布时从 `main` 选定经过测试的提交，记录提交 SHA 和部署版本。生产发布继续由人工触发，日常发布只切换 2.0 的 `current`，只重启 2.0 服务。每次发布后检查新站与旧站，检查失败时回滚并继续使用当前开发分支。
3. 发布成功且验收通过后，在本机同步 `origin/main`，从已发布的提交创建下一个 `daily/*`。默认只递增修订号，例如 `daily/0.0.1` → `daily/0.0.2`。需要调整主版本或次版本时显式选定版本。分支先在本地创建，开始协作时再推送。

在工作区干净且部署回执已确认的情况下，例如从已发布的 `0.0.1` 开始下一轮开发：

```bash
git fetch origin main
git merge-base --is-ancestor "$DEPLOYED_SHA" origin/main &&
  git switch -c daily/0.0.2 "$DEPLOYED_SHA"
```

`DEPLOYED_SHA` 使用发布记录中的完整提交 SHA。GitHub Actions 运行 CI 检查，本机执行新建分支的步骤。

### 发布实现

- [CI 配置](../../../../.github/workflows/ci.yml)覆盖根路径与 `/verravoile`。在仓库中提交并推送后，GitHub Actions 对 PR 和推送执行 `npm ci`、构建和集成测试。运行结果在 GitHub Actions 中查看。
- 首次发布通过阿里云 Workbench 上传经过校验的发布包，安装和路由脚本放在 [deploy](../../../../deploy/) 目录。后续发布保持人工触发，按版本在独立目录完成构建和测试，切换 2.0 的 `current` 链接后只重启 `verravoile-2.service`。新版本健康检查失败时，切回上一版本并重启 2.0。日常发布无需重载共享 Nginx。
- 后续自动发布可沿用旧站已经采用的签名发布请求模式，给 2.0 单独的发布标识、服务、版本目录和发布权限。部署动作只针对 2.0，应在提交产物通过测试后执行。
- 如需撤回首次预览，从线上虚拟主机配置移除新增的 `include /etc/nginx/snippets/verravoile-2-preview.conf;`，通过 `nginx -t` 后平滑重载，再停用 2.0 服务。首次变更前的配置备份位于 `/var/backups/verravoile-2.MWScNV/vhost.conf`。若之后还有其他站点配置变更，只移除该 include，以保留后续修改。
