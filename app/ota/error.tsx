'use client';

export default function OtaError() {
  return (
    <main className="mx-auto min-h-dvh max-w-[480px] px-5 py-12">
      <h1 className="text-xl font-semibold">场地详情暂时无法加载</h1>
      <button type="button" onClick={() => window.location.reload()} className="mt-4 min-h-11 underline">重试</button>
    </main>
  );
}
