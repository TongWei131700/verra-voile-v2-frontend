import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import * as scheduler from './scheduler';

export type ExecutorContext = {
  runId: string; signal: AbortSignal;
  checkpoint: (patch: Record<string, unknown>) => Promise<unknown>;
  spendPage: () => Promise<boolean>;
  spendModel: () => Promise<boolean>;
};
export type Executor = (task: Record<string, any>, ctx: ExecutorContext) => Promise<Record<string, unknown>>;

// 独立执行器循环：浏览器关闭不影响执行；租约心跳失效即中止，不重复写卡。
export async function runWorker(pool: Pool, opts: {
  executor: Executor; signal: AbortSignal; tickMs?: number;
  now?: () => Date; sleep?: (ms: number) => Promise<void>; workerId?: string;
}) {
  const now = opts.now ?? (() => new Date());
  const sleep = opts.sleep ?? (ms => new Promise<void>(r => setTimeout(r, ms)));
  const workerId = opts.workerId ?? randomUUID();
  let active = 0;

  const runOne = async (claimed: scheduler.Claimed, config: scheduler.Config) => {
    const { task, runId } = claimed;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      const beat = await scheduler.heartbeat(pool, task.id, task.lease, now()).catch(() => null);
      if (!beat) controller.abort();
    }, Math.max(1000, opts.tickMs ?? config.tickMs));
    const ctx: ExecutorContext = {
      runId, signal: controller.signal,
      checkpoint: patch => scheduler.checkpoint(pool, task.id, task.lease, patch),
      spendPage: () => scheduler.spendPage(pool, now(), config.pageLimit),
      spendModel: () => scheduler.spendModel(pool, now(), config.modelLimit),
    };
    try {
      const summary = await opts.executor(task, ctx);
      controller.signal.throwIfAborted();
      await scheduler.finishTask(pool, task.id, task.lease, { state: 'done', now: now(), summary });
    } catch (error) {
      const code = error instanceof Error ? error.message : 'unknown';
      if (controller.signal.aborted) return; // 暂停/取消/租约过期：不得写入
      if (code === 'limit') await scheduler.retryTask(pool, task.id, { now: now(), budgetExhausted: true });
      else if (code === 'rate-limited') await scheduler.retryTask(pool, task.id, { now: now(), retryAfter: (error as any).retryAfter || undefined });
      else {
        const retried = await scheduler.retryTask(pool, task.id, { now: now() });
        if (!retried) await scheduler.finishTask(pool, task.id, task.lease, { state: 'failed', error: code, now: now() });
      }
    } finally {
      clearInterval(timer);
      active--;
    }
  };

  while (!opts.signal.aborted) {
    const plan = await scheduler.getPlan(pool);
    const config = plan.config;
    if (plan.enabled) {
      await scheduler.reclaimExpired(pool, now(), config.leaseTimeout);
      await scheduler.enqueueDue(pool, config, now());
      while (active < config.concurrency && !opts.signal.aborted) {
        const claimed = await scheduler.claimTask(pool, workerId, now());
        if (!claimed) break;
        active++;
        void runOne(claimed, config);
      }
    }
    await sleep(opts.tickMs ?? config.tickMs);
  }
}

// 独立进程入口：随本地开发服务启动（scripts/local-postgres.mjs），不依赖页面轮询。
export async function start() {
  const { writer } = await import('../admin-db');
  const { executeTask, assistModel } = await import('./workflow');
  const { commitCandidates } = await import('./cards');
  const pool = writer();
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  console.info('venue-discovery worker started');
  await runWorker(pool, {
    signal: controller.signal,
    executor: (task, ctx) => executeTask(task, ctx, {
      model: assistModel(),
      commit: async candidates => (await commitCandidates(pool, candidates, { runId: ctx.runId })).created,
    }),
  });
  await pool.end();
}