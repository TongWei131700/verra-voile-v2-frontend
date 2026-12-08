import type { RefObject } from 'react';
import type { VenueStyle } from '../../../graphql/generated';

const icons: Record<string, { symbol: string; shade: string }> = {
  castle: { symbol: '♜', shade: 'bg-[#dbe5fc]' },
  forest: { symbol: '♧', shade: 'bg-[#dceade]' },
  coast: { symbol: '≈', shade: 'bg-[#d8edf1]' },
};

export default function StylePicker({ dialog, styles, selected, onSelect }: {
  dialog: RefObject<HTMLDialogElement | null>;
  styles: VenueStyle[];
  selected: string;
  onSelect: (slug: string) => void;
}) {
  return (
    <dialog
      id="style-picker"
      ref={dialog}
      aria-labelledby="style-picker-title"
      onClick={event => {
        if (event.target === event.currentTarget) {
          const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
          if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
            event.currentTarget.close();
          }
        }
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 h-[45dvh] max-h-none w-full max-w-none overflow-auto overscroll-contain rounded-t-[32px] bg-[#f8faff] p-5 text-[#1b2028] shadow-xl backdrop:bg-[#101622]/20 lg:inset-x-auto lg:top-[154px] lg:right-[calc(max(0px,(100vw-1440px)/2)+clamp(64px,6.67vw,96px)+64px)] lg:bottom-auto lg:h-auto lg:w-[360px] lg:rounded-3xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="style-picker-title" className="text-xl font-bold">切换风格</h2>
          <p className="mt-1 text-sm text-[#454f61]">选择后，商品列表会随风格更新。</p>
        </div>
        <button type="button" aria-label="关闭面板" className="size-10 shrink-0 rounded-full bg-[#e9eef7] text-xl" onClick={() => dialog.current?.close()}>×</button>
      </div>
      <div className="mt-4 grid gap-2">
        {styles.map(style => (
          <button
            key={style.slug}
            type="button"
            aria-pressed={selected === style.slug}
            onClick={() => onSelect(style.slug)}
            className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-[#dce4f0] bg-white p-2.5 text-left hover:bg-[#f0f4fd] aria-pressed:border-[#a9c3ff] aria-pressed:bg-[#e5edff]"
          >
            <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl text-xl ${icons[style.iconKey]?.shade ?? 'bg-[#e9eef7]'}`}>{icons[style.iconKey]?.symbol ?? '✦'}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{style.name}</span>
              <span className="block text-xs text-[#454f61]">{style.summary}</span>
            </span>
            {selected === style.slug ? <span className="text-xs text-blue-700">✓ 当前</span> : <span aria-hidden="true">›</span>}
          </button>
        ))}
      </div>
    </dialog>
  );
}
