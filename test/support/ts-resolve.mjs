// 原生 Node 跑 TS 单测时补齐相对导入的扩展名，仅测试进程生效，不影响 Next 构建。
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
        if (existsSync(fileURLToPath(new URL(specifier + extension, context.parentURL)))) {
          return nextResolve(specifier + extension, context);
        }
      }
      throw error;
    }
  },
});