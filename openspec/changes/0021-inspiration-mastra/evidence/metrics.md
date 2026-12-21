# 0021 指标对比与回退演练（任务 5.2）

2026-12-22，脱敏证据。阈值（design §4）：关键场景全过、零越权/零重复写入/零超预算、成功率不低于基准、平均外调次数与 P95 增幅 ≤10%；样本不足不宣称达标。

## 1. 业务编排基准（离线回放，引擎无关）

test/mastra-replay.test.mjs 对当前工作树回放 15 场景×七板块（evidence/replay-baseline.json）：
- 成功率 1.0（15/15，含预期失败场景 dresses-bad-json 正确拒绝）。
- 平均外调次数 2.13（intent+cards 为主，目录足够/目的地/城市零搜索，地标 +search，缺图 +images）。
- P95 9ms（离线受控响应，仅业务逻辑耗时）。
- 零越权（跨板块 catalogId 被拒）、零重复写入（service 并发同请求 mentions=1）、零超预算（每场景 ≤maxCalls）。
- plan.ts 编排逻辑旧新一致，外调次数由业务分支决定，Mastra 仅替换传输层 → 平均外调次数增幅 0%。

## 2. 传输层同 prompt 对照（受控真实请求）

test/mastra-compare.mjs，intent 同 prompt 5 对共 10 次真实调用（evidence/transport-compare.json）：
- 旧直连：mean 1339ms，P95 1836ms，成功率 1.0。
- Mastra 路由：mean 1259ms，P95 1539ms，成功率 1.0。
- 单次开销：mean -80ms（Mastra 均值略快），P95 335ms，max 335ms。
- 请求级估算：典型请求 intent+cards 两次文本外调 + search + images，总耗时约 28s（cards 单样本 20s 主导）；最坏 +2×335ms≈0.67s → 增幅约 2.4% < 10%。均值开销为负 → 平均耗时不增。
- 样本量有限（intent 5 对、cards/search 各 1 见 mastra-live.json），不宣称大样本达标；生产分批后以真实流量 journalctl 步级耗时复核 P95。

## 3. 能力与用量（evidence/mastra-live.json，6 次真实调用）

- JSON 对象模式：intent 1905ms（3 关键词）、cards 20084ms（4 张 concept）✓。
- 专用搜索 responses SSE：6179ms，9 条 https 来源，256 tokens ✓。
- 模型驱动工具调用：supported=true，finishReason tool-calls（应用仍按设计用应用驱动只读工具，模型驱动能力备录）✓。
- 中途取消：AbortError 传播，无重试 ✓。
- 停止条件：schema 失败即停不重试；http 非 2xx 即停不切引擎；取消即停后续付费调用。

## 4. rules 模式回退演练（前缀预览 127.0.0.1:3045/verravoile）

INSPIRATION_MODE=rules 重启预览：
- GET 探测 → {enabled:true,categories:七板块,streaming:false} ✓。
- POST 旧标签请求（无 requestId）"我想要城堡婚礼、湖畔庄园" → {count:2} [200] ✓ 旧契约。
- POST 带 requestId "我想要雪地婚礼" → {count:1} [200] ✓ rules 路径忽略 requestId，零模型调用。
- 旧结果读取：landmark-browser 验证已保存卡片快照跨页 Pad 一致（与模式无关）✓。
- 回退手段：服务器 docker-runtime.env 改 INSPIRATION_MODE=rules 并重启容器即整体回退；或 production.py rollback 到上一镜像（previous 67e94cef 在位）。禁止清空名单作为关闭手段。

## 5. 流式收益评估（任务 4.2，mock 预览零计费）

- SSE 首事件 TTFB 19ms（progress catalog 立即下发），JSON 对照 TTFB≈完整生成等待；真实 qwen 下 JSON 需等 20-30s，SSE 进度即时 → 感知延迟收益明确。
- 事件顺序 catalog→plan→photos→唯一 result 终态；终态 JSON 与 JSON 模式逐字段一致（同卡片 id）。
- 响应头 text/event-stream + cache-control:no-store + x-accel-buffering:no（Nginx 默认 proxy_buffering on，逐响应关闭缓冲）。
- 本地 next start 直连无代理缓冲问题；生产 Nginx 缓冲待启用流式时公网首事件复核。
- 决策：生产保持 INSPIRATION_STREAMING 关闭（独立门控，不阻塞 JSON 试点）；收益与启用前提记录在案。

## 6. 待生产复核

部署后按场地→花艺→其余五板块分批，每批从 journalctl 提取 inspiration 步级耗时/调用次数/错误分类，与部署前旧引擎日志同组对比成功率、平均外调量、P95；核对 inspiration_budget 当日计数与费用。证据追加到本文件与 PROGRESS。