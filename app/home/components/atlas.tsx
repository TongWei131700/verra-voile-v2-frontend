'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { HomeData } from '../../../server/home';
import Sky from './sky';
import Scene from './scene';

function initialStep(chapters: HomeData['chapters']) {
  const hash = location.hash.slice(1);
  const chapter = chapters.findIndex(item => item.id === hash);
  if (chapter >= 0) return chapter * 2;
  if (hash === 'venue-preview') return 1;
  const step = Number(hash);
  return Number.isInteger(step) && step > 0 && step <= chapters.length * 2 ? step - 1 : 0;
}

export default function Atlas({ data }: { data: HomeData }) {
  const count = data.chapters.length * 2;
  const [lite, setLite] = useState(() => {
    const device = navigator as Navigator & { deviceMemory?: number };
    return matchMedia('(pointer: coarse)').matches || device.hardwareConcurrency <= 4 ||
      (device.deviceMemory ?? Infinity) <= 4 || typeof ResizeObserver === 'undefined';
  });
  const simplify = useCallback(() => setLite(true), []);
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [view, setView] = useState(() => ({ step: initialStep(data.chapters), previous: -1, direction: 1 }));
  const { step, previous, direction } = view;
  const seek = useCallback((progress: number) => {
    root.current?.querySelector('[data-sky]')?.dispatchEvent(new CustomEvent('seek', { detail: progress }));
  }, []);
  const go = useCallback((delta: number) => {
    setView(old => ({
      step: (old.step + delta + count) % count,
      previous: old.step,
      direction: Math.sign(delta),
    }));
  }, [count]);

  useEffect(() => {
    const sync = () => setView({ step: initialStep(data.chapters), previous: -1, direction: 1 });
    sync();
    const node = root.current!.closest('main')!;
    let distance = 0, last = 0, previousDelta = 0, settle = 0;
    let consumed = false, peak = 0, committedAt = 0, rebound = 0;
    // 与 home-arrive 的 520ms 入场动画同步，避免惯性间断后再次翻屏。
    const transitionMs = 520;
    function commit() {
      consumed = true;
      committedAt = performance.now();
      rebound = 0;
      go(Math.sign(distance));
      distance = 0;
    }
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const now = performance.now();
      const delta = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? node.clientHeight : 1);
      const amount = Math.abs(delta);
      const prior = Math.abs(previousDelta);
      const gap = now - last;
      const reversed = delta * previousDelta < 0;
      const settled = gap > 120 && (!consumed || now - committedAt >= transitionMs);
      // 连续触控板输入须先降到尾速，再连续两次加速。单个回弹不触发翻屏。
      const renewed = consumed && gap <= 120 && rebound > 0 && amount >= rebound * 1.5;
      const start = renewed ? Math.sign(delta) * rebound : 0;
      rebound = consumed && gap <= 120 && prior <= Math.min(5, peak * .25) &&
        amount >= Math.max(10, prior * 2) ? amount : 0;
      if (settled || reversed || renewed) {
        distance = start;
        peak = 0;
        consumed = false;
        rebound = 0;
      }
      last = now;
      previousDelta = delta;
      peak = Math.max(peak, amount);
      if (consumed) return;
      clearTimeout(settle);
      distance += delta;
      if (Math.abs(distance) >= 75) {
        commit();
        return;
      }
      // 翻屏后的微小回弹只累计距离，避免星图反复预览、归位。
      if (!committedAt || now - committedAt > 1200 || Math.abs(distance) >= 10) seek(distance / 75);
      settle = window.setTimeout(() => {
        if (Math.abs(distance) >= 30) commit();
        else {
          seek(0);
          distance = 0;
        }
      }, 95);
    }
    function key(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const next = ['ArrowDown', 'ArrowRight', 'PageDown'].includes(event.key);
      if (!next && !['ArrowUp', 'ArrowLeft', 'PageUp'].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) go(next ? 1 : -1);
    }
    function touchmove(event: TouchEvent) {
      if (event.touches.length !== 1 || !event.cancelable) return;
      const origin = touch.current;
      const finger = event.touches[0];
      // 横向滑动交给卡片轨道原生滚动，纵向手势由首页接管并阻止下拉刷新。
      if (origin && Math.abs(finger.clientX - origin.x) > Math.abs(finger.clientY - origin.y)) return;
      event.preventDefault();
    }
    node.addEventListener('wheel', wheel, { passive: false });
    node.addEventListener('touchmove', touchmove, { passive: false });
    window.addEventListener('keydown', key);
    window.addEventListener('hashchange', sync);
    return () => {
      clearTimeout(settle);
      node.removeEventListener('wheel', wheel);
      node.removeEventListener('touchmove', touchmove);
      window.removeEventListener('keydown', key);
      window.removeEventListener('hashchange', sync);
    };
  }, [go, seek, data]);

  useEffect(() => {
    if (previous < 0) return;
    history.replaceState(history.state, '', '#' + (step + 1));
    if (lite) return;
    const timer = setTimeout(() => setView(old => ({ ...old, previous: -1 })), 850);
    return () => clearTimeout(timer);
  }, [previous, step, lite]);

  return <div ref={root} className="absolute inset-0 [touch-action:pan-x_pinch-zoom] font-serif font-light antialiased [--dx:0px] [--dy:0px] [--sign:1] data-[direction=-1]:[--sign:-1] [--unit:min(1vw,1.714dvh)] [--rail-top:37.85%] [--rail-size:calc(2*var(--unit))] phone:[--unit:min(1vw,.49dvh)] phone:[--rail-top:min(53.65%,calc(76dvh_-_140px))] phone:[--rail-size:calc(4.1*var(--unit))] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-[#dcc49e]" data-direction={direction}
    onPointerMove={event => {
      if (lite || event.pointerType !== 'mouse') return;
      const node = event.currentTarget;
      node.style.setProperty('--dx', (event.clientX / node.clientWidth - 0.5) * 26 + 'px');
      node.style.setProperty('--dy', (event.clientY / node.clientHeight - 0.5) * 22 + 'px');
    }}
    onTouchStart={event => {
      seek(0);
      const finger = event.touches[0];
      touch.current = event.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
    }}
    onTouchMove={event => {
      if (!touch.current) return;
      const finger = event.touches[0];
      const dy = touch.current.y - finger.clientY;
      if (Math.abs(dy) > Math.abs(touch.current.x - finger.clientX))
        seek(Math.max(-1, Math.min(1, dy / 220)));
    }}
    onTouchCancel={() => { touch.current = null; seek(0); }}
    onTouchEnd={event => {
      const origin = touch.current;
      touch.current = null;
      if (!origin) { seek(0); return; }
      const finger = event.changedTouches[0];
      const dy = origin.y - finger.clientY;
      if (Math.abs(dy) > Math.max(36, Math.abs(origin.x - finger.clientX))) go(Math.sign(dy));
      else seek(0);
    }}>
    <Sky chapters={data.chapters} step={step} lite={lite} simplify={simplify} />
    <Link href="#home" className="absolute top-[4%] left-[3.2%] z-20 text-center text-[clamp(20px,2vw,36px)] leading-[1.35] tracking-[.11em] phone:left-[5.4%] phone:text-[22px]" aria-label="返回首页">
      {data.brand}<span className="block font-sans text-[.29em] leading-[2.2] tracking-[.2em] text-[#dcc49e] phone:text-[7px]">{data.englishBrand}</span>
    </Link>
    {[previous, step].filter(n => n >= 0).map(n => <Scene key={n} step={n} current={n === step} data={data} />)}
    <button className="absolute bottom-[calc(72px+max(16px,env(safe-area-inset-bottom)))] left-1/2 z-20 h-11 -translate-x-1/2 cursor-pointer font-sans text-sm tracking-[.14em]" onClick={() => go(1)}>
      <span className="phone:hidden">↓　{data.scroll}</span><span className="hidden phone:inline">↑　{data.swipe}</span>
    </button>
  </div>;
}
