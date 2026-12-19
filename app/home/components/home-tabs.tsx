import QuoteBadge from './quote-badge';
import Link from 'next/link';
import styles from '@generated/styles/home.module.css';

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

export default function HomeTabs({ active = 'home' }: { active?: Tab }) {
  return (
    <nav aria-label="主导航" className={styles.tabs}>
      {tabs.map(({ id, href, label }) => (
        <Link key={id} href={id === 'home' && active === id ? '#home' : href}
          aria-current={active === id ? 'page' : undefined} prefetch={false}>
          <span className="relative">
            <TabArt id={id} />
            {id === 'plans' && <QuoteBadge viewingPlans={active === 'plans'} />}
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
