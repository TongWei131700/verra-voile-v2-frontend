## Context

运营需要维护已有场地和配置。

## Goals / Non-Goals

管理既有 OTA 详情和配置，保留版本校验及审计。 迁移沿用原范围，未完成事项见 tasks.md。

## Decisions

# 0007 · OTA 数据管理后台

2026-12-12，已确认配置模块和场地详情全部纳入后台。后续扩展可编辑数据时同步维护后台。

- 后台管理配置模块、卡片、场地基本资料、介绍、特色、地址、链接、封面、头像及图集。场地路由标识固定，国家名称随国家代码读取。
- 管理员保存时服务端校验字段，使用带版本检查的事务更新 PostgreSQL 并写入审计记录。失败时保留旧数据。
- OTA 查询按请求读取数据库。改动保存后，线上下一次读取即生效，无需发布代码。
- 管理端写入使用独立数据库连接。首次上线先执行迁移，为公共账号授予配置表读取权限，再配置仅具备必要权限的写入账号和管理员密码。测试和预览只连接隔离数据库。

## 运行配置

- 后台入口为 `/admin/ota`，部署带前缀时使用 `/verravoile/admin/ota`。设置 `APP_ORIGIN` 为部署站点的 HTTPS origin，并通过服务环境设置随机生成的 `OTA_ADMIN_PASSWORD`（至少 16 字符）和 `OTA_ADMIN_DATABASE_URL`。
- 公共数据库账号新增 `ota_configuration` 的 SELECT 权限。编辑账号需要 `ota_configuration` 的 SELECT/UPDATE、`ota_admin_audit` 的 SELECT/INSERT 和身份序列权限、`countries` 的 SELECT，以及 `venues`、`venue_ota_details`、`venue_ota_media` 的 SELECT。另授予 `venues` 的 `name`、`original_name`、`country_code` 列 UPDATE，详情表的 UPDATE，以及媒体表的 INSERT/DELETE。
- 图片填写现有站内资源路径或欧婚纪已托管的图片链接。国家字段选择数据库中已有的代码。后台编辑已有 OTA 场地，场地路由和发布状态维持现有数据流程。
- 管理员看到最近十次修改的版本和保存时间。审计数据保留前后快照。保存遇到并发冲突时重新载入最新版本后再编辑。

## 本地验收

2026-12-12，使用隔离 PostgreSQL 验证管理员登录、修改配置模块和场地详情、写入审计、拒绝无效图片和拒绝过期版本。通过前缀部署的 26 项回归测试。浏览器验证了配置模块保存和场地详情表单切换。生产环境待执行迁移并配置管理员凭据与数据库写入权限。

## Risks / Trade-offs

后台及独立写入账号，生产配置尚待核验。实施和回退时按原始记录核对数据兼容性与双路径行为。
