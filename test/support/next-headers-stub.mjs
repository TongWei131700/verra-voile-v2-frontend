// 测试替身：Next 16 的 exports 不再暴露 next/headers，裸 Node 单测经 ts-resolve 钩子映射到此。
// Cookie jar 由 globalThis.__vvTestCookies 控制，仅测试进程生效，不影响 Next 构建与运行。
export async function cookies() {
  const jar = globalThis.__vvTestCookies ??= new Map();
  return {
    get: name => jar.has(name) ? { name, value: jar.get(name) } : undefined,
    set: (name, value) => { jar.set(name, typeof value === 'string' ? value : value?.value); },
  };
}
export async function headers() {
  return new Headers(globalThis.__vvTestHeaders ?? {});
}