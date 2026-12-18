import MemberAccess from './member-access';

export default function AccountPage() {
  return (
    <main className="mx-auto max-w-[640px] px-6 pt-12 pb-10 text-neutral-900">
      <header className="flex items-center justify-between border-b border-neutral-200 pb-6">
        <h1 className="text-3xl font-semibold">我的</h1>
        <span className="text-[10px] tracking-[.16em] text-neutral-500">THE WEDDING ATLAS</span>
      </header>
      <MemberAccess />
      <section className="border-t border-neutral-200 pt-7">
        <h2 className="text-lg font-semibold">我的账单</h2>
        <div className="flex flex-col items-center gap-3 py-6 text-neutral-500">
          <svg aria-hidden="true" viewBox="0 0 32 32" className="size-9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
            <path d="M6 3h20v26l-5-3-5 3-5-3-5 3zM11 10h10m-10 5h10m-10 5h5"/>
          </svg>
          <p className="text-sm">暂无账单</p>
        </div>
      </section>
    </main>
  );
}
