import { useLayoutEffect, type RefObject, useRef, useState, type PointerEvent } from 'react';

type Item = { value: string; image?: string } & (
  | { group: number; index?: number }
  | { action: true; index?: never }
  | { meadowId: string; index?: never }
);
type Drag = Item & { x: number; y: number; id: number; moving: boolean };

export function useDrag(main: RefObject<HTMLElement | null>, place: (item: Item, position?: number) => void) {
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [preview, setPreview] = useState<{ x: number; y: number; value: string; image?: string; meadow?: boolean; over: boolean; at?: number }>();

  const unlock = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const page = main.current!;
    // Keep horizontal swipes native until the gesture becomes a drag.
    const preventPan = (event: TouchEvent) => {
      if (drag.current?.moving && event.cancelable) event.preventDefault();
    };
    page.addEventListener('touchmove', preventPan, { passive: false });
    return () => {
      page.removeEventListener('touchmove', preventPan);
      unlock.current?.();
    };
  }, [main]);

  function lockPage() {
    const page = main.current!;
    const root = document.documentElement.style;
    const { overflowY, overscrollBehaviorY } = root;
    // Snapshot the flex layout before the drop target replaces the intro.
    const sizes = [page, ...page.querySelectorAll<HTMLElement>('[data-drop], [data-categories]')].map(el => ({
      el, height: el.getBoundingClientRect().height, flex: el.style.flex, minHeight: el.style.minHeight,
    }));
    root.overflowY = 'hidden';
    root.overscrollBehaviorY = 'none';
    for (const { el, height } of sizes) {
      if (el === page) el.style.minHeight = height + 'px';
      else el.style.flex = '0 0 ' + height + 'px';
    }
    unlock.current = () => {
      root.overflowY = overflowY;
      root.overscrollBehaviorY = overscrollBehaviorY;
      for (const { el, flex, minHeight } of sizes) {
        el.style.flex = flex;
        el.style.minHeight = minHeight;
      }
      unlock.current = null;
    };
  }

  function target(x: number, y: number) {
    const el = document.elementFromPoint(x, y);
    const card = el?.closest<HTMLElement>('[data-card]');
    const bounds = card?.getBoundingClientRect();
    const at = card && bounds ? Number(card.dataset.card) + Number(x > bounds.left + bounds.width / 2) : undefined;
    return { over: !!el?.closest('[data-drop]'), at };
  }

  function cancel() {
    unlock.current?.();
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
        if (!current.moving) lockPage();
        current.moving = true;
        setPreview({ x, y, value: current.value, image: current.image, meadow: "meadowId" in current, ...target(x, y) });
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
