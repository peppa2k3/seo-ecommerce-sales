'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** A delayed, bounded navigation indicator; cached transitions need not flash. */
export function NavigationProgress() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const [visible, setVisible] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setVisible(false);
  };
  useEffect(stop, [path, search]);
  useEffect(() => {
    function start() {
      stop();
      timers.current = [setTimeout(() => setVisible(true), 140), setTimeout(stop, 15000)];
    }
    function click(e: MouseEvent) {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const link = (e.target instanceof Element ? e.target.closest('a[href]') : null) as HTMLAnchorElement | null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const to = new URL(link.href, location.href);
      if (to.origin !== location.origin || !['http:', 'https:'].includes(to.protocol)) return;
      if (to.pathname === location.pathname && to.search === location.search) return;
      start();
    }
    document.addEventListener('click', click);
    window.addEventListener('popstate', start);
    window.addEventListener('pageshow', stop);
    return () => {
      document.removeEventListener('click', click);
      window.removeEventListener('popstate', start);
      window.removeEventListener('pageshow', stop);
      timers.current.forEach(clearTimeout);
    };
  }, []);
  return visible ? <div className="navigation-progress" role="status" aria-live="polite"><span className="sr-only">Đang chuyển trang…</span><i /></div> : null;
}
