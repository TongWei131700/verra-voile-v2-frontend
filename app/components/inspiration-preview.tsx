import { useState } from 'react';
import { moduleCover } from '../../utils/design-sections';

type Preview = { name: string; category: string; image?: string; screenshot?: boolean; illustrative?: boolean };

export function InspirationPreview({ card, onBroken, large }: {
  card: Preview; onBroken?: () => void; large?: boolean;
}) {
  const [broken, setBroken] = useState<string>();
  const fallback = !card.image || card.illustrative || broken === card.image;
  return <>
    {fallback && !card.category ? <span className="grid h-36 place-items-center bg-slate-100 text-sm text-slate-500">待补图片</span> : <img src={fallback ? moduleCover(card.category) : card.image} alt="" draggable={false}
      onError={() => { if (!fallback) { setBroken(card.image); onBroken?.(); } }}
      className={large ? 'max-h-72 w-full rounded-lg object-contain' : 'aspect-[87/76] max-h-[148px] w-full bg-slate-100 ' + (card.screenshot ? 'object-contain' : 'object-cover')} />}
    <span className="flex h-10 items-center justify-center px-1 text-[clamp(12px,3.25vw,13px)] leading-4 font-semibold">
      <span className="line-clamp-2 break-all">{card.name}</span>
    </span>
  </>;
}
