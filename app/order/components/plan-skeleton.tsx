export default function PlanSkeleton({ layout, showQuotes }: { showQuotes: boolean; layout: number[][] }) {
  return (
    <div role="status" aria-label="正在读取方案" className="space-y-6 motion-safe:animate-pulse lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0 lg:[&>div]:rounded-2xl lg:[&>div]:border lg:[&>div]:border-slate-200 lg:[&>div]:bg-white lg:[&>div]:p-6">
      {layout.map((groups, i) => (
        <div key={i} aria-hidden="true">
          <div className="flex h-14 items-center justify-between pb-3">
            <div className="h-5 w-20 rounded bg-neutral-200" />
            <div className="mx-3.5 size-4 rounded bg-neutral-100" />
          </div>
          {groups.map((count, j) => (
            <div key={j} className="pt-4 pb-1 shadow-[inset_0_1px_0_#eee]">
              <div className="flex h-[1.5em] items-center gap-2 text-[15px]">
                <div className="h-4 w-16 rounded bg-neutral-200" />
                <div className="h-5 w-6 rounded-full bg-neutral-100" />
              </div>
              <div className="pt-1">
                {Array.from({ length: count }, (_, n) => (
                  <div key={n} className="flex items-center gap-3 py-3">
                    <div data-placeholder className="size-14 shrink-0 rounded-lg bg-neutral-200" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-1/2 rounded bg-neutral-200" />
                      <div className="h-3 w-1/3 rounded bg-neutral-100" />
                    </div>
                    <div className="mx-3.5 size-4 rounded-full bg-neutral-100" />
                  </div>
                ))}
              </div>
            </div>
          ))}
          {showQuotes && (
            <div className="mt-2">
              <div className="mb-2 flex h-10 items-center justify-between">
                <div className="h-4 w-16 rounded bg-neutral-200" />
                <div className="h-4 w-16 rounded bg-neutral-100" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map(n => (
                  <div key={n} className="overflow-hidden rounded-2xl bg-neutral-100">
                    <div className="h-24 bg-neutral-200" />
                    <div className="h-16 space-y-2 p-2">
                      <div className="h-4 w-2/3 rounded bg-neutral-200" />
                      <div className="h-5 w-1/2 rounded bg-neutral-200" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
