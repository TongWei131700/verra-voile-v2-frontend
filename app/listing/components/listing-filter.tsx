'use client';

import { useEffect } from 'react';
import type { ListingFilterGroup } from '../section-config';

type Props = {
  groups: ListingFilterGroup[];
  selected: Record<string, string[]>;
  total: number | null;
  viewLabel: string;
  onToggle: (key: string, value: string) => void;
  onClear: () => void;
  onClose: () => void;
};

type GroupProps = {
  title: string;
  english: string;
  options: ListingFilterGroup['options'];
  selected: string[];
  onToggle: (value: string) => void;
};

function FilterGroup({ title, english, options, selected, onToggle }: GroupProps) {
  const merged = [
    ...options,
    ...selected.filter(value => !options.some(option => option.value === value))
      .map(value => ({ value, label: value, count: 0 })),
  ];
  if (merged.length === 0) return null;
  return (
    <section className="mt-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[14px] font-medium text-neutral-900">{title}</h3>
        <span lang="en" className="text-[10px] tracking-[0.14em] text-neutral-400 uppercase">{english}</span>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
        {merged.map(option => {
          const checked = selected.includes(option.value);
          return (
            <li key={option.value}>
              <button
                type="button"
                aria-pressed={checked}
                onClick={() => onToggle(option.value)}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-[14px] px-3 text-left text-[13px] lg:min-h-12 lg:px-4 lg:text-[15px] transition-colors ${checked ? 'bg-neutral-900 text-white' : 'bg-white text-neutral-700 shadow-sm ring-1 ring-black/5 hover:bg-neutral-100'}`}
              >
                <span className="min-w-0 truncate">{option.label ?? option.value}</span>
                <span className={`shrink-0 text-[11px] ${checked ? 'text-white/60' : 'text-neutral-400'}`}>{option.count}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// 板块筛选抽屉：选项与数量来自目录接口，切换即请求第一页并重置虚拟滚动。
export default function ListingFilter({
  groups, selected, total, viewLabel, onToggle, onClear, onClose,
}: Props) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const selectedCount = Object.values(selected).reduce((sum, values) => sum + values.length, 0);
  const hasOptions = groups.some(group => group.options.length > 0 || (selected[group.key]?.length ?? 0) > 0);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6">
      <button type="button" aria-label="关闭筛选" onClick={onClose} className="absolute inset-0 bg-slate-950/45" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="listing-filter-title"
        className="relative z-10 max-h-[82svh] w-full max-w-[560px] overflow-y-auto rounded-t-[28px] bg-[#f7f6fd] text-neutral-900 shadow-2xl lg:max-w-[1040px] lg:max-h-[88svh] lg:rounded-[28px]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[#f7f6fd] px-4 pt-5 pb-3 lg:px-8 lg:pt-7 lg:pb-5">
          <h2 id="listing-filter-title" className="text-[17px] leading-none font-medium text-neutral-900">筛选</h2>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-900 shadow-sm transition-colors hover:bg-neutral-100"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="px-4 pb-4 lg:px-8 lg:pb-6">
          {hasOptions ? (
            groups.map(group => (
              <FilterGroup
                key={group.key}
                title={group.title}
                english={group.english}
                options={group.options}
                selected={selected[group.key] ?? []}
                onToggle={value => onToggle(group.key, value)}
              />
            ))
          ) : (
            <p role="status" className="py-8 text-center text-[13px] text-neutral-400">暂时没有可用的筛选条件</p>
          )}
        </div>
        <div className="sticky bottom-0 flex items-center gap-3 lg:justify-end lg:px-8 lg:py-5 border-t border-black/10 bg-[#f7f6fd] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="min-h-12 shrink-0 rounded-full px-4 text-[14px] text-neutral-500 transition-colors hover:text-neutral-900"
            >
              清除全部
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 flex-1 rounded-full lg:max-w-[320px] bg-neutral-900 px-5 text-[14px] font-medium text-white"
          >
            {viewLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
