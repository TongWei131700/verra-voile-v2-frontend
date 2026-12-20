import { workspace } from './components/workspace-layout';

function SectionHeading() {
  return (
    <div className={workspace.heading}>
      <div className="h-3.5 w-16 rounded-full bg-zinc-300 lg:h-5 lg:w-24" />
      <div className="h-3 w-14 rounded-full bg-zinc-200 lg:my-4" />
    </div>
  );
}

export default function DesignSkeleton() {
  return (
    <div role="status" aria-label="设计页加载中" aria-busy="true" className="bg-[#f7f6fd]">
      <div aria-hidden="true" className={workspace.shell + " overflow-clip motion-safe:animate-pulse"}>
        <div className="lg:hidden absolute top-9 left-8 h-[92px] w-[90px] -rotate-[8deg] rounded-2xl border-[5px] border-white bg-zinc-200" />
        <div className="lg:hidden absolute top-6 left-[min(25%,108px)] h-[92px] w-[90px] rotate-[15deg] rounded-2xl border-[5px] border-white bg-zinc-300" />
        <div className={workspace.header}>
          <div className="size-9 rounded-full bg-white shadow-sm" />
          <div className="mr-auto ml-4 hidden h-[52px] flex-col justify-center gap-3 lg:flex 2xl:h-14">
            <div className="h-5 w-28 rounded bg-zinc-300" />
            <div className="h-3 w-40 rounded bg-zinc-200" />
          </div>
          <div className="h-9 w-[88px] rounded-full bg-white shadow-sm lg:h-11 lg:w-24" />
        </div>
        <div className={workspace.columns}>
        <div data-skeleton-cover className="lg:items-center lg:justify-center lg:gap-6 lg:rounded-[28px] lg:p-6 lg:[clip-path:none] 2xl:bg-zinc-300 relative flex min-h-[198px] grow-[1.5] flex-col justify-evenly rounded-2xl bg-white px-5 pt-[clamp(48px,7dvh,80px)] pb-5 shadow-sm [clip-path:polygon(0_40px,40%_40px,53%_0,100%_0,100%_100%,0_100%)]">
          <div className="lg:hidden absolute top-4 right-5 h-3 w-24 rounded-full bg-zinc-100" />
          <div className="h-5 w-1/2 rounded-full bg-zinc-200" />
          <div className="h-3 w-2/3 rounded-full bg-zinc-100" />
          <div className="h-10 w-28 self-end rounded-full bg-zinc-200 lg:self-center 2xl:h-14 2xl:w-40 2xl:bg-white" />
        </div>
        <div className={workspace.options}>
          <SectionHeading />
          <div className={workspace.rail + ' max-lg:overflow-visible lg:overflow-hidden'}>
            {[0, 1, 2, 3].map(id => (
              <div data-skeleton-card key={id} className="flex flex-col justify-end overflow-hidden rounded-xl bg-zinc-200 2xl:rounded-2xl">
                <div className="bg-white py-3.5"><div className="mx-auto h-3 w-2/3 rounded-full bg-zinc-200" /></div>
              </div>
            ))}
          </div>
          <SectionHeading />
          {[0, 1].map(row => (
            <div key={row} className="mb-3 lg:mb-2 lg:overflow-hidden lg:pb-1">
              <div className={workspace.ideas + ' max-lg:px-0' + (row ? ' max-lg:-translate-x-14' : '')}>
                {Array.from({length: 6}, (_, index) => (
                  <div data-skeleton-idea key={index} className="flex h-11 w-36 items-center gap-2 rounded-xl bg-white px-3 2xl:h-[clamp(46px,5dvh,68px)] 2xl:w-full">
                    <div className="size-7 rounded-full bg-zinc-200 2xl:size-9" />
                    <div className="h-3 w-1/2 rounded-full bg-zinc-200" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        </div>
        <div className={workspace.footer}>
          <div data-skeleton-input className="flex h-14 items-center justify-between rounded-2xl bg-white px-4 shadow-sm">
            <div className="h-3 w-2/5 rounded-full bg-zinc-200" />
            <div className="size-9 rounded-full bg-zinc-300" />
          </div>
        </div>
      </div>
    </div>
  );
}
