function SectionHeading() {
  return (
    <div className="mt-2 flex h-[42px] max-h-[60px] grow-[0.18] items-center justify-between">
      <div className="h-3.5 w-16 rounded-full bg-zinc-300" />
      <div className="h-3 w-14 rounded-full bg-zinc-200" />
    </div>
  );
}

export default function DesignSkeleton() {
  return (
    <div role="status" aria-label="设计页加载中" aria-busy="true" className="bg-[#f7f6fd]">
      <div aria-hidden="true" className="relative flex min-h-dvh w-full flex-col overflow-clip px-[13px] pt-3.5 motion-safe:animate-pulse">
        <div className="absolute top-9 left-8 h-[92px] w-[90px] -rotate-[8deg] rounded-2xl border-[5px] border-white bg-zinc-200" />
        <div className="absolute top-6 left-[min(25%,108px)] h-[92px] w-[90px] rotate-[15deg] rounded-2xl border-[5px] border-white bg-zinc-300" />
        <div className="relative flex h-11 items-start justify-between">
          <div className="size-9 rounded-full bg-white shadow-sm" />
          <div className="h-9 w-[88px] rounded-full bg-white shadow-sm" />
        </div>
        <div className="relative flex min-h-[198px] grow-[1.5] flex-col justify-evenly rounded-2xl bg-white px-5 pt-[clamp(48px,7dvh,80px)] pb-5 shadow-sm [clip-path:polygon(0_40px,40%_40px,53%_0,100%_0,100%_100%,0_100%)]">
          <div className="absolute top-4 right-5 h-3 w-24 rounded-full bg-zinc-100" />
          <div className="h-5 w-1/2 rounded-full bg-zinc-200" />
          <div className="h-3 w-2/3 rounded-full bg-zinc-100" />
          <div className="h-10 w-28 self-end rounded-full bg-zinc-200" />
        </div>
        <SectionHeading />
        <div className="-mx-[13px] grid max-h-[202px] min-h-[112px] grow basis-[120px] auto-cols-[28.5%] grid-flow-col gap-2.5 px-[13px] py-px">
          {[0, 1, 2, 3].map(id => (
            <div data-skeleton-card key={id} className="flex flex-col justify-end overflow-hidden rounded-xl bg-zinc-200">
              <div className="bg-white py-3.5"><div className="mx-auto h-3 w-2/3 rounded-full bg-zinc-200" /></div>
            </div>
          ))}
        </div>
        <SectionHeading />
        {[0, 1].map(row => (
          <div key={row} className={'mb-3 flex w-max gap-3 ' + (row ? '-translate-x-14' : '')}>
            {Array.from({length: 6}, (_, index) => (
              <div key={index} className="flex h-11 w-36 items-center gap-2 rounded-xl bg-white px-3">
                <div className="size-7 rounded-full bg-zinc-200" />
                <div className="h-3 w-16 rounded-full bg-zinc-200" />
              </div>
            ))}
          </div>
        ))}
        <div className="sticky bottom-0 mt-auto bg-[#f7f6fd] pt-6 pb-[max(24px,env(safe-area-inset-bottom))]">
          <div className="flex h-14 items-center justify-between rounded-2xl bg-white px-4 shadow-sm">
            <div className="h-3 w-2/5 rounded-full bg-zinc-200" />
            <div className="size-9 rounded-full bg-zinc-300" />
          </div>
        </div>
      </div>
    </div>
  );
}
