import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
import Image from 'next/image';
import type { HomeData } from '../../../server/home';

// 镜头落点用视口百分比表示，直径以短边为单位。
type Pose = [number, number, number, number, number];
const anchors = [[74, 52], [30, 48], [72, 44], [27, 56], [75, 49], [31, 43], [71, 55]];
// 下一章封面在风格页的起点，以及两段翻屏各自的横纵弧度。
// 横坐标相对当前主图所在侧，回滑时沿同一条曲线返回。
const routes = [
  [-43, 29,  7, -6,  8, -4],
  [ 28, 12, -9,  4, -3, 10],
  [-31, 80,  4,  9, -9, -3],
  [ -7, 10, 10, -3,  7,  6],
  [ 36, 78, -5,  8,  2, -9],
  [-44, 54,  8,  5, -7,  4],
  [ 12, 84, -8, -5,  6, -8],
];
function pose(photo: number, step: number, portrait: boolean): Pose {
  const chapter = Math.floor(step / 2);
  const slot = (photo - chapter + anchors.length) % anchors.length;
  const [x, y] = anchors[chapter];
  const right = x > 50;
  const shop = step % 2;
  const side = right ? 1 : -1;
  const tilt = photo % 2 ? -6 : 5;
  if (shop && slot === 1) {
    const [offset, top] = routes[chapter];
    return [50 + side * offset, top, portrait ? 23 : 26, portrait ? .2 : .42, -tilt];
  }
  if (portrait) {
    if (shop) {
      if (!slot) return [50 + side * 38, 15, 32, .33, tilt];
    } else {
      if (!slot) return [50 + side * 9, 58 + (y - 50) * .43, 73, 1, tilt];
      if (slot === 1) return [50 - side * 36, 42, 25, .53, -tilt];
    }
    return [[82, 12, 15, .2, 6], [16, 73, 12, .25, -5], [53, 14, 8, .17, 4],
      [96, 70, 10, .22, 2], [50 - side * 30, 13, 16, .26, -3]][slot - 2] as Pose;
  }
  if (!slot) return shop ? [50 + side * 46, y + 14, 34, .32, tilt] : [x, y, 65, 1, tilt];
  if (slot === 1) return [50 - side * 35, 27, 22, .52, -tilt];
  if (slot === 6) return [50 + side * (shop ? 22 : 9), shop ? 12 : 81, 14, .27, -4];
  return [[50 - side * 17, 72, 11, .23, 4], [52, 21, 8, .25, -6],
    [50 - side * 43, 68, 10, .24, 3], [50 + side * 41, 17, 9, .21, -3]][slot - 2] as Pose;
}

