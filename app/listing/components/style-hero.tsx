import { useEffect, useRef, type ReactNode } from 'react';
import { styles } from '../mock/products';

const heroColors = ['bg-[#dbe5fc]', 'bg-[#dceade]', 'bg-[#d8edf1]'];
const collapsedHeight = 144;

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
      <header className={`flex h-[max(144px,calc(50dvh-var(--hero-offset)))] flex-col overflow-hidden rounded-[28px] px-5 pt-[calc(32px-18px*var(--hero-progress))] text-[#0b2854] lg:rounded-[32px] lg:px-16 lg:pt-[calc(64px-50px*var(--hero-progress))] ${heroColors[selected]}`}>
        <div className="flex shrink-0 items-center justify-between gap-3">
          <span className="rounded-full bg-white/50 px-3 py-1.5 text-xs font-semibold text-blue-700">风格精选</span>
          <button type="button" aria-haspopup="dialog" aria-controls="style-picker" onClick={onOpenPicker} className="flex min-h-11 items-center gap-1.5 rounded-full bg-white/55 px-3 text-sm font-medium text-blue-700 hover:bg-white/80">
            <span aria-hidden="true">⇄</span> 切换风格
          </button>
        </div>
        <h1 className="mt-[calc(40px-34px*var(--hero-progress))] shrink-0 text-[length:calc(68px-32px*var(--hero-progress))] leading-[1.12] font-bold lg:mt-[calc(28px-22px*var(--hero-progress))] lg:text-[length:calc(108px-72px*var(--hero-progress))]">{style.name}</h1>
        <p className="mt-[calc(40px-34px*var(--hero-progress))] max-w-[500px] text-[length:calc(16px-2px*var(--hero-progress))] leading-relaxed text-[#334b73] lg:mt-[calc(28px-22px*var(--hero-progress))] lg:text-[length:calc(20px-6px*var(--hero-progress))]">
          {style.description.slice(0, sentenceEnd)}
          <span className="group-data-compact:hidden">{style.description.slice(sentenceEnd)}</span>
        </p>
      </header>
      {children}
    </div>
  );
}
