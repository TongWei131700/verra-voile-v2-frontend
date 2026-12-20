'use client';

import { useEffect, useState } from 'react';
import type { HomeData } from '../../server/home';
import { publicAsset } from '../../utils/public-asset';
import HomeTabs from './components/home-tabs';
import Atlas from './components/atlas';

export default function HomePage() {
  const [data, setData] = useState<HomeData>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let active = true;
    async function load() {
      try {
        const response = await fetch(publicAsset('/api/home'), { signal: controller.signal });
        if (!response.ok) throw new Error('Homepage unavailable');
        const result: HomeData = await response.json();
        if (!Array.isArray(result?.chapters) || result.chapters.length !== 7 ||
          result.chapters.some(item => !item?.cover || !item.title || !Array.isArray(item.cards))) throw new Error('Invalid chapters');
        if (active) setData(result);
      } catch {
        if (active) setFailed(true);
      } finally { clearTimeout(timer); }
    }
    load();
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [attempt]);

  return <main id="home" className="fixed inset-0 isolate overflow-hidden bg-[#101012] text-[#faf6ef]">
    <div id="venue-preview">
      {data ? <Atlas data={data} /> : failed ?
        <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-5">
          首页暂时无法加载
          <button className="cursor-pointer rounded-full border border-[#dcc49e] px-7 py-2" onClick={() => {
            setFailed(false);
            setAttempt(n => n + 1);
          }}>重试</button>
        </div> :
        <div role="status" aria-label="首页加载中" aria-busy="true" className="absolute inset-0 motion-safe:animate-pulse">
          <div className="absolute top-[5%] left-[4%] h-7 w-24 rounded bg-white/10"/>
          <div className="absolute top-[45%] left-[9%] w-[38%] space-y-6 phone:top-[22%] phone:left-[10%] phone:w-4/5">
            <div className="h-[4vw] rounded bg-white/10 phone:h-[8vw]"/>
            <div className="h-4 w-3/5 rounded bg-white/5 phone:mx-auto"/>
          </div>
          <div className="absolute top-[52%] left-[74%] grid aspect-square w-[65vmin] -translate-1/2 place-items-center rounded-full border border-white/10 phone:top-[59%] phone:left-[59%] phone:w-[73vmin]">
            <div className="size-2/3 rotate-5 rounded-lg bg-white/10"/>
          </div>
        </div>}
    </div>
    <HomeTabs />
  </main>;
}
