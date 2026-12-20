import QuoteBadge from './quote-badge';
import Link from 'next/link';


const tabs = [
  { id: 'home', label: '首页', href: '/' },
  { id: 'plans', label: '我的方案', href: '/?tab=plans' },
  { id: 'mine', label: '我的', href: '/?tab=mine' },
] as const;

type Tab = typeof tabs[number]['id'];

function TabArt({ id }: { id: Tab }) {
  return (
    <svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {id === 'home' ? <>
        <path d="m4.5 15.5 11.5-10 11.5 10"/>
        <path d="M7.5 13v12.5a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1V13"/>
        <path d="M13.5 26.5v-6a2.5 2.5 0 0 1 5 0v6"/>
      </> : id === 'plans' ? <>
        <path d="M9 5.5h14a1.5 1.5 0 0 1 1.5 1.5v20l-8.5-5.3L7.5 27V7A1.5 1.5 0 0 1 9 5.5Z"/>
      </> : <>
        <circle cx="16" cy="11" r="5"/>
        <path d="M6.5 27c.8-5 4.6-8 9.5-8s8.7 3 9.5 8"/>
      </>}
    </svg>
  );
}

export default function HomeTabs({ active = 'home', homeHref = '#home' }: { active?: Tab; homeHref?: string }) {
  const HomeLink = active === "home" ? "a" : Link;
  return (
    <nav aria-label="主导航" className="fixed inset-x-[4%] bottom-[max(16px,env(safe-area-inset-bottom))] z-40 mx-auto grid h-[66px] max-w-[520px] grid-cols-3 rounded-full bg-[linear-gradient(160deg,#393630d6,#1f1e1ce6)] shadow-[inset_0_0_0_1px_#fff8e84d,0_6px_24px_#16130e30] backdrop-blur-[18px]">
      {tabs.map(({ id, href, label }) => {
        const TabLink = id === "home" ? HomeLink : Link;
        return (
        <TabLink className="m-[5px] flex flex-col items-center justify-center gap-0.5 rounded-full text-xs text-white outline-offset-[-3px] hover:text-ivory aria-[current=page]:font-semibold aria-[current=page]:text-[#ffe1a6]" key={id} href={id === 'home' && active === 'home' ? homeHref : href}
          aria-current={active === id ? 'page' : undefined} {...(TabLink === Link ? {prefetch:false} : {})}>
          <span className="relative">
            <TabArt id={id} />
            {id === 'plans' && <QuoteBadge viewingPlans={active === 'plans'} />}
          </span>
          {label}
        </TabLink>
        );
      })}
    </nav>
  );
}
