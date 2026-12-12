'use client';

import Image from 'next/image';
import { type ReactElement, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import styles from '@generated/styles/ota.module.css';
import { publicAsset } from '../../../utils/public-asset';
import OtaConfiguration from './ota-configuration';

const modules = [
  { id: 'configuration', title: '设计您自己的场地需求', icon: '/ota/settings.svg', className: 'bg-white/80' },
  { id: 'vendors', title: '报价商家', icon: '/ota/vendors.svg', className: 'bg-white/[0.86]' },
] as const;

type ModuleId = (typeof modules)[number]['id'];

const headingClass = 'text-base leading-6 font-medium';
const panelClass = 'relative rounded-2xl border border-[#dfe3ea] px-4 py-3.5';
const buttonClass = 'grid size-8 cursor-pointer place-items-center rounded-lg bg-[#e7ecf3] hover:bg-[#dce4ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#334155]';

export default function OtaModules({ children, coverUrl, hero, vendorQuotes, venueSlug, editModule }: {
  children: ReactNode;
  coverUrl: string;
  venueSlug: string;
  editModule?: string;
  hero: ReactNode;
  vendorQuotes?: ReactElement | null;
}) {
  const [collapsed, setCollapsed] = useState<Record<ModuleId, boolean>>({ configuration: false, vendors: false });
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const nextFocus = useRef<{ key: string; preventScroll: boolean } | null>(null);
  const availableModules = vendorQuotes ? modules : modules.filter(module => module.id === 'configuration');
  const collapsedModules = availableModules.filter(module => collapsed[module.id]);

  useLayoutEffect(() => {
    const target = nextFocus.current;
    if (target) {
      buttons.current[target.key]?.focus({ preventScroll: target.preventScroll });
      nextFocus.current = null;
    }
  }, [collapsed]);

  function toggle(id: ModuleId, hide: boolean) {
    nextFocus.current = { key: (hide ? 'restore-' : 'collapse-') + id, preventScroll: hide };
    setCollapsed(current => ({ ...current, [id]: hide }));
  }

  return (
    <>
      <div
        className="grid gap-4 bg-[var(--ota-surface)] bg-top bg-no-repeat px-4"
        style={{
          backgroundImage: 'linear-gradient(180deg, rgb(17 24 21 / 18%), rgb(17 24 21 / 40%) 60svh, var(--ota-surface) max(380px, 100svh)), url("' + coverUrl + '")',
          backgroundSize: '100% 100%, auto max(380px, 100svh)',
        }}
      >
        <header className="-mb-[clamp(32px,calc(26svh-96px),136px)] flex min-h-[max(280px,calc(80svh-2rem))] flex-col items-center justify-center py-8">
          {hero}
        </header>

        {availableModules.map(({ id, title, className }) => (
          <section key={id} id={id} hidden={collapsed[id]} aria-labelledby={id + '-title'} className={panelClass + ' ' + className}>
            <h2 id={id + '-title'} className={headingClass + ' pr-10'}>{title}</h2>
            <button
              ref={node => { buttons.current['collapse-' + id] = node; }}
              type="button"
              className={buttonClass + ' absolute top-[10px] right-[15px]'}
              aria-label={'收起' + title}
              aria-controls={id}
              aria-expanded={!collapsed[id]}
              onClick={() => toggle(id, true)}
            >
              <Image src={publicAsset('/ota/collapse.svg')} alt="" width={18} height={18} unoptimized />
            </button>
            {id === 'configuration' ? <OtaConfiguration venueSlug={venueSlug} editModule={editModule} /> : vendorQuotes}
          </section>
        ))}
      </div>

      <section aria-label="详情" className="relative min-h-[492px] bg-[var(--ota-surface)]">
        {children}
      </section>

      {collapsedModules.length > 0 && (
        <div role="group" aria-label="恢复已收起的模块" className={styles.restoreDock + ' fixed z-10 grid gap-2'}>
          {collapsedModules.map(({ id, title, icon }) => (
            <button
              key={id}
              ref={node => { buttons.current['restore-' + id] = node; }}
              type="button"
              className={buttonClass}
              aria-label={'恢复' + title}
              aria-controls={id}
              aria-expanded={false}
              onClick={() => toggle(id, false)}
            >
              <Image src={publicAsset(icon)} alt="" width={18} height={18} unoptimized />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