export default function Sky({ step, chapters, lite, simplify }: { lite: boolean; simplify: () => void; step: number; chapters: HomeData['chapters'] }) {
  const count = chapters.length * 2;
  const press = useRef<{ x: number; y: number } | null>(null);
  const sky = useRef<HTMLDivElement>(null);
  const destination = useRef(step);
  useLayoutEffect(() => { destination.current = step; }, [step]);
  useLayoutEffect(() => {
    const node = sky.current!;
    const photos = Array.from(node.querySelectorAll<HTMLElement>('[data-photo]'));
    const path = node.querySelector('path')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const portrait = matchMedia('(max-width: 1024px) and (orientation: portrait)');
    let frame = 0, last = 0, camera = destination.current, preview = 0;
    let width = 0, height = 0, slowFrames = 0;
    let previousStep = destination.current;
    let drawn = false;
    function schedule() {
      if (!frame) frame = requestAnimationFrame(render);
    }
    function render(time: number) {
      frame = 0;
      if (document.hidden) return;
      const since = last ? time - last : 16;
      if (!lite && last && since > 80) {
        if (++slowFrames >= 4) { simplify(); return; }
      } else slowFrames = 0;
      const target = destination.current + preview;
      // 在最后一屏与首屏之间沿最短方向穿过，反向滚动可以直接折返。
      let remaining = ((target - camera + count * 1.5) % count) - count / 2;
      // 桌面静止期仍需逐帧绘制漂移；隔帧早退会把漂移降成 30fps 与 CSS 动画叠加产生 stutter。
      // 轻量/减少动态的静止零重绘由末尾的调度条件保证。
      last = time;
      const dt = since > 100 ? 16 : Math.min(50, since);
      if (!width || !height) { width = node.clientWidth; height = node.clientHeight; }
      if (Math.abs(remaining) > .001) {
        const factor = reduced.matches ? 1 : 1 - Math.exp(-dt / (lite ? 100 : 145));
        camera = (camera + remaining * factor + count) % count;
        remaining = ((target - camera + count * 1.5) % count) - count / 2;
      }
      if (Math.abs(remaining) <= .001 && remaining !== 0) {
        camera = (camera + remaining + count) % count;
        remaining = 0;
      }
      const base = Math.floor(camera);
      const t = camera - base;
      const scale = Math.min(width, height) / 100;
      const chapter = Math.floor(base / 2);
      const routeIndex = base % 2 ? 4 : 2;
      const arc = Math.sin(t * Math.PI);
      const points = photos.map((photo, i) => {
        const a = pose(i, base, portrait.matches);
        const b = pose(i, (base + 1) % count, portrait.matches);
        const [x, y, size, alpha, angle] = a.map((v, j) => v + (b[j] - v) * t);
        const lead = i === (base % 2 ? (chapter + 1) % photos.length : chapter);
        const sway = lead ? arc * routes[chapter][routeIndex] : 0;
        const bend = arc * (lead ? routes[chapter][routeIndex + 1] : (b[0] - a[0]) * .1);
        const drift = lite || reduced.matches ? 0 : Math.sin(time / 2400 + i) * 4;
        const cx = (x + sway) * width / 100;
        const cy = (y + bend) * height / 100 + drift;
        if (lite) {
          // 按实际显示尺寸绘制，避免高像素密度下为每个缩略图保留大纹理。
          const diameter = size * scale;
          const rotation = `rotate(${angle}deg)`;
          photo.style.width = photo.style.height = diameter + 'px';
          photo.style.left = cx - diameter / 2 + 'px';
          photo.style.top = cy - diameter / 2 + 'px';
          photo.style.transform = rotation;
        } else photo.style.transform = `translate3d(${cx}px,${cy}px,0) translate(-50%,-50%) scale(${size * scale / 600}) rotate(${angle}deg)`;
        photo.style.opacity = String(alpha);
        photo.style.zIndex = String(Math.round(size));
        return [cx, cy];
      });
      // 按主题顺序连接，照片经过彼此时不交换连线。
      path.setAttribute('stroke-opacity', portrait.matches ? '.16' : '.26');
      const route = points.map(([x, y], i) => {
        const [nextX, nextY] = points[(i + 1) % points.length];
        const arc = (i % 2 ? 1 : -1) * height * .13;
        return `M ${x} ${y} Q ${(x + nextX) / 2} ${(y + nextY) / 2 + arc} ${nextX} ${nextY}`;
      });
      path.setAttribute('d', route.join(' '));
      drawn = true;
      previousStep = destination.current;
      // 轻量设备只在拖动或缓动期间逐帧绘制，静止后停止动画帧保持零重绘。
      if (Math.abs(remaining) > .001 || (!lite && !reduced.matches)) schedule();
    }
    function refresh() {
      const w = node.clientWidth, h = node.clientHeight;
      // 首次布局、步数同步和 ResizeObserver 可能依次报告同一帧。
      if (lite && drawn && previousStep === destination.current && width === w && height === h && preview === 0) return;
      cancelAnimationFrame(frame);
      frame = 0;
      width = w;
      height = h;
      // 翻屏提交时清除拖动预览，镜头从当前预览位置继续滑向新一屏，避免回弹跳变。
      if (previousStep !== destination.current) preview = 0;
      render(performance.now());
    }
    function move(event: Event) {
      const next = (event as CustomEvent<number>).detail;
      if (preview === next) return;
      preview = next;
      if (!document.hidden) schedule();
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
    if (observer) observer.observe(node);
    else window.addEventListener('resize', refresh);
    document.addEventListener('visibilitychange', refresh);
    reduced.addEventListener('change', refresh);
    node.addEventListener('seek', move);
    node.addEventListener('refresh', refresh);
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', refresh);
      document.removeEventListener('visibilitychange', refresh);
      reduced.removeEventListener('change', refresh);
      node.removeEventListener('seek', move);
      node.removeEventListener('refresh', refresh);
    };
  }, [count, lite, simplify]);
  useLayoutEffect(() => { sky.current?.dispatchEvent(new Event('refresh')); }, [step]);

  return <div className={'pointer-events-none absolute inset-0 isolate ' + (lite ? '' : 'motion-safe:[transform:translate(var(--dx),var(--dy))] motion-safe:transition-transform motion-safe:duration-1000 motion-safe:ease-out')} ref={sky} data-sky="" data-lite={lite}>
    <svg aria-hidden="true" className="absolute inset-0 size-full"><path fill="none" stroke="#dcc49e" strokeOpacity=".34" strokeDasharray="2 6" className={lite ? '' : 'motion-safe:animate-constellation-dash'} /></svg>
    {chapters.map(({ category, cover, name, listing }, i) => <div key={category} data-photo={category} style={{ animationDelay: `-${i * 1.9}s` }} className={(lite ? 'bg-[#242326] after:scale-50 ' : 'bg-[radial-gradient(circle,#343132_10%,#201f22_54%,transparent_74%)] shadow-[0_0_140px_#d8c4ac24,inset_0_0_80px_#cabba21c] will-change-transform ') + "motion-safe:animate-home-orbit absolute top-0 left-0 size-[600px] rounded-full border-[1.5px] border-[#e8d5b54d] opacity-0 before:absolute before:inset-[-8%] before:rounded-full before:border before:border-[#fff2d516] after:absolute after:-top-1 after:left-1/2 after:size-2 after:rounded-full after:bg-[#dcc49e]"}>
      <Image className="m-[17%] size-[66%] rounded-[3%] object-cover motion-safe:animate-home-float" alt="" src={cover} width={480} height={480}
        style={{ animationPlayState: Math.floor(step / 2) === i ? 'running' : 'paused' }}
        sizes={Math.floor(step / 2) === i ? '(max-width: 760px) 50vw, 32vw' : '80px'}
        draggable={false} loading="eager" fetchPriority={Math.floor(step / 2) === i ? 'high' : 'low'} />
      {step === i * 2 && <Link className="pointer-events-auto absolute inset-[17%] cursor-pointer rounded-[10px] hover:inset-ring-2 hover:inset-ring-[#dcc49ea6]" href={listing}
        prefetch={false} draggable={false} aria-label={'查看' + name + '列表'}
        onPointerDown={event => { press.current = { x: event.clientX, y: event.clientY }; }}
        onPointerCancel={() => { press.current = null; }}
        onPointerMove={event => {
          const start = press.current;
          if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) press.current = null;
        }}
        onClick={event => {
          if (event.detail > 0 && !press.current) event.preventDefault();
          press.current = null;
        }} />}
    </div>)}
  </div>;
}
