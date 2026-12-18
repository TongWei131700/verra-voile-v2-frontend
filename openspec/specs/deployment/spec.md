# deployment Specification

## Purpose

独立发布和回退欧婚纪 2.0。明确根路径与部署前缀的持续集成要求，约束手动发布的来源和容器流量切换时机，避免候选版本影响旧站和当前可用版本。

## Requirements

### Requirement: 双路径验证
系统 SHALL 在根路径及 /verravoile 下验证应用。

#### Scenario: 双路径验证的验收
- **WHEN** 合并或准备发布
- **THEN** 两个路径的 CI 均须通过，链接和静态资源须适配部署前缀。

### Requirement: 手动发布
系统 SHALL 仅从通过 CI 的 main 提交手动发布 2.0。

#### Scenario: 手动发布的验收
- **WHEN** 选择默认 docker 发布目标
- **THEN** 核验发布身份和提交，候选容器通过独立端口检查后才切换 2.0 流量。

### Requirement: 部署隔离
系统 SHALL 保留旧站和回退能力。

#### Scenario: 部署隔离的验收
- **WHEN** 候选容器未通过验收或选择 image-only
- **THEN** 不切换对外流量，旧站继续服务。
