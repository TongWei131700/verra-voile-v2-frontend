// 独立场地发现 worker：随本地开发服务启动，不依赖页面轮询。
// 复用测试基建的 TS 扩展名解析钩子（仅本进程生效，不影响 Next 构建）。
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (error.code !== 'ERR_MODULE_NOT_FOUND' || !specifier.startsWith('.') || /\.[a-z]+$/i.test(specifier)) throw error;
      for (const extension of ['.ts', '.mjs', '.js']) {
        if (existsSync(fileURLToPath(new URL(specifier + extension, context.parentURL))))
          return nextResolve(specifier + extension, context);
      }
      throw error;
    }
  },
});

const { start } = await import('../server/discovery/worker.ts');
await start();