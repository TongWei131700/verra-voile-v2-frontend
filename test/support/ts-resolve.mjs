// 原生 Node 跑 TS 单测时补齐相对导入的扩展名，仅测试进程生效，不影响 Next 构建。
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    // Next 16 exports 不暴露 next/headers；服务级单测映射到可控 Cookie 替身。
    if (specifier === 'next/headers') {
      return { url: new URL('./next-headers-stub.mjs', import.meta.url).href, format: 'module', shortCircuit: true };
    }
    // Next 16 exports 不暴露无扩展名 next/server；路由级单测映射到真实文件。
    if (specifier === 'next/server') {
      return nextResolve('next/server.js', context);
    }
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