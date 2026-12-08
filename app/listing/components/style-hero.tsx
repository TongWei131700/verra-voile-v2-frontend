import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';
import { styles } from '../mock/products';

const collapsedHeight = 144;
const navigationControl = 'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/40 bg-black/45 px-3 text-sm font-medium text-white backdrop-blur-sm hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

export default function StyleHero({ selected, onOpenPicker, children }: {
  selected: number;
  onOpenPicker: () => void;
  children: ReactNode;
}) {
  const sticky = useRef<HTMLDivElement>(null);
  const style = styles[selected];
  const sentenceEnd = style.description.indexOf('。') + 1;

  useEffect(() => {
    const element = sticky.current;
    if (!element) return;

    function update() {
      const current = sticky.current;
      if (!current) return;
      const range = Math.max(0, window.innerHeight / 2 - collapsedHeight);
      const offset = Math.min(range, Math.max(0, window.scrollY));
      const progress = range ? offset / range : 1;
      current.style.setProperty('--hero-offset', `${offset}px`);
      current.style.setProperty('--hero-progress', String(progress));
      current.toggleAttribute('data-compact', progress >= 0.9);
    }

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      ref={sticky}
      className="group sticky top-0 z-10 bg-[#f5f7fc] pt-6 lg:pt-8 [--hero-offset:0px] [--hero-progress:0] mb-(--hero-offset)"
    >
      <header className="relative isolate flex h-[max(144px,calc(50dvh-var(--hero-offset)))] flex-col overflow-hidden rounded-[28px] px-5 pt-[calc(32px-18px*var(--hero-progress))] bg-[#263447] text-white lg:rounded-[32px] lg:px-16 lg:pt-[calc(64px-50px*var(--hero-progress))]">
        <Image src={style.heroImage} alt="" fill unoptimized loading="eager" className="pointer-events-none -z-20 object-cover" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,19,34,0.80),rgba(8,19,34,0.46)_64%,rgba(8,19,34,0.24)),linear-gradient(180deg,rgba(8,19,34,0.30),transparent_72%)]" />
        <nav aria-label="列表导航" className="flex shrink-0 items-center justify-between gap-2">
          <Link href="/" aria-label="返回首页" className={navigationControl}>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="size-4">
              <path d="m11.5 5-5 5 5 5" />
            </svg>
            返回
          </Link>
          <button type="button" aria-haspopup="dialog" aria-controls="style-picker" onClick={onOpenPicker} className={navigationControl}>
            切换风格
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="size-4">
              <path d="m5 8 5 5 5-5" />
            </svg>
          </button>
        </nav>
        <h1 className="mt-[calc(40px-34px*var(--hero-progress))] shrink-0 text-[length:calc(68px-32px*var(--hero-progress))] leading-[1.12] font-bold lg:mt-[calc(28px-22px*var(--hero-progress))] lg:text-[length:calc(108px-72px*var(--hero-progress))]">{style.name}</h1>
        <p className="mt-[calc(40px-34px*var(--hero-progress))] max-w-[500px] text-[length:calc(16px-2px*var(--hero-progress))] leading-relaxed text-white lg:mt-[calc(28px-22px*var(--hero-progress))] lg:text-[length:calc(20px-6px*var(--hero-progress))]">
          {style.description.slice(0, sentenceEnd)}
          <span className="group-data-compact:hidden">{style.description.slice(sentenceEnd)}</span>
        </p>
      </header>
      {children}
    </div>
  );
}
