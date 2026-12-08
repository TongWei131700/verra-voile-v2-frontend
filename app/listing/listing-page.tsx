'use client';

import { useRef, useState } from 'react';
import StyleHero from './components/style-hero';
import StylePicker from './components/style-picker';
import { styles } from './mock/products';

export default function ListingPage() {
  const [selected, setSelected] = useState(0);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('default');
  const [foldable, setFoldable] = useState(false);
  const [designProduct, setDesignProduct] = useState('');
  const [designNotes, setDesignNotes] = useState<Record<string, string>>({});
  const design = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLDialogElement>(null);
  const assistant = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const style = styles[selected];
  const needle = query.trim().toLocaleLowerCase();
  const products = style.products.filter(([name, description]) =>
    (!foldable || description.includes('可折叠')) &&
    `${name} ${description}`.toLocaleLowerCase().includes(needle),
  );

  if (sort !== 'default') {
    products.sort(([left], [right]) => sort === 'name'
      ? left.localeCompare(right, 'zh-CN')
      : right.localeCompare(left, 'zh-CN'));
  }

  return (
    <main className="min-h-dvh [overflow-anchor:none] bg-[#f5f7fc] text-[#1b2028]">
      <div className="mx-auto max-w-[1440px] px-5 pb-28 lg:px-[clamp(64px,6.67vw,96px)]">
        <section aria-labelledby="products-title">
          <StyleHero selected={selected} onOpenPicker={() => picker.current?.showModal()}>
            <label className="mt-4 flex h-14 max-w-[480px] items-center gap-3 rounded-full bg-[#eaeef6] px-4 focus-within:ring-2 focus-within:ring-blue-500 lg:mt-6">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="size-[23px] shrink-0"><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" /></svg>
              <input ref={search} type="search" aria-label={`搜索${style.name}风商品`} placeholder={`搜索${style.name}风商品`} value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#454f61]" />
            </label>

            <div className="mt-4 flex flex-wrap items-start justify-between gap-2 pb-3 lg:mt-6 lg:pb-[18px]">
              <div>
                <h2 id="products-title" className="text-[22px] leading-tight font-bold lg:text-[28px]">商品列表</h2>
                <p aria-live="polite" className="mt-1 text-xs text-[#454f61]">共 {products.length} 件商品</p>
              </div>
              <div className="flex gap-2">
                <div className="relative">
                  <select aria-label="商品排序" value={sort} onChange={event => setSort(event.target.value)} className="h-11 rounded-xl border border-[#b8c2d5] w-full appearance-none bg-transparent pl-3 pr-8 text-xs">
                    <option value="default">默认排序</option>
                    <option value="name">名称正序</option>
                    <option value="reverse">名称倒序</option>
                  </select>
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-[#454f61]">
                    <path d="m4 6 4 4 4-4" />
                  </svg>
                </div>
                <button type="button" aria-pressed={foldable} onClick={() => setFoldable(!foldable)} className="min-h-11 rounded-xl bg-[#dbe5fc] px-3 text-xs text-[#0b2854] aria-pressed:bg-[#bed0fb]">
                  {foldable ? '仅可折叠' : '筛选'}
                </button>
              </div>
            </div>
          </StyleHero>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            {products.map(([name]) => (
              <article key={name} className="flex flex-col overflow-hidden rounded-[18px] border border-[#d9e0ee] bg-white/80">
                <div className="grid h-[130px] shrink-0 place-items-center bg-[#eaeef6] text-[#64799d] lg:h-[172px]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="size-6">
                    <rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.3" /><path d="m4 16 4-4 3 3 3-4 6 5" />
                  </svg>
                </div>
                <div className="flex flex-1 items-center gap-1.5 py-3 pr-2 pl-3 lg:gap-3 lg:px-4 lg:py-3.5">
                  <h3 className="min-w-0 flex-1 text-left text-sm leading-[22px] font-semibold">{name}</h3>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-controls="listing-design"
                    aria-label={`设计${name}`}
                    onClick={() => {
                      setDesignProduct(name);
                      design.current?.showModal();
                    }}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg border border-[#c6d4ed] bg-[#dbe5fc] px-2 text-[13px] font-semibold text-[#244775] hover:bg-[#d2dffa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 lg:px-3"
                  >
                    设计
                    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="hidden size-3.5 lg:block">
                      <path d="M3 8h9m-4-4 4 4-4 4" />
                    </svg>
                  </button>
                </div>
              </article>
            ))}
          </div>
          {products.length === 0 && <p className="py-12 text-center text-sm text-[#454f61]">没有符合条件的商品。</p>}
        </section>
      </div>

      <button type="button" aria-label="问 AI" aria-haspopup="dialog" onClick={() => assistant.current?.showModal()} className="fixed right-5 bottom-6 grid size-[52px] place-items-center rounded-full bg-[#dbe5fc] text-xl text-blue-700 hover:bg-[#bed0fb] lg:right-8 lg:bottom-7 lg:size-14">
        <span aria-hidden="true">✧</span>
      </button>

      <StylePicker
        dialog={picker}
        selected={selected}
        onSelect={index => {
          if (index !== selected) {
            setSelected(index);
            setQuery('');
            setFoldable(false);
          }
          picker.current?.close();
        }}
      />

      <dialog id="listing-design" ref={design} aria-labelledby="listing-design-title" className="m-auto w-[calc(100%-40px)] max-w-[420px] rounded-3xl bg-white p-5 backdrop:bg-[#101622]/20">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="listing-design-title" className="text-lg font-bold">{designProduct ? `设计${designProduct}` : '设计'}</h2>
            <p className="mt-1 text-sm text-[#454f61]">{style.name}风格</p>
          </div>
          <button type="button" className="size-10 shrink-0 rounded-full bg-[#eaeef6]" onClick={() => design.current?.close()} aria-label="关闭设计">×</button>
        </div>
        <label className="mt-4 block text-sm font-medium" htmlFor="listing-design-notes">设计想法</label>
        <textarea
          id="listing-design-notes"
          rows={4}
          value={designNotes[designProduct] ?? ''}
          onChange={event => {
            const notes = event.target.value;
            setDesignNotes(previous => ({ ...previous, [designProduct]: notes }));
          }}
          placeholder="记录你想用的颜色、材质或搭配"
          className="mt-2 w-full resize-y rounded-xl border border-[#b8c2d5] p-3 text-sm"
        />
        <button type="button" className="mt-3 min-h-11 rounded-xl bg-[#0b2854] px-4 text-sm font-medium text-white" onClick={() => design.current?.close()}>完成</button>
      </dialog>

      <dialog ref={assistant} aria-labelledby="listing-assistant-title" className="m-auto w-[calc(100%-40px)] max-w-[360px] rounded-3xl bg-white p-5 backdrop:bg-black/20">
        <div className="flex items-start justify-between gap-3">
          <h2 id="listing-assistant-title" className="text-lg font-bold">问 AI</h2>
          <button type="button" className="size-8 rounded-full bg-[#eaeef6]" onClick={() => assistant.current?.close()} aria-label="关闭">×</button>
        </div>
        <p className="mt-2 text-sm text-[#454f61]">AI 选购助手暂未开放。你可以先搜索当前风格的商品。</p>
        <button type="button" className="mt-4 rounded-xl bg-[#dbe5fc] px-3 py-2 text-sm text-[#0b2854]" onClick={() => {
          assistant.current?.close();
          search.current?.focus();
        }}>搜索商品</button>
      </dialog>
    </main>
  );
}
