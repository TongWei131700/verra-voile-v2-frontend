# 0010-public-cache

## Why

重复查询公开目录需要多表关联和聚合。

## What Changes

引入有界进程缓存，使用数据库事务版本使旧结果失效。

## Capabilities

### New Capabilities

- `public-cache` 公开数据缓存

### Modified Capabilities

无。

## Impact

新增 004 迁移及进程内缓存，不引入 Redis。审核与交付依据见[原始记录](../../../SPEC/0010-public-cache.md)。
