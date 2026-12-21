'use client';

import { quoteEvent } from './quote-status';
import EmptyPlan from './components/empty-plan';
import PlanSkeleton from './components/plan-skeleton';
import { groups } from '../design/mock/options';
import PlanModule, { type PlanItem } from './components/plan-module';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { publicAsset } from '../../utils/public-asset';
import { chapelKey, readSelectionIds, readMeadowIds } from '../design/plan-storage';
import { readModule, loadModule, sources, summaryPlanKey, type SavedModule } from './design-summary';

export default function OrderPage({ orderQuery, homeTab = false, designPath }: {
  orderQuery?: string; homeTab?: boolean; designPath: string;
}) {
  const [modules, setModules] = useState<SavedModule[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [layout, setLayout] = useState<number[][]>([[1], [1], [1]]);
  const [modulesLoaded, setModulesLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saveError, setSaveError] = useState(false);
  function removeOption(item: PlanItem, source: SavedModule) {
    try {
      if (item.location) {
        const id = item.location.id;
        const ids = source.endpoint ? readSelectionIds(source.key) : readMeadowIds();
        localStorage.setItem(source.key, JSON.stringify(ids.filter(value => value !== id)));
        setModules(current => current.map(entry => entry.key === source.key ?
          { ...entry, locations: entry.locations.filter(place => place.id !== id) } : entry)
          .filter(entry => entry.locations.length || entry.plan.some(list => list.length)));
      } else {
        const next = source.plan.map((list, i) => i === item.group ? list.filter(value => value !== item.title) : list);
        localStorage.setItem(summaryPlanKey(source.key), JSON.stringify(next));
        setModules(current => current.map(entry => entry.key === source.key ? { ...entry, plan: next } : entry)
          .filter(entry => entry.locations.length || entry.plan.some(list => list.length)));
      }
      window.dispatchEvent(new Event(quoteEvent));
      setSaveError(false);
    } catch { setSaveError(true); }
  }
  function designLink(path: string) {
    const origin = homeTab ? 'from=plans' : 'from=order&orderQuery=' + encodeURIComponent(orderQuery ?? '');
    return path + (path.includes('?') ? '&' : '?') + origin;
  }
  function backDesignLink(path: string) {
    return path + (path.includes('?') ? '&' : '?') + 'from=order-back';
  }
  useEffect(() => {
    const controller = new AbortController();
    // 默认编排使用独立存储，分类方案和首页不展示旧版标签。
    const entries = sources(!homeTab && designPath === '/design');
    const rows: number[][] = [];
    const requests = entries.map(async entry => {
      const saved = readModule(entry);
      if (!saved) return null;
      const ideas = saved.ids.filter(id => saved.suggestionIds.includes(id)).length;
      const counts = [saved.ids.length - ideas, ideas, 0];
      for (const value of saved.plan.flat()) {
        const kind = groups.some(g => g.name === value) ? 0 : groups.some(g => g.ideas.includes(value)) ? 1 : 2;
        counts[kind]++;
      }
      rows.push(counts.filter(Boolean));
      return loadModule(saved, controller.signal);
    });
    setLayout(rows);
    Promise.allSettled(requests).then(results => {
      if (controller.signal.aborted) return;
      const loaded: SavedModule[] = [];
      const failed: string[] = [];
      results.forEach((result, i) => {
        if (result.status === 'rejected') failed.push(entries[i].heading);
        else if (result.value) {
          if (result.value.locations.length || result.value.plan.some(list => list.length)) loaded.push(result.value);
          else failed.push(entries[i].heading);
        }
      });
      setModules(loaded);
      setMissing(failed);
      setModulesLoaded(true);
    });
    return () => controller.abort();
  }, [attempt, homeTab, designPath]);

  const PlanContainer = homeTab ? 'div' : 'details';

  return (
    <main data-design="true" className="min-h-dvh data-[design=true]:bg-white lg:data-[design=true]:bg-[#f8fafc] bg-[#f8fafd] font-[Noto_Sans_SC,PingFang_SC,Microsoft_YaHei,sans-serif] text-[#202124]">
      <div className="mx-auto flex min-h-dvh max-w-[640px] lg:max-w-[1200px] lg:px-8 flex-col">
        {homeTab ? (
          <header className="flex items-center justify-between px-5 pt-12 pb-6">
            <h1 className="text-3xl font-semibold">我的方案</h1>
            <span className="text-[10px] tracking-[.16em] text-neutral-500">THE WEDDING ATLAS</span>
          </header>
        ) : <header>
          <div className="flex min-h-14 items-center justify-between gap-2 px-5">
            <Link href={backDesignLink(designPath)} aria-label="返回编排" className="-ml-1 grid size-11 place-items-center rounded-full focus-visible:outline-2">
                <span className="grid size-9 place-items-center rounded-full bg-slate-50 ring-1 ring-slate-200/80 transition-colors hover:bg-slate-100 active:bg-slate-200">
                  <img src={publicAsset('/order/back.svg')} alt="" className="size-5" />
                </span>
            </Link>
            <span lang="en" className="font-[Roboto,Arial,sans-serif] text-[10px] leading-[14px] font-medium tracking-[0.9px] text-[#4c5563]">DESIGN SUMMARY</span>
          </div>
          <div className="px-5 pt-1.5 pb-[18px]">
            <h1 className="text-[30px] leading-[42px] font-medium">我的方案</h1>
            <p className="mt-1 text-sm leading-[22px] text-[#4c5563]">您的选择保存在当前浏览器中</p>
          </div>
        </header>}

        <div className="flex flex-col gap-3 px-5 pb-5">
          {modulesLoaded && !modules.length && !missing.length ? <EmptyPlan href={homeTab ? '/' : backDesignLink(designPath)} /> :
            <PlanContainer open={homeTab ? undefined : true} className={homeTab ? "border-t border-slate-200 pt-4" : "group border-t border-slate-200"}>
              {!homeTab && <summary className="flex cursor-pointer list-none items-center justify-between py-5 text-xl font-semibold [&::-webkit-details-marker]:hidden">
                设计的方案
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <path d="m5 9 7 7 7-7" />
                </svg>
              </summary>}
              {!modulesLoaded && <PlanSkeleton showQuotes={homeTab} layout={layout} />}
              {saveError && <p role="alert">未能保存更改，请重试</p>}
              {missing.length > 0 && <p role="alert">{missing.join('、')}暂时无法读取
                <button className="ml-2 text-neutral-800" onClick={() => setAttempt(n => n + 1)}>重试</button></p>}

              <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:[&>section]:!mt-0 lg:[&>section]:rounded-2xl lg:[&>section]:border lg:[&>section]:border-slate-200 lg:[&>section]:bg-white lg:[&>section]:p-6">{modules.map(entry => (
                <PlanModule key={entry.key} quoteCategory={homeTab ? entry.category ?? 'venue' : undefined} defaultImage={entry.defaultImage} heading={entry.heading} endpoint={entry.endpoint}
                  designPath={designLink(designPath.split('&')[0] === entry.designPath.split('&')[0] &&
                    designPath.endsWith('style=chapel') === (entry.key === chapelKey) ? designPath : entry.designPath)}
                  remove={item => removeOption(item, entry)} locations={entry.locations}
                  suggestionIds={entry.suggestionIds} plan={entry.plan} mediaKey={summaryPlanKey(entry.key)} />
              ))}</div>
            </PlanContainer>}
        </div>
      </div>
    </main>
  );
}
