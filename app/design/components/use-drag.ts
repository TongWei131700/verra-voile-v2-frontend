import { useRef, useState, type PointerEvent } from 'react';

type Item = { group: number; value: string; image?: string; index?: number };
type Drag = Item & { x: number; y: number; id: number; moving: boolean };

export function useDrag(place: (item: Item, position?: number) => void) {
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [preview, setPreview] = useState<{ x: number; y: number; value: string; image?: string; over: boolean; at?: number }>();

  function target(x: number, y: number) {
    const el = document.elementFromPoint(x, y);
    const card = el?.closest<HTMLElement>('[data-card]');
    const bounds = card?.getBoundingClientRect();
    const at = card && bounds ? Number(card.dataset.card) + Number(x > bounds.left + bounds.width / 2) : undefined;
    return { over: !!el?.closest('[data-drop]'), at };
  }

  function cancel() {
    drag.current = null;
    setPreview(undefined);
  }

  function bind(item: Item) {
    return {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest('[data-remove]')) return;
        suppressClick.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { ...item, x: event.clientX, y: event.clientY, id: event.pointerId, moving: false };
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const current = drag.current;
        if (!current || current.id !== event.pointerId) return;
        const { clientX: x, clientY: y } = event;
        if (!current.moving && Math.hypot(x - current.x, y - current.y) < 6) return;
        if (!current.moving && current.index === undefined && current.y - y < 8) {
          suppressClick.current = true;
          return;
        }
        current.moving = true;
        setPreview({ x, y, value: current.value, image: current.image, ...target(x, y) });
        if (y < 45 || y > window.innerHeight - 45) window.scrollBy(0, y < 45 ? -15 : 15);
      },
      onPointerUp(event: PointerEvent<HTMLElement>) {
        const current = drag.current;
        if (!current || current.id !== event.pointerId) return;
        cancel();
        if (!current.moving) return;
        suppressClick.current = true;
        const { over, at } = target(event.clientX, event.clientY);
        if (over) place(current, at);
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    };
  }
  return { bind, preview, suppressClick };
}
