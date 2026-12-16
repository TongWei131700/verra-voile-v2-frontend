import { useEffect, useRef } from 'react';

// Translate each track as a unit. Hand the current offset back to native scrolling on interaction.
export function useIdeaMotion() {
  const container = useRef<HTMLElement>(null);
  useEffect(() => {
    const main = container.current!;
    const rows = Array.from(main.querySelectorAll<HTMLElement>('[data-ideas]'), (el, i) => ({
      el, track: el.firstElementChild as HTMLElement, speed: i ? 18 : 13,
      animation: null as Animation | null, backwards: false, visible: false,
    }));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let timer = 0;
    let held = false;
    let hovered = false;

    function stop() {
      clearTimeout(timer);
      for (const row of rows) {
        const animation = row.animation;
        if (!animation) continue;
        const timing = animation.effect!.getComputedTiming();
        const progress = timing.progress ?? 0;
        row.backwards = (timing.currentIteration ?? 0) % 2 === 1;
        animation.cancel();
        row.animation = null;
        row.el.scrollLeft = progress * (row.track.offsetWidth - row.el.clientWidth);
      }
    }

    function resume(delay = 0) {
      stop();
      timer = window.setTimeout(() => {
        if (held || hovered || document.hidden || reduced.matches || main.querySelector('dialog[open], [data-ideas] :focus-visible')) return;
        for (const row of rows) {
          const distance = row.track.offsetWidth - row.el.clientWidth;
          if (!row.visible || distance <= 0) continue;
          const progress = Math.min(1, Math.max(0, row.el.scrollLeft / distance));
          const duration = distance * 1000 / row.speed;
          row.el.scrollLeft = 0;
          row.animation = row.track.animate([
            { transform: 'translate3d(0,0,0)' },
            { transform: `translate3d(-${distance}px,0,0)` },
          ], { duration, direction: 'alternate', iterations: Infinity, easing: 'linear' });
          row.animation.currentTime = (row.backwards ? 2 - progress : progress) * duration;
        }
      }, delay);
    }

    const visibility = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const row = rows.find(r => r.el === entry.target);
        if (row) row.visible = entry.isIntersecting;
      }
      resume();
    });
    const size = new ResizeObserver(() => resume());
    const dialogs = new MutationObserver(() => resume(500));
    const events = new AbortController();
    const options = { signal: events.signal, passive: true };
    for (const { el, track } of rows) {
      visibility.observe(el);
      size.observe(el);
      size.observe(track);
      el.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') { hovered = true; stop(); }
      }, options);
      el.addEventListener('pointerleave', event => {
        if (event.pointerType === 'mouse') { hovered = false; resume(600); }
      }, options);
      el.addEventListener('wheel', () => resume(2400), options);
      el.addEventListener('focusin', stop, options);
      el.addEventListener('focusout', () => resume(600), options);
    }
    dialogs.observe(main.querySelector('dialog')!, { attributes: true, attributeFilter: ['open'] });
    main.addEventListener('pointerdown', () => { held = true; stop(); }, options);
    function release() {
      if (held) { held = false; resume(2400); }
    }
    window.addEventListener('pointerup', release, options);
    window.addEventListener('pointercancel', release, options);
    document.addEventListener('visibilitychange', () => resume(), options);
    reduced.addEventListener('change', () => resume(), options);
    return () => {
      stop();
      events.abort();
      visibility.disconnect();
      size.disconnect();
      dialogs.disconnect();
    };
  }, []);
  return container;
}
