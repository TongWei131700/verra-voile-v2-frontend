'use client';

import { useLayoutEffect, useRef, useState } from 'react';

export default function PhotoViewer({photos, name, initial, onClose}: {
  photos: string[]; name: string; initial: number; onClose: () => void;
}) {
  const viewer = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(initial);
  const move = (step: number) => setIndex(i => (i + step + photos.length) % photos.length);
  useLayoutEffect(() => { viewer.current?.showModal(); }, []);

  return <dialog ref={viewer} aria-label={name + '图集'}
    className="fixed inset-0 m-auto h-dvh max-h-none w-screen max-w-none overflow-hidden bg-black/95 p-0 text-white"
    onClose={event => { event.stopPropagation(); onClose(); }}
    onClick={event => {
      event.stopPropagation();
      if (event.target === event.currentTarget) event.currentTarget.close();
    }}
    onKeyDown={event => {
      if (event.key === 'ArrowLeft') move(-1);
      if (event.key === 'ArrowRight') move(1);
    }}>
    <button className="absolute top-4 right-4 size-11 text-3xl" aria-label="关闭图集" onClick={() => viewer.current?.close()}>×</button>
    <img key={photos[index]} className="size-full object-contain" src={photos[index]} referrerPolicy="no-referrer" alt={name}
      onClick={event => {
        // object-contain 的留白也属于 img，按原图比例计算实际画面边界。
        const img = event.currentTarget;
        const box = img.getBoundingClientRect();
        if (!img.naturalWidth || !img.naturalHeight) return;
        const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
        const dx = Math.abs(event.clientX - box.left - box.width / 2);
        const dy = Math.abs(event.clientY - box.top - box.height / 2);
        if (dx > img.naturalWidth * scale / 2 || dy > img.naturalHeight * scale / 2) viewer.current?.close();
      }} />
    {photos.length > 1 && <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-5 whitespace-nowrap">
      <button aria-label="上一张" className="size-11 text-3xl" onClick={() => move(-1)}>‹</button>
      {index+1} / {photos.length}
      <button aria-label="下一张" className="size-11 text-3xl" onClick={() => move(1)}>›</button>
    </div>}
  </dialog>;
}
