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
    <svg aria-hidden="true" width="30" height="30" viewBox="0 0 36 36" fill="#fffaf5" stroke="#49658c" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
      {id === 'home' ? <>
        <path d="M6 17h24v14H6z" fill="#a4c6fa"/>
        <path d="m3 18 7-8h16l7 8z" fill="#739be1"/>
        <path d="M10 31V15l8-7 8 7v16z"/>
        <path d="M8 16 18 7l10 9" fill="none" strokeWidth="2"/>
        <path d="M15 31v-6a3 3 0 0 1 6 0v6" fill="#85b3ed"/>
        <circle cx="18" cy="16" r="2" fill="#ffe1a2"/>
        <path d="M18 8C8 2.5 16 0 18 3.5 20 0 28 2.5 18 8Z" fill="#ffa1ad" stroke="#bb6e80" strokeWidth="1"/>
      </> : id === 'plans' ? <>
        <path d="M4 15 18 4l14 11v15H4z" fill="#8db6ed"/>
        <rect x="8" y="5" width="20" height="22" rx="3"/>
        <path d="M18 19 13 14C9 9 16 7 18 11 20 7 27 9 23 14Z" fill="#ffa1ad" stroke="#bb6e80" strokeWidth="1"/>
        <path d="m4 15 14 9 14-9v13q0 3-3 3H7q-3 0-3-3z" fill="#bdd6ff"/>
        <path d="m5 30 13-9 13 9" fill="#edf4ff"/>
        <circle cx="18" cy="23" r="3" fill="#ffc4a3" stroke="#bc7871"/>
      </> : <>
        <path d="M5 32c0-7 5-11 13-11s13 4 13 11z" fill="#9ebef2"/>
        <path d="m12 22 6 7 6-7" />
        <circle cx="18" cy="13" r="9" fill="#ffebda"/>
        <path d="M9 14C6 0 29 0 27 14q-5-1-8-6-3 5-10 6Z" fill="#809acd"/>
        <path d="M15 15v1m6-1v1" strokeWidth="2"/>
        <path d="M26 10c-8-4-2-8 0-5 2-3 8 1 0 5Z" fill="#ffa1ad" stroke="#bb6e80" strokeWidth="1"/>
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
