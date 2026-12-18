'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export default function DeferredPhoto({ children }: { children: ReactNode }) {
  const target = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = target.current;
    if (!node || !window.IntersectionObserver) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio > 0)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.01 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <span ref={target} className="absolute inset-0">
    {visible ? children : <noscript>{children}</noscript>}
  </span>;
}
