import Link from 'next/link';
import { useEffect, useRef } from 'react';
import Image from 'next/image';
import type { HomeData } from '../../../server/home';

// 镜头落点用视口百分比表示，直径以短边为单位。
type Pose = [number, number, number, number, number];
const anchors = [[74, 52], [30, 48], [72, 44], [27, 56], [75, 49], [31, 43], [71, 55]];
function pose(photo: number, step: number, portrait: boolean): Pose {
  const chapter = Math.floor(step / 2);
  const slot = (photo - chapter + anchors.length) % anchors.length;
  const [x, y] = anchors[chapter];
  const right = x > 50;
  const shop = step % 2;
  const side = right ? 1 : -1;
  const tilt = photo % 2 ? -6 : 5;
  if (portrait) {
    if (shop) {
      if (!slot) return [50 + side * 38, 15, 32, .33, tilt];
      if (slot === 1) return [50 - side * 45, 39, 23, .18, -tilt];
    } else {
      if (!slot) return [50 + side * 9, 58 + (y - 50) * .43, 73, 1, tilt];
      if (slot === 1) return [50 - side * 36, 42, 25, .53, -tilt];
    }
    return [[82, 12, 15, .2, 6], [16, 73, 12, .25, -5], [53, 14, 8, .17, 4],
      [96, 70, 10, .22, 2], [50 - side * 30, 13, 16, .26, -3]][slot - 2] as Pose;
  }
  if (!slot) return shop ? [50 + side * 46, y + 14, 34, .32, tilt] : [x, y, 65, 1, tilt];
  if (slot === 1) return shop ? [50 - side * 42, 32, 26, .45, -tilt] : [50 - side * 35, 27, 22, .52, -tilt];
  if (slot === 6) return [50 + side * (shop ? 22 : 9), shop ? 12 : 81, 14, .27, -4];
  return [[50 - side * 17, 72, 11, .23, 4], [52, 21, 8, .25, -6],
    [50 - side * 43, 68, 10, .24, 3], [50 + side * 41, 17, 9, .21, -3]][slot - 2] as Pose;
}

export default function Sky({ step, chapters }: { step: number; chapters: HomeData['chapters'] }) {
  const count = chapters.length * 2;
  const press = useRef<{ x: number; y: number } | null>(null);
  const sky = useRef<HTMLDivElement>(null);
  const destination = useRef(step);
  useEffect(() => { destination.current = step; }, [step]);
  useEffect(() => {
    const node = sky.current!;
    const photos = Array.from(node.querySelectorAll<HTMLElement>('[data-photo]'));
    const path = node.querySelector('path')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const portrait = matchMedia('(max-width: 1024px) and (orientation: portrait)');
    let frame = 0, last = 0, camera = destination.current, preview = 0;
    let width = 0, height = 0;
    function render(time: number) {
      if (document.hidden) return;
      if (!reduced.matches && time - last < 30 && Math.abs(camera - destination.current) < .001 && !preview) {
        frame = requestAnimationFrame(render);
        return;
      }
      const dt = Math.min(50, time - last);
      last = time;
      const target = destination.current + preview;
      // 在最后一屏与首屏之间沿最短方向穿过，反向滚动可以直接折返。
      const distance = ((target - camera + count * 1.5) % count) - count / 2;
      camera = (camera + (reduced.matches || Math.abs(distance) < .001 ? distance : distance * (1 - Math.exp(-dt / 145))) + count) % count;
      const base = Math.floor(camera);
      const t = camera - base;
      const scale = Math.min(width, height) / 100;
      const points = photos.map((photo, i) => {
        const a = pose(i, base, portrait.matches);
        const b = pose(i, (base + 1) % count, portrait.matches);
        const [x, y, size, alpha, angle] = a.map((v, j) => v + (b[j] - v) * t);
        const bend = Math.sin(t * Math.PI) * (b[0] - a[0]) * .14;
        const drift = reduced.matches ? 0 : Math.sin(time / 2400 + i) * 4;
        const cx = x * width / 100;
        const cy = (y + bend) * height / 100 + drift;
        photo.style.transform = `translate3d(${cx}px,${cy}px,0) translate(-50%,-50%) scale(${size * scale / 600}) rotate(${angle + bend}deg)`;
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
      if (!reduced.matches) frame = requestAnimationFrame(render);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      width = node.clientWidth;
      height = node.clientHeight;
      render(performance.now());
    }
    function move(event: Event) {
      preview = (event as CustomEvent<number>).detail;
    }
    const observer = new ResizeObserver(refresh);
    observer.observe(node);
    document.addEventListener('visibilitychange', refresh);
    reduced.addEventListener('change', refresh);
    node.addEventListener('seek', move);
    node.addEventListener('refresh', refresh);
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', refresh);
      reduced.removeEventListener('change', refresh);
      node.removeEventListener('seek', move);
      node.removeEventListener('refresh', refresh);
    };
  }, [count]);
  useEffect(() => { sky.current?.dispatchEvent(new Event('refresh')); }, [step]);

  return <div className="pointer-events-none absolute inset-0 isolate motion-safe:[transform:translate(var(--dx),var(--dy))] motion-safe:transition-transform motion-safe:duration-1000 motion-safe:ease-out" ref={sky} data-sky="">
    <svg aria-hidden="true" className="absolute inset-0 size-full"><path fill="none" stroke="#dcc49e" strokeOpacity=".34" strokeDasharray="2 6" /></svg>
    {chapters.map(({ category, cover, name, listing }, i) => <div key={category} data-photo={category} className="absolute top-0 left-0 size-[600px] rounded-full border-[1.5px] border-[#e8d5b54d] bg-[radial-gradient(circle,#343132_10%,#201f22_54%,transparent_74%)] opacity-0 shadow-[0_0_140px_#d8c4ac24,inset_0_0_80px_#cabba21c] will-change-transform before:absolute before:inset-[-8%] before:rounded-full before:border before:border-[#fff2d516] after:absolute after:-top-1 after:left-1/2 after:size-2 after:rounded-full after:bg-[#dcc49e]">
      <Image className="m-[17%] size-[66%] rounded-[10px] object-cover" alt="" src={cover} width={480} height={480}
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
